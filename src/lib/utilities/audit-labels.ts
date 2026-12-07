// Readable audit entries for /admin/audit (appflow.md 13f; step 5.4). The action names are the ones
// schema.md 4.6 lists; an unknown one reads as words, so a new trigger never breaks the page.

export type AuditEntryShape = {
  action: string;
  table_name: string;
  row_id: string;
  before: unknown;
  after: unknown;
};

const LABELS: Record<string, string> = {
  "person.delete": "Deleted profile",
  "person.unlink": "Unlinked profile",
  "person.photo_remove": "Removed photo",
  "person.position": "Changed position",
  "person.merge": "Merged people",
  "person.update": "Edited profile",
  "account.block": "Blocked account",
  "account.unblock": "Unblocked account",
  "account.admin_grant": "Granted admin",
  "account.admin_remove": "Removed admin",
  "email.block": "Blocked email",
  "email.unblock": "Unblocked email",
  "claim.pending": "Claimed a profile",
  "claim.approved": "Approved claim",
  "claim.rejected": "Rejected claim",
  "claim.cancelled": "Claim cancelled",
  "team.pending": "Registered team",
  "team.active": "Approved team",
  "team.rejected": "Rejected team",
  "team.archived": "Archived team",
  "team.update": "Edited team",
  "team.captain": "Changed captain",
  "team.owner": "Changed owner",
  "membership.add": "Joined squad",
  "membership.end": "Left squad",
  "invite.pending": "Invited player",
  "invite.accepted": "Accepted invite",
  "invite.declined": "Declined invite",
  "invite.cancelled": "Cancelled invite",
  "match.scheduled": "Created fixture",
  "match.live": "Started match",
  "match.finished": "Finished match",
  "match.cancelled": "Cancelled match",
  "match.update": "Edited fixture",
  "match.delete": "Deleted fixture",
  "event.create": "Recorded event",
  "event.update": "Changed event",
  "event.delete": "Deleted event",
  "lineup.save": "Saved team sheet",
  "fulltime.save": "Saved full time",
  "rating_config.update": "Changed rating weights",
  "report.open": "Reported profile",
  "report.dismissed": "Dismissed report",
  "report.actioned": "Resolved report",
  "tournament.complete": "Completed tournament",
};

function field(value: unknown, key: string): string | null {
  if (value && typeof value === "object" && key in value) {
    const found = (value as Record<string, unknown>)[key];
    return typeof found === "string" ? found : null;
  }
  return null;
}

/** "match.live" → "Started match" ("Reopened match" when it was finished before). */
export function auditActionLabel(entry: AuditEntryShape): string {
  if (entry.action === "match.live" && field(entry.before, "status") === "finished") {
    return "Reopened match";
  }
  const known = LABELS[entry.action];
  if (known) return known;
  const words = entry.action.replace(/[._]/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Where an entry's subject lives in the app, or null (accounts have no page). */
export function auditTarget(entry: AuditEntryShape): { label: string; href: string } | null {
  const personId = field(entry.after, "person_id") ?? field(entry.before, "person_id");
  switch (entry.table_name) {
    case "matches":
      return { label: "Open match", href: `/admin/matches/${entry.row_id}` };
    case "match_lineups":
      return { label: "Open match", href: `/admin/matches/${entry.row_id.split("/")[0]}` };
    case "match_events": {
      const matchId = field(entry.after, "match_id") ?? field(entry.before, "match_id");
      return matchId ? { label: "Open match", href: `/admin/matches/${matchId}` } : null;
    }
    case "people":
    case "football_profiles":
      return { label: "Open profile", href: `/players/${entry.row_id}` };
    case "teams":
      return { label: "Open team", href: `/teams/${entry.row_id}` };
    case "team_members":
    case "invites":
    case "claims":
    case "profile_reports":
      return personId ? { label: "Open profile", href: `/players/${personId}` } : null;
    case "tournaments":
      return { label: "Open tournament", href: `/admin/tournaments/${entry.row_id}` };
    case "blocked_emails":
      return { label: "Blocked emails", href: "/admin/blocked" };
    case "rating_config":
      return { label: "Settings", href: "/admin/settings" };
    default:
      return null;
  }
}

/** A before / after payload as short "key: value" lines for the folded details. */
export function auditDetailLines(value: unknown): { key: string; value: string }[] {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return value == null ? [] : [{ key: "value", value: JSON.stringify(value) }];
  }
  return Object.entries(value as Record<string, unknown>).map(([key, item]) => {
    const text = typeof item === "string" ? item : JSON.stringify(item);
    return { key, value: text.length > 160 ? `${text.slice(0, 157)}…` : text };
  });
}
