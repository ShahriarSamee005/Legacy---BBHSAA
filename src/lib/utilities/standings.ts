// Standings wording (prd.md R6; schema.md 4.3 `tiebreakers`, 5 `v_standings`; step 4.3). The
// database ranks the table (`group_standings`); the app only explains the order it used. Unknown
// keys are ignored here as they are in the database.

const RULE_LABELS: Record<string, string> = {
  points: "points",
  goal_diff: "goal difference",
  goals_for: "goals scored",
  head_to_head: "head-to-head",
};

/** The known tiebreaker keys of a tournament's `tiebreakers` jsonb, in order, without repeats. */
export function tiebreakerRules(tiebreakers: unknown): string[] {
  if (!Array.isArray(tiebreakers)) return [];
  const rules: string[] = [];
  for (const rule of tiebreakers) {
    if (typeof rule === "string" && rule in RULE_LABELS && !rules.includes(rule)) rules.push(rule);
  }
  return rules;
}

/**
 * "Ranked by points, goal difference, goals scored, then head-to-head. Teams level on all of
 * these share a place." — the line under a league stage's tables.
 */
export function tiebreakerSentence(tiebreakers: unknown): string {
  const labels = tiebreakerRules(tiebreakers).map((rule) => RULE_LABELS[rule]!);
  if (labels.length === 0) return "Teams share their place and are listed by name.";
  if (labels.length === 1) {
    return `Ranked by ${labels[0]}. Teams level on ${labels[0]} share a place.`;
  }
  const list = `${labels.slice(0, -1).join(", ")}, then ${labels[labels.length - 1]}`;
  return `Ranked by ${list}. Teams level on all of these share a place.`;
}
