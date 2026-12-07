import type { ReactNode } from "react";

import {
  CardPhotoStep,
  PhotoWorking,
  STEP_TEXT,
  StepNote,
} from "@/features/player-cards/card-photo-step";
import { PlayerCard, type PlayerCardProps } from "@/features/player-cards/player-card";
import { PlayerCardBack } from "@/features/player-cards/player-card-back";
import { ShareCardButton } from "@/features/player-cards/share-card-button";

// PlayerCard samples for /dev/design (design.md 13.3). Development only.
// Sample photos are the placeholder player drawn in docs/card-mock.html, as data URLs:
// without background for `cutout`, and with the mock's (unused) sky and pitch gradients added
// back as a background for `original`.

const PLAYER_PATHS = `
<path d="M118 600 Q128 470 230 440 L270 428 Q300 452 330 428 L372 440 Q478 470 490 600Z" fill="url(#kit)"/>
<path d="M270 428 Q300 470 330 428 L322 424 Q300 450 278 424Z" fill="#f2f2f2"/>
<rect x="276" y="376" width="48" height="60" rx="18" fill="#7a4a2e"/>
<ellipse cx="300" cy="318" rx="62" ry="76" fill="#8d5a3b"/>
<path d="M238 300 Q236 232 300 230 Q366 232 362 300 Q352 262 300 258 Q250 262 238 300Z" fill="#1d1410"/>
<ellipse cx="240" cy="326" rx="9" ry="16" fill="#7f4f33"/><ellipse cx="360" cy="326" rx="9" ry="16" fill="#7f4f33"/>`;

const DEFS = `<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fb7dd"/><stop offset="1" stop-color="#d9ecf7"/></linearGradient>
<linearGradient id="field" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4f8a3c"/><stop offset="1" stop-color="#2f6326"/></linearGradient>
<linearGradient id="kit" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9b2242"/><stop offset="1" stop-color="#5e0f27"/></linearGradient>
</defs>`;

