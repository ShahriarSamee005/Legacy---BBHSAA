"use client";

import { useState } from "react";

import type { PersonSearchResult } from "@/features/people/actions";
import { PersonSearch, PersonSearchRow } from "@/features/people/person-search";
import { ImageUpload, type TeamImage } from "@/features/teams/image-upload";
import { OwnerPicker, type OwnerChoice, type OwnerErrors } from "@/features/teams/owner-picker";
import { TeamColorPicker } from "@/features/teams/team-color-picker";

// Stateful samples for /dev/design (the picker and the upload are controlled components).
export function TeamColorPickerSample({ initial }: { initial: string }) {
  const [value, setValue] = useState(initial);
  return <TeamColorPicker value={value} onChange={setValue} />;
}

export function ImageUploadSample() {
  const [logo, setLogo] = useState<TeamImage | null>(null);
  const [jersey, setJersey] = useState<TeamImage | null>(null);
  const [color, setColor] = useState("");
  const samples = [
    ...(logo ? [{ label: "Logo", image: logo }] : []),
    ...(jersey ? [{ label: "Jersey", image: jersey }] : []),
  ];
  return (
    <div className="flex max-w-xl flex-col gap-6">
      <ImageUpload kind="logo" label="Logo" hint="Optional" value={logo} onChange={setLogo} />
      <ImageUpload
        kind="jersey"
        label="Jersey photo"
        hint="Optional"
        value={jersey}
        onChange={setJersey}
      />
      <TeamColorPicker value={color} onChange={setColor} samples={samples} />
      <ImageUpload
        kind="logo"
        label="Logo (error)"
        error="The image is too big."
        value={null}
        onChange={() => {}}
      />
    </div>
  );
}

const PEOPLE: PersonSearchResult[] = [
  {
    id: "00000000-0000-0000-0000-000000000001",
    fullName: "Rahim Chowdhury",
    batchYear: 2012,
    photoUrl: null,
    claimed: true,
    hasFootballProfile: true,
    team: { name: "Blue Bird Old Boys", shortName: "BBOB", primaryColor: "#8B1E3F", logoUrl: null },
  },
  {
    id: "00000000-0000-0000-0000-000000000002",
    fullName: "Rakib Hasan",
    batchYear: 2016,
    photoUrl: null,
    claimed: false,
    hasFootballProfile: true,
    team: null,
  },
  {
    id: "00000000-0000-0000-0000-000000000003",
    fullName: "Arif Rahman",
    batchYear: null,
    photoUrl: null,
    claimed: false,
    hasFootballProfile: true,
    team: null,
  },
];

/** Fake search for the gallery: no server, a short delay, "error" fails. */
async function sampleSearch(query: string): Promise<PersonSearchResult[]> {
  await new Promise((resolve) => setTimeout(resolve, 400));
  if (query.toLowerCase() === "error") throw new Error("sample failure");
  const term = query.toLowerCase();
  return PEOPLE.filter((person) => person.fullName.toLowerCase().includes(term));
}

export function PersonSearchSample() {
  const [picked, setPicked] = useState<PersonSearchResult | null>(null);
  return (
    <div className="flex flex-col gap-3">
      <PersonSearch search={sampleSearch} label="Search people (sample)" onSelect={setPicked} />
      {picked && (
        <div className="flex rounded-lg border border-border bg-surface p-3">
          <PersonSearchRow person={picked} />
        </div>
      )}
    </div>
  );
}

export function OwnerPickerSample() {
  const [value, setValue] = useState<OwnerChoice>({ mode: "existing", person: null });
  const [errors] = useState<OwnerErrors>({});
  return <OwnerPicker value={value} onChange={setValue} errors={errors} search={sampleSearch} />;
}
