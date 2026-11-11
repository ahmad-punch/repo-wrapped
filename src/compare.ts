import { hourLabel } from "./render/text.js";
import type { WrappedStats } from "./stats.js";

export type MetricKey =
  | "commits"
  | "activeDays"
  | "longestStreak"
  | "filesTouched"
  | "linesAdded"
  | "linesDeleted";

export interface MetricDelta {
  key: MetricKey;
  label: string;
  current: number;
  previous: number;
  change: number;
  /** Change relative to the previous year, or null when that year was zero. */
  percent: number | null;
}

export type TraitKey = "peakHour" | "peakWeekday" | "persona" | "topLanguage" | "personality";

export interface TraitChange {
  key: TraitKey;
  label: string;
  current: string;
  previous: string;
  changed: boolean;
}

export interface Comparison {
  year: string;
  against: string;
  /** True when the comparison year has no matching commits; metrics and traits are then empty. */
  empty: boolean;
  metrics: MetricDelta[];
  traits: TraitChange[];
  /** Hours the peak moved on the 24-hour clock: positive is later, negative earlier. */
  peakHourShift: number | null;
  summary: string;
}

const METRICS: Array<{ key: MetricKey; label: string; read: (stats: WrappedStats) => number }> = [
  { key: "commits", label: "Commits", read: (s) => s.totals.commits },
  { key: "activeDays", label: "Active days", read: (s) => s.totals.activeDays },
  { key: "longestStreak", label: "Longest streak", read: (s) => s.streaks.longest?.days ?? 0 },
  { key: "filesTouched", label: "Files touched", read: (s) => s.totals.filesTouched },
  { key: "linesAdded", label: "Lines added", read: (s) => s.totals.linesAdded },
  { key: "linesDeleted", label: "Lines deleted", read: (s) => s.totals.linesDeleted },
];

const TRAITS: Array<{ key: TraitKey; label: string; read: (stats: WrappedStats) => string }> = [
  { key: "peakHour", label: "Peak hour", read: (s) => hourLabel(s.time.peakHour) },
  { key: "peakWeekday", label: "Peak day", read: (s) => s.time.peakWeekday },
  { key: "persona", label: "Persona", read: (s) => s.time.persona },
  { key: "topLanguage", label: "Top language", read: (s) => s.files.languages[0]?.name ?? "n/a" },
  { key: "personality", label: "Personality", read: (s) => s.personality.label },
];

/**
 * Lines up the selected year against another one. `previous` may hold zero
 * commits; the comparison then carries only an explanation, never fake deltas.
 */
export function compareYears(
  current: WrappedStats,
  previous: WrappedStats,
  years: { year: string; against: string },
): Comparison {
  if (previous.totals.commits === 0) {
    return {
      ...years,
      empty: true,
      metrics: [],
      traits: [],
      peakHourShift: null,
      summary: emptyYearMessage(current, years.against),
    };
  }
  const metrics = METRICS.map(({ key, label, read }) => delta(key, label, read(current), read(previous)));
  const traits = TRAITS.map(({ key, label, read }) => {
    const [now, then] = [read(current), read(previous)];
    return { key, label, current: now, previous: then, changed: now !== then };
  });
  return {
    ...years,
    empty: false,
    metrics,
    traits,
    peakHourShift: hourShift(previous.time.peakHour, current.time.peakHour),
    summary: summarize(metrics[0]!, traits.find((trait) => trait.key === "persona")!, years.against),
  };
}

function delta(key: MetricKey, label: string, current: number, previous: number): MetricDelta {
  const change = current - previous;
  return {
    key,
    label,
    current,
    previous,
    change,
    percent: previous === 0 ? null : Math.round((change / previous) * 1000) / 1000,
  };
}

/** The shortest way round the clock from `from` to `to`, in -11..12 hours. */
export function hourShift(from: number, to: number): number {
  const forward = (((to - from) % 24) + 24) % 24;
  return forward > 12 ? forward - 24 : forward;
}

function summarize(commits: MetricDelta, persona: TraitChange, against: string): string {
  const pace =
    commits.change === 0
      ? `Same number of commits as ${against}`
      : `${Math.abs(Math.round((commits.percent ?? 0) * 100))}% ${commits.change > 0 ? "more" : "fewer"} commits than ${against}`;
  const identity = persona.changed
    ? `and a switch from ${persona.previous} to ${persona.current}`
    : `still a ${persona.current}`;
  return `${pace}, ${identity}.`;
}

function emptyYearMessage(current: WrappedStats, against: string): string {
  const { author, allAuthors } = current.filters;
  const who = author ? ` by ${author}` : "";
  const hint = author && !allAuthors
    ? "Pick another year for --compare, or add --all-authors."
    : "Pick another year for --compare.";
  return `No commits${who} in ${against}, so there is nothing to compare against. ${hint}`;
}
