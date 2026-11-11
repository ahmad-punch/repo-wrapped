import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hourShift, type Comparison } from "../src/compare.js";
import { main } from "../src/main.js";
import { renderMarkdown } from "../src/render/markdown.js";
import { renderSvg } from "../src/render/svg.js";
import { visibleWidth } from "../src/render/text.js";
import type { WrappedStats } from "../src/stats.js";
import { collectWrap } from "../src/wrap.js";
import { buildTwoYearFixtureRepo, type Fixture } from "./fixture.js";

type ComparedStats = WrappedStats & { comparison: Comparison };

interface Run {
  code: number;
  stdout: string;
  stderr: string;
}

async function run(argv: string[], columns?: number): Promise<Run> {
  let stdout = "";
  let stderr = "";
  const code = await main(argv, {
    stdout: (text) => (stdout += text),
    stderr: (text) => (stderr += text),
    env: {},
    isTTY: false,
    ...(columns ? { columns } : {}),
  });
  return { code, stdout, stderr };
}

let repo: Fixture;

beforeAll(() => {
  repo = buildTwoYearFixtureRepo();
});

afterAll(() => repo.cleanup());

describe("--compare in JSON", () => {
  let result: ComparedStats;

  beforeAll(async () => {
    const output = await run([repo.dir, "--json", "--year", "2026", "--compare", "2025"]);
    expect(output.code).toBe(0);
    result = JSON.parse(output.stdout) as ComparedStats;
  });

  it("keeps the selected year as the main stats", () => {
    expect(result.period.label).toBe("2026");
    expect(result.totals.commits).toBe(7);
  });

  it("reports deltas for each headline metric", () => {
    const byKey = Object.fromEntries(result.comparison.metrics.map((m) => [m.key, m]));
    expect(byKey.commits).toEqual({
      key: "commits",
      label: "Commits",
      current: 7,
      previous: 4,
      change: 3,
      percent: 0.75,
    });
    expect([byKey.activeDays?.change, byKey.longestStreak?.change]).toEqual([2, 1]);
    expect(byKey.linesAdded?.change).toBe(-2);
  });

  it("notes how the hour, persona and personality moved", () => {
    const changed = result.comparison.traits.filter((t) => t.changed).map((t) => [t.key, t.previous, t.current]);
    expect(changed).toEqual([
      ["peakHour", "14:00", "23:00"],
      ["persona", "9-to-5er", "Night owl"],
      ["topLanguage", "Python", "TypeScript"],
      ["personality", "The Steady Tinkerer", "The Midnight Gardener"],
    ]);
    expect(result.comparison.peakHourShift).toBe(9);
    expect(result.comparison.summary).toBe(
      "75% more commits than 2025, and a switch from 9-to-5er to Night owl.",
    );
  });

  it("explains an empty comparison year instead of inventing deltas", async () => {
    const output = await run([repo.dir, "--json", "--year", "2026", "--compare", "2023"]);
    expect(output.code).toBe(0);
    const { comparison } = JSON.parse(output.stdout) as ComparedStats;
    expect(comparison).toMatchObject({ against: "2023", empty: true, metrics: [], traits: [] });
    expect(comparison.summary).toBe(
      "No commits by ada@example.com in 2023, so there is nothing to compare against. Pick another year for --compare, or add --all-authors.",
    );
  });

  it("leaves the comparison out when --compare is not used", async () => {
    const output = await run([repo.dir, "--json", "--year", "2026"]);
    expect(JSON.parse(output.stdout)).not.toHaveProperty("comparison");
  });
});

