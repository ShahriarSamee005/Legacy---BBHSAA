"use client";

// Team filter for /players (design.md 11.1, step 2.7): applies as soon as a team is picked
// (submits its search form). Lists active teams; the list shows that team's current squad.
export function TeamFilter({
  teams,
  value,
}: {
  teams: { id: string; name: string }[];
  value?: string;
}) {
  return (
    <>
      <label htmlFor="team" className="sr-only">
        Team
      </label>
      <select
        id="team"
        name="team"
        defaultValue={value ?? ""}
        onChange={(event) => event.currentTarget.form?.requestSubmit()}
        className="h-11 max-w-full min-w-0 rounded-full border border-border bg-surface px-4 font-display text-[15px] font-bold text-text-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <option value="">All teams</option>
        {teams.map((team) => (
          <option key={team.id} value={team.id}>
            {team.name}
          </option>
        ))}
      </select>
    </>
  );
}
