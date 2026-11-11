import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildLogArgs } from "../src/git.js";
import { main } from "../src/main.js";
import type { WrappedStats } from "../src/stats.js";
import { ADA, GRACE, commit, initRepo, scratchDir, write, type Fixture } from "./fixture.js";

const ADA_HOME = { name: "ada", email: "ada@home.example" };
const ADA_WORK = { name: "A. Lovelace", email: "ada@work.example" };

async function wrap(argv: string[]): Promise<{ code: number; stats: WrappedStats | null; stderr: string }> {
  let stdout = "";
  let stderr = "";
  const code = await main([...argv, "--json"], {
    stdout: (text) => (stdout += text),
    stderr: (text) => (stderr += text),
    env: {},
    isTTY: false,
  });
  return { code, stats: code === 0 ? (JSON.parse(stdout) as WrappedStats) : null, stderr };
}

function leaderboard(stats: WrappedStats | null): Array<[string, number]> {
  return (stats?.collaboration.authors ?? []).map((author) => [author.name, author.commits]);
}

/** Ada commits under three identities; the repo's .mailmap only knows about one alias. */
function buildAliasRepo(): Fixture {
  const fixture = scratchDir();
  const { dir } = fixture;
  initRepo(dir, ADA_HOME.email);
  write(dir, "src/a.ts", 10);
  commit(dir, ADA, "2026-02-02T10:00:00+00:00", "Add a");
  write(dir, "src/a.ts", 12);
  commit(dir, ADA_WORK, "2026-02-03T10:00:00+00:00", "Grow a");
  write(dir, "src/b.ts", 5);
  commit(dir, ADA_HOME, "2026-02-04T21:00:00+00:00", "Add b from home");
  write(dir, "src/c.ts", 7);
  commit(dir, GRACE, "2026-02-05T10:00:00+00:00", "Add c");
  writeFileSync(join(dir, ".mailmap"), `${ADA.name} <${ADA.email}> <${ADA_WORK.email}>\n`);
  writeFileSync(
    join(dir, "..", "aliases.mailmap"),
    `# personal laptop\n${ADA.name} <${ADA.email}> <${ADA_HOME.email}>\n`,
  );
  return fixture;
}

let repo: Fixture;
let aliasFile: string;

beforeAll(() => {
  repo = buildAliasRepo();
  aliasFile = join(repo.dir, "..", "aliases.mailmap");
});

afterAll(() => repo.cleanup());

describe("author aliases", () => {
  it("merges identities listed in the repo's .mailmap", async () => {
    const { stats } = await wrap([repo.dir, "--all-authors"]);
    expect(leaderboard(stats)).toEqual([
      ["Ada Lovelace", 2],
      ["Grace Hopper", 1],
      ["ada", 1],
    ]);
  });

  it("layers --alias-file on top of .mailmap", async () => {
    const { stats } = await wrap([repo.dir, "--all-authors", "--alias-file", aliasFile]);
    expect(leaderboard(stats)).toEqual([
      ["Ada Lovelace", 3],
      ["Grace Hopper", 1],
    ]);
    expect(stats?.filters.aliasFile).toBe(aliasFile);
  });

  it("applies aliases to --author matching", async () => {
    const { stats } = await wrap([repo.dir, "--author", ADA.email, "--alias-file", aliasFile]);
    expect(stats?.totals.commits).toBe(3);
  });

  it("finds every alias of the default user once user.email is mapped", async () => {
    const unmapped = await wrap([repo.dir]);
    expect(unmapped.stats?.totals.commits).toBe(1);
    expect(unmapped.stats?.filters.author).toBe(ADA_HOME.email);

    const mapped = await wrap([repo.dir, "--alias-file", aliasFile]);
    expect(mapped.stats?.totals.commits).toBe(3);
    expect(mapped.stats?.filters.author).toBe(ADA.email);
  });

  it("explains a missing alias file", async () => {
    const result = await wrap([repo.dir, "--alias-file", join(repo.dir, "nope.mailmap")]);
    expect(result.code).toBe(1);
    expect(result.stderr).toMatch(/Alias file .*nope\.mailmap was not found\. Create it in \.mailmap format/);
  });
});

describe("buildLogArgs", () => {
  it("always applies the mailmap and passes the alias file as git config", () => {
    const args = buildLogArgs({ aliasFile: "/tmp/team.mailmap" });
    expect(args.slice(0, 6)).toEqual([
      "-c",
      "core.quotePath=false",
      "-c",
      "mailmap.file=/tmp/team.mailmap",
      "log",
      "--use-mailmap",
    ]);
  });
});