// Same box as the mock's <svg viewBox="100 150 400 450">, so object-fit: cover = its "slice".
function svgDataUrl(body: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="450" viewBox="100 150 400 450">${DEFS}${body}</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const CUTOUT_URL = svgDataUrl(PLAYER_PATHS);
const ORIGINAL_URL = svgDataUrl(
  `<rect x="100" y="150" width="400" height="300" fill="url(#sky)"/><rect x="100" y="450" width="400" height="150" fill="url(#field)"/>${PLAYER_PATHS}`,
);

const SAMPLE_LOGO_URL = `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80" viewBox="0 0 80 80"><circle cx="40" cy="40" r="38" fill="#f5f5f5" stroke="#0f766e" stroke-width="4"/><path d="M40 14 L50 34 L72 36 L55 50 L60 70 L40 59 L20 70 L25 50 L8 36 L30 34Z" fill="#0f766e"/></svg>`,
)}`;

/**
 * The mock's player, exactly (design.md 13.3 fixture data): the mock draws its placeholder
 * without a background and shows it with the `original` mask.
 */
export const MOCK_CARD: PlayerCardProps = {
  name: "Rahim Chowdhury",
  teamName: "Blue Falcons FC",
  teamLogoUrl: null,
  teamShortName: "BF",
  teamColor: "#8b1e3f",
  position: "DEF",
  rating: 78,
  batchYear: 2019,
  photo: { url: CUTOUT_URL, mode: "original", crop: null },
  stats: [24, 11, 6, 3, 15, 4],
};

const CUTOUT = { url: CUTOUT_URL, mode: "cutout", crop: null } as const;
const ORIGINAL = { url: ORIGINAL_URL, mode: "original", crop: null } as const;

const SAMPLES: { label: string; props: PlayerCardProps }[] = [
  {
    label: "GK · team logo · cutout",
    props: {
      name: "Tanvir Ahmed",
      teamName: "Sylhet Strikers",
      teamLogoUrl: SAMPLE_LOGO_URL,
      teamShortName: "SYS",
      teamColor: "#0f766e",
      position: "GK",
      rating: 81,
      batchYear: 2008,
      photo: CUTOUT,
      stats: [31, 14, 96, 5, 19, 3],
    },
  },
  { label: "DEF · the mock's player", props: MOCK_CARD },
  {
    label: "MID · no logo, light team colour",
    props: {
      name: "Arif Hossain",
      teamName: "Old Birds United",
      teamLogoUrl: null,
      teamShortName: "OBU",
      teamColor: "#facc15",
      position: "MID",
      rating: 72,
      batchYear: 2012,
      photo: CUTOUT,
      stats: [18, 9, 7, 16, 3, 10],
    },
  },
  {
    label: "FWD · no logo, no short name",
    props: {
      name: "Shakib Rahman",
      teamName: "Green Valley Rovers",
      teamLogoUrl: null,
      teamShortName: null,
      teamColor: "#2460A8",
      position: "FWD",
      rating: 99,
      batchYear: 2015,
      photo: CUTOUT,
      stats: [40, 38, 12, 50, 9, 28],
    },
  },
  {
    label: "NEW · placeholder stats",
    props: {
      name: "Nayeem Islam",
      teamName: "Blue Falcons FC",
      teamLogoUrl: null,
      teamShortName: "BF",
      teamColor: "#8b1e3f",
      position: "DEF",
      rating: null,
      batchYear: 2021,
      photo: CUTOUT,
      stats: null,
    },
  },
  {
    label: "No photo",
    props: {
      name: "Fahim Uddin",
      teamName: "Sylhet Strikers",
      teamLogoUrl: SAMPLE_LOGO_URL,
      teamShortName: "SYS",
      teamColor: "#0f766e",
      position: "MID",
      rating: 66,
      batchYear: 2010,
      photo: null,
      stats: [12, 4, 3, 7, 1, 6],
    },
  },
  {
    label: "Free agent",
    props: {
      name: "Rafiq Mia",
      teamName: null,
      teamLogoUrl: null,
      teamShortName: null,
      teamColor: null,
      position: "FWD",
      rating: null,
      batchYear: 1998,
      photo: CUTOUT,
      stats: null,
    },
  },
  {
    label: "Long name · shrinks",
    props: {
      name: "Mohammed Shahriar Kabir Khan",
      teamName: "Blue Falcons FC",
      teamLogoUrl: null,
      teamShortName: "BF",
      teamColor: "#8b1e3f",
      position: "GK",
      rating: 70,
      batchYear: 2005,
      photo: CUTOUT,
      stats: [22, 8, 61, 2, 12, 1],
    },
  },
  {
    label: "Long name · first + last",
    props: {
      name: "Muhammad Abdur Rahman Chowdhury",
      teamName: "Blue Falcons FC",
      teamLogoUrl: null,
      teamShortName: "BF",
      teamColor: "#8b1e3f",
      position: "DEF",
      rating: 68,
      batchYear: 2003,
      photo: CUTOUT,
      stats: [20, 6, 2, 1, 9, 0],
    },
  },
  {
    label: "Long name · first + last (longer 4-part name)",
    props: {
      name: "Mohammed Shahriar Rahman Chowdhury",
      teamName: "Sylhet Strikers",
      teamLogoUrl: SAMPLE_LOGO_URL,
      teamShortName: "SYS",
      teamColor: "#0f766e",
      position: "FWD",
      rating: 77,
      batchYear: 2011,
      photo: CUTOUT,
      stats: [26, 19, 7, 26, 5, 15],
    },
  },
  {
    label: "Long name · ellipsis",
    props: {
      name: "Abdulmuhaiminulislamchowdhurykhan",
      teamName: "Blue Falcons FC",
      teamLogoUrl: null,
      teamShortName: "BF",
      teamColor: "#8b1e3f",
      position: "MID",
      rating: 64,
      batchYear: 2000,
      photo: CUTOUT,
      stats: [9, 2, 1, 3, 0, 4],
    },
  },
  {
    label: "Long team name · shrinks",
    props: {
      name: "Sabbir Hasan",
      teamName: "Blue Bird Alumni Veterans Football Club",
      teamLogoUrl: null,
      teamShortName: "BBAV",
      teamColor: "#1D2F63",
      position: "FWD",
      rating: 75,
      batchYear: 1995,
      photo: CUTOUT,
      stats: [27, 21, 8, 29, 6, 14],
    },
  },
  {
    label: "Long team name · ellipsis",
    props: {
      name: "Jamil Ahmed",
      teamName: "Blue Bird High School Alumni Veterans Football Club",
      teamLogoUrl: null,
      teamShortName: "BBAV",
      teamColor: "#1D2F63",
      position: "FWD",
      rating: 75,
      batchYear: 1995,
      photo: CUTOUT,
      stats: [27, 21, 8, 29, 6, 14],
    },
  },
  {
    label: "No batch",
    props: {
      name: "Imran Khan",
      teamName: "Old Birds United",
      teamLogoUrl: null,
      teamShortName: "OBU",
      teamColor: "#facc15",
      position: "DEF",
      rating: 61,
      batchYear: null,
      photo: CUTOUT,
      stats: [8, 3, 1, 0, 4, 0],
    },
  },
];

// The two long-name rules (design.md 8.8): shrink, then first + last name.
const LONG_NAMES = SAMPLES.filter(({ props }) =>
  ["Mohammed Shahriar Kabir Khan", "Mohammed Shahriar Rahman Chowdhury"].includes(props.name),
).map(({ props }) => props);

function Sample({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2" data-testid="card-sample">
      <span className="text-[13px] font-medium tracking-[0.04em] text-text-muted uppercase">
        {label}
      </span>
      {children}
    </div>
  );
}

// The interactive sample (step 4.4): a MID with a career and five previous teams.
const FLIP_CARD: PlayerCardProps = {
  name: "Arif Flip Sample",
  teamName: "Blue Birds United",
  teamLogoUrl: null,
  teamShortName: "BBU",
  teamColor: "#2460A8",
  position: "MID",
  rating: 72,
  batchYear: 2014,
  photo: null,
  stats: [24, 9, 11, 20, 5, 15],
};

const FLIP_BACK = {
  career: {
    appearances: 24,
    starts: 21,
    goals: 11,
    assists: 9,
    cleanSheets: 2,
    saves: 0,
    motm: 5,
    bestDefender: 1,
    yellows: 3,
    reds: 1,
    wins: 15,
  },
  previousTeams: [
    { id: "s1", name: "Night Owls FC", shortName: "NOFC", logoUrl: null, color: "#0B1020" },
    { id: "s2", name: "Lemon Lions", shortName: "LEM", logoUrl: null, color: "#FFF4B0" },
    { id: "s3", name: "Green Valley Rovers", shortName: "GVR", logoUrl: null, color: "#15803D" },
    { id: "s4", name: "Phoenix", shortName: null, logoUrl: null, color: null },
    { id: "s5", name: "Sylhet Strikers", shortName: "SYS", logoUrl: null, color: "#B42318" },
    { id: "s6", name: "Sixth Team (not shown)", shortName: "SIX", logoUrl: null, color: "#000000" },
  ],
  memberSince: 2025,
};

export function CardSamples() {
  return (
    <div className="flex flex-col gap-10">
      <div className="grid justify-items-start gap-10 sm:grid-cols-2 xl:grid-cols-3">
        {SAMPLES.map(({ label, props }) => (
          <Sample key={label} label={label}>
            <PlayerCard {...props} width={328} />
          </Sample>
        ))}
      </div>

      <Sample label="Long names · 288 px (fits a 320 px screen)">
        <div className="flex flex-col gap-6" data-testid="long-names-288">
          {LONG_NAMES.map((props) => (
            <PlayerCard key={props.name} {...props} width={288} />
          ))}
        </div>
      </Sample>

      <Sample label="Photo modes · cutout / original (photo with a background)">
        <div className="flex flex-wrap gap-6">
          <PlayerCard {...MOCK_CARD} photo={CUTOUT} width={160} />
          <PlayerCard {...MOCK_CARD} photo={ORIGINAL} width={160} />
        </div>
      </Sample>

      <Sample label="Saved crop (design.md 8.5) · centred / zoom 1.6 on the head / zoom 2 top-left">
        <div className="flex flex-wrap gap-6" data-testid="saved-crops">
          <PlayerCard {...MOCK_CARD} photo={{ ...ORIGINAL, crop: null }} width={160} />
          <PlayerCard
            {...MOCK_CARD}
            photo={{ ...ORIGINAL, crop: { x: 0.5, y: 0.25, zoom: 1.6 } }}
            width={160}
          />
          <PlayerCard
            {...MOCK_CARD}
            photo={{ ...ORIGINAL, crop: { x: 0, y: 0, zoom: 2 } }}
            width={160}
          />
        </div>
      </Sample>

      <Sample label="Mini card · 120 px">
        <div className="flex flex-wrap gap-4">
          <PlayerCard {...MOCK_CARD} width={120} />
          <PlayerCard {...SAMPLES[0].props} width={120} />
        </div>
      </Sample>

      <Sample label="Interactive (step 4.4) · tap or Enter to flip, tilt with a mouse, twinkle; reduced motion: cross-fade, no tilt or twinkle">
        <div className="flex flex-col items-start gap-2" data-testid="interactive-card">
          <PlayerCard {...FLIP_CARD} width={328} variant="interactive" back={FLIP_BACK} />
          <span className="text-[13px] text-text-muted">Tap card to flip</span>
        </div>
      </Sample>

      <Sample label="ShareCardButton (step 4.5) · the sample player doesn't exist, so a tap shows the error and Retry">
        <div className="flex max-w-xs" data-testid="share-card-button">
          <ShareCardButton
            personId="00000000-0000-4000-8000-0000000000ff"
            name="Arif Flip Sample"
          />
        </div>
      </Sample>

      <Sample label="Back of the card (design.md 8.8) · career + 5 previous teams (logo, shield, light colour) / no matches, no previous teams">
        <div className="flex flex-wrap gap-6" data-testid="card-backs">
          <PlayerCardBack
            {...FLIP_BACK}
            name={FLIP_CARD.name}
            batchYear={FLIP_CARD.batchYear}
            width={288}
          />
          <PlayerCardBack
            name="Nayeem Back Sample"
            batchYear={null}
            career={null}
            previousTeams={[]}
            memberSince={2026}
            width={288}
          />
        </div>
      </Sample>

      <Sample label="Reference · 600 px base, compare with docs/card-mock.html (plate line differs on purpose)">
        <div className="-mx-4 overflow-x-auto px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
          <div className="w-max px-6 py-8" data-testid="card-reference">
            <PlayerCard {...MOCK_CARD} width={600} />
          </div>
        </div>
      </Sample>
    </div>
  );
}

const STEP_CARD = {
  name: "Rahim Chowdhury",
  teamName: null,
  teamLogoUrl: null,
  teamShortName: null,
  teamColor: null,
  position: "DEF",
  rating: null,
  batchYear: 2019,
  stats: null,
} as const;

/** The card photo step (design.md 9): live, plus its Working state and notes. */
export function CardPhotoSamples() {
  return (
    <div className="flex flex-col gap-10">
      <Sample label="Live · pick a photo (Save fails here: there's no player)">
        <div className="max-w-xl">
          <CardPhotoStep personId="00000000-0000-0000-0000-000000000000" card={STEP_CARD} />
        </div>
      </Sample>
      <Sample label="Working">
        <PhotoWorking card={STEP_CARD} status={STEP_TEXT.removing} />
      </Sample>
      <Sample label="Notes (amber)">
        <div className="flex max-w-[320px] flex-col gap-3">
          {/* written out (not a list): a server-rendered list of client components warned
              about keys in dev even with unique keys */}
          <StepNote>{STEP_TEXT.small}</StepNote>
          <StepNote>{STEP_TEXT.noFace}</StepNote>
          <StepNote>{STEP_TEXT.toolsFailed}</StepNote>
          <StepNote>{STEP_TEXT.wrongType}</StepNote>
        </div>
      </Sample>
    </div>
  );
}