describe("--compare year selection", () => {
  it("wraps the current year when --year is omitted", async () => {
    const wrap = await collectWrap(
      { path: repo.dir, compare: "2025", allAuthors: false, top: 5 },
      new Date("2026-12-31T12:00:00Z"),
    );
    expect(wrap.comparison).toMatchObject({ year: "2026", against: "2025", empty: false });
  });

  it.each([
    [["--year", "2026", "--compare", "2026"], /2026 is already the year being wrapped/],
    [["--year", "2026", "--compare", "last"], /--compare expects a four-digit year/],
    [["--since", "2026-01-01", "--compare", "2025"], /--compare works on whole calendar years/],
  ])("rejects %j with a hint", async (args, message) => {
    const output = await run([repo.dir, ...args]);
    expect(output.code).toBe(1);
    expect(output.stderr).toMatch(message);
  });
});

function card(output: string, title: string): string[] {
  const lines = output.split("\n");
  const start = lines.findIndex((line) => line.includes(title));
  const end = lines.findIndex((line, i) => i > start && line.startsWith("╰"));
  return lines.slice(start, end + 1);
}

describe("--compare rendering", () => {
  it("adds an aligned year-versus-year card before the finale", async () => {
    const { stdout } = await run([repo.dir, "--year", "2026", "--compare", "2025", "--no-color"]);
    const lines = card(stdout, "2026 VS 2025");
    expect(lines.map((line) => visibleWidth(line))).toEqual(lines.map(() => 64));
    const body = lines.join("\n");
    expect(body).toMatch(/Commits\s+7\s+4\s+▲ 3 \(\+75%\)/);
    expect(body).toMatch(/Lines added\s+76\s+78\s+▼ 2 \(-3%\)/);
    expect(body).toContain("Peak hour       23:00  ▲ 9h later, was 14:00");
    expect(body).toContain("Peak day        Tue  same");
    expect(stdout.indexOf("2026 VS 2025")).toBeLessThan(stdout.indexOf("YOUR 2026 IN ONE LINE"));
  });

  it("stays inside the box on a narrow terminal", async () => {
    const { stdout } = await run([repo.dir, "--year", "2026", "--compare", "2025", "--no-color"], 46);
    const lines = card(stdout, "2026 VS 2025");
    expect(lines.map((line) => visibleWidth(line))).toEqual(lines.map(() => 44));
    expect(lines.join("\n")).toContain("was The Steady Tinkerer");
  });

  it("prints the empty-year explanation in the card", async () => {
    const { stdout } = await run([repo.dir, "--year", "2026", "--compare", "2023", "--no-color"]);
    expect(card(stdout, "2026 VS 2023").join(" ")).toMatch(/No commits by ada@example\.com in\s+2023/);
  });

  it("puts delta badges and the summary on a stable SVG card", async () => {
    const { stats, comparison } = await collectWrap({
      path: repo.dir,
      year: "2026",
      compare: "2025",
      allAuthors: false,
      top: 5,
    });
    const svg = renderSvg(stats, comparison);
    expect(svg).toContain("REPO WRAPPED · 2026 VS 2025");
    expect(svg).toContain("▲ 75% vs 2025");
    expect(svg).toContain("2025: Python");
    await expect(svg).toMatchFileSnapshot("__snapshots__/fixture-compare-card.svg");
  });

  it("adds a comparison table to the Markdown summary", async () => {
    const { stats, comparison } = await collectWrap({
      path: repo.dir,
      year: "2026",
      compare: "2025",
      allAuthors: false,
      top: 5,
    });
    const markdown = renderMarkdown(stats, comparison);
    expect(markdown).toContain("## 2026 vs 2025");
    expect(markdown).toContain("| Commits | 7 | 4 | ▲ 3 (+75%) |");
    expect(markdown).toContain("| Persona | Night owl | 9-to-5er | changed |");
  });
});

describe("hourShift", () => {
  it("takes the short way round the clock", () => {
    expect(hourShift(14, 23)).toBe(9);
    expect(hourShift(23, 1)).toBe(2);
    expect(hourShift(1, 23)).toBe(-2);
    expect(hourShift(9, 9)).toBe(0);
    expect(hourShift(0, 12)).toBe(12);
  });
});
