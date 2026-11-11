import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hourShift, type Comparison } from "../src/compare.js";
import { main } from "../src/main.js";
import type { WrappedStats } from "../src/stats.js";
import { collectWrap } from "../src/wrap.js";
import { buildTwoYearFixtureRepo, type Fixture } from "./fixture.js";

type ComparedStats = WrappedStats & { comparison: Comparison };

interface Run {
  code: number;
  stdout: string;
  stderr: string;
}

async function run(argv: string[]): Promise<Run> {
  let stdout = "";
  let stderr = "";
  const code = await main(argv, {
    stdout: (text) => (stdout += text),
    stderr: (text) => (stderr += text),
    env: {},
    isTTY: false,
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

describe("hourShift", () => {
  it("takes the short way round the clock", () => {
    expect(hourShift(14, 23)).toBe(9);
    expect(hourShift(23, 1)).toBe(2);
    expect(hourShift(1, 23)).toBe(-2);
    expect(hourShift(9, 9)).toBe(0);
    expect(hourShift(0, 12)).toBe(12);
  });
});
