# repo-wrapped

Spotify Wrapped for any git repository: your streaks, hours, files, habits and coding personality, offline, from one `git log`.

[![CI](https://github.com/ahmad-punch/repo-wrapped/actions/workflows/ci.yml/badge.svg)](https://github.com/ahmad-punch/repo-wrapped/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D22-339933.svg)](package.json)
[![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-3178c6.svg)](tsconfig.json)

## Demo

A real run on [InterviewsInAIEra](https://github.com/ahmad-punch/InterviewsInAIEra), a small TypeScript project, excerpted. It took well under a second.

```text
$ repo-wrapped ~/code/InterviewAI --author Ahmad
╭─ REPO WRAPPED 2026 ──────────────────────────────────────────╮
│                                                              │
│ InterviewAI                                                  │
│ branch HEAD · commits by Ahmad                               │
│                                                              │
│        47  commits                                           │
│         4  active days                                       │
│       638  files touched                                     │
│   +36,459  lines added                                       │
│      -655  lines deleted                                     │
│                                                              │
│ First commit  2026-10-04                                     │
│ Last commit   2026-10-21                                     │
│                                                              │
╰──────────────────────────────────────────────────────────────╯

╭─ STREAKS ────────────────────────────────────────────────────╮
│                                                              │
│ Longest streak                                               │
│ 1 day in a row  2026-10-04 → 2026-10-04                      │
│                                                              │
│ Longest break                                                │
│ 7 days off  2026-10-04 → 2026-10-12                          │
│                                                              │
│ Force-of-nature day                                          │
│ 33 commits on 2026-10-14                                     │
│                                                              │
│ Merges 0  ·  Reverts 0                                       │
│                                                              │
╰──────────────────────────────────────────────────────────────╯

╭─ YOUR HOUR ──────────────────────────────────────────────────╮
│                                                              │
│ ················▅▅▅▅██▃▃▁▁······▁▁··············             │
│ 00          06          12          18        23             │
│                                                              │
│ Mon  ██                                                  2   │
│ Tue                                                      0   │
│ Wed  ████████████████████████████████████████████████   42   │
│ Thu                                                      0   │
│ Fri                                                      0   │
│ Sat                                                      0   │
│ Sun  ███                                                 3   │
│                                                              │
│ Early bird  peak 10:00 · Wed                                 │
│ 23% of your commits landed between 05:00 and 09:00.          │
│                                                              │
╰──────────────────────────────────────────────────────────────╯
```

Full output continues with top files, biggest commits, co-authors and a closing one-liner. The same run exported as a share card with `--svg`:

![repo-wrapped share card](docs/demo.svg)

`--compare` puts two years side by side. A real run on [my profile README](https://github.com/ahmad-punch/ahmad-punch), cloned as `profile-readme`, with an alias file that folds in a commit made from GitHub's web editor under the noreply address:

```text
$ repo-wrapped ~/code/profile-readme --year 2026 --compare 2023 --alias-file aliases.mailmap
...
╭─ 2026 VS 2023 ───────────────────────────────────────────────╮
│                                                              │
│                   2026  2023  change                         │
│ Commits              4     6  ▼ 2 (-33%)                     │
│ Active days          3     3  = same                         │
│ Longest streak       1     2  ▼ 1 (-50%)                     │
│ Files touched        1     1  = same                         │
│ Lines added         88    70  ▲ 18 (+26%)                    │
│ Lines deleted       89    21  ▲ 68 (+324%)                   │
│                                                              │
│ Peak hour       10:00  ▼ 1h earlier, was 11:00               │
│ Peak day        Wed  was Thu                                 │
│ Persona         Early bird  was 9-to-5er                     │
│ Top language    Markdown  same                               │
│ Personality     The Sunrise Gardener  was The Steady Builder │
│                                                              │
│ 33% fewer commits than 2023, and a switch from 9-to-5er to   │
│ Early bird.                                                  │
│                                                              │
╰──────────────────────────────────────────────────────────────╯
```

With `--svg`, each tile on the share card gains a badge such as `▼ 33% vs 2023`, and the footer carries the summary line.

## Why

Year-end recaps exist for music, but not for the place many of us spend more hours. Hosted dashboards need a token and only see what was pushed. `repo-wrapped` runs locally against any clone, including private and unpushed work, reads nothing but `git log`, and sends nothing anywhere.

## Install

Requires Node 22+ and git.

```sh
git clone https://github.com/ahmad-punch/repo-wrapped.git
cd repo-wrapped
pnpm install
pnpm build
node dist/cli.js --all-authors      # wrap this repo
pnpm link --global                  # optional: puts `repo-wrapped` on your PATH
```

## Usage

```sh
repo-wrapped                                          # current repo, your commits (git config user.email)
repo-wrapped ~/code/app --year 2026                   # one calendar year
repo-wrapped --year 2026 --compare 2025               # this year against last, side by side
repo-wrapped --all-authors --alias-file team.mailmap  # merge people who commit under several names
repo-wrapped --all-authors --top 10                   # everyone, with a leaderboard and bus factor
repo-wrapped --author "Ada" --since "6 months ago" --branch main
repo-wrapped --json > stats.json                      # raw numbers for your own charts
repo-wrapped --svg wrapped.svg                        # shareable 1200x630 card
repo-wrapped --md wrapped.md                          # Markdown summary (omit the file to print it)
```

| Flag | What it does |
| --- | --- |
| `[path]` | Repository to read. Defaults to the current directory. |
| `--since`, `--until` | Date range, in any format git accepts (`2026-01-01`, `"3 months ago"`). |
| `--year <yyyy>` | Shortcut for a single calendar year. |
| `--compare <yyyy>` | Show the `--year` (default: the current year) against another year: deltas for commits, active days, streak, files and lines, plus peak hour, persona, language and personality changes. Included in `--json`, `--svg` and `--md`. |
| `--author <pattern>` | Author name or email pattern. Defaults to your `user.email` for this repo. |
| `--all-authors` | Include everyone, and add the leaderboard and bus-factor estimate. |
| `--branch <name>` | Branch or revision to read. Defaults to `HEAD`. |
| `--alias-file <file>` | Extra [`.mailmap`-format](https://git-scm.com/docs/gitmailmap) file of author aliases, applied on top of the repo's own `.mailmap`. |
| `--top <n>` | Length of each top list (1 to 100, default 5). |
| `--json` | Print the full stats object instead of cards. |
| `--svg <file>` | Write the share card. |
| `--md [file]` | Write or print a Markdown summary. |
| `--no-color` | Plain output. `NO_COLOR` and non-TTY output turn colour off too. |

### Author aliases

The repo's `.mailmap` is always respected, for names, emails and `--author` matching alike. When you cannot or do not want to commit one, put the same lines in a file of your own and pass it with `--alias-file`. Each line maps an alias email to the identity it should count as:

```text
# Proper Name <proper@email>   <alias@email>
Ada Lovelace <ada@example.com> <ada@old-job.example>
Ada Lovelace <ada@example.com> <12345+ada@users.noreply.github.com>
```

Your default personal wrap follows the mapping too, so if your `user.email` is one of the aliases you still get every commit made under the canonical identity.

### What you get

Commits, active days, longest streak and longest break, busiest day, merges and reverts; hour and weekday histograms with a persona (night owl, early bird, 9-to-5er, weekend warrior); top files, directories and languages; biggest and smallest commits and your additions-to-deletions ratio; average subject length, top words minus stop-words, share of conventional commits, wip/typo/oops confessions and emoji use; `Co-authored-by` pairing; and a final one-line summary with a deterministic personality label.

## How it works

1. `git log --numstat` is spawned without a shell, with each commit framed by ASCII record and unit separators so multi-line messages never collide with file stats.
2. Output is parsed as it streams and folded into a collector that keeps only running tallies, so memory stays flat on long histories.
3. The finished stats object drives three renderers: box-drawn terminal cards (picocolors), a self-contained SVG using system fonts, and Markdown. `--json` prints the object itself.

With `--compare`, the second year is read by its own `git log` run, concurrently with the first, using the same author and branch filters.

Hours use each commit's own author timezone, so a 23:00 commit in Karachi and one in Berlin both count as late night. Lock files, `dist/`, minified and generated files are left out of the language and file rankings. More detail in [docs/DESIGN.md](docs/DESIGN.md).

## Roadmap

- A PNG export alongside the SVG card for platforms that do not render SVG.
- Run `Co-authored-by` trailers through the mailmap as well, so pairing stats merge aliases the way authors already do.
- Regenerate the README demo card with `--compare` so the delta badges are visible at a glance.

## Contributing

Issues and pull requests are welcome; see [CONTRIBUTING.md](CONTRIBUTING.md). `pnpm test` builds a throwaway fixture repo with fixed dates, so tests are deterministic.

## License

[MIT](LICENSE) © 2026 Ahmad Salman Khan
