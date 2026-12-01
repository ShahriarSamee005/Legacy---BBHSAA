"use client";

import type { PersonSearchOptions, PersonSearchResult } from "@/features/people/actions";
import type { MyClaim, ReviewableClaim } from "@/features/people/claim-queries";
import { ClaimReviewItem } from "@/features/people/claim-review-item";
import { ClaimSearch } from "@/features/people/claim-search";
import { ClaimStatusCard } from "@/features/people/claim-status-card";

// Claim samples for /dev/design (step 2.6). Sample data only: sending, withdrawing and reviewing
// are turned off.

const TEAM = {
  id: "00000000-0000-0000-0000-0000000000c1",
  name: "Blue Bird Old Boys",
  shortName: "BBOB",
  color: "#8B1E3F",
  logoUrl: null,
};

const UNCLAIMED: PersonSearchResult[] = [
  {
    id: "00000000-0000-0000-0000-0000000000b1",
    fullName: "Rahim Chowdhury",
    batchYear: 2012,
    photoUrl: null,
    claimed: false,
    hasFootballProfile: true,
    team: { name: TEAM.name, shortName: TEAM.shortName, primaryColor: TEAM.color, logoUrl: null },
  },
  {
    id: "00000000-0000-0000-0000-0000000000b2",
    fullName: "Rahim Uddin (owner, no position yet)",
    batchYear: 1998,
    photoUrl: null,
    claimed: false,
    hasFootballProfile: false,
    team: null,
  },
];

/** Fake search: unclaimed sample people, filtered by name and batch; "error" fails. */
async function sampleClaimSearch(
  query: string,
  options: PersonSearchOptions,
): Promise<PersonSearchResult[]> {
  await new Promise((resolve) => setTimeout(resolve, 400));
  if (query.toLowerCase() === "error") throw new Error("sample failure");
  return UNCLAIMED.filter(
    (person) =>
      person.fullName.toLowerCase().includes(query.toLowerCase()) &&
      (!options.batch || person.batchYear === options.batch),
  );
}

export function ClaimSearchSample() {
  return (
    <div className="max-w-xl">
      <ClaimSearch search={sampleClaimSearch} createHref="#" canSubmit={false} />
    </div>
  );
}

const BASE_CLAIM: MyClaim = {
  id: "00000000-0000-0000-0000-0000000000d1",
  status: "pending",
  message: "I'm Rahim from batch 2012, I play left back.",
  position: null,
  rejectReason: null,
  createdAt: "2026-12-01T08:00:00Z",
  reviewedAt: null,
  person: {
    id: "00000000-0000-0000-0000-0000000000b1",
    fullName: "Rahim Chowdhury",
    batchYear: 2012,
    photoUrl: null,
    team: TEAM,
  },
};

const MY_CLAIMS: MyClaim[] = [
  BASE_CLAIM,
  {
    ...BASE_CLAIM,
    id: "00000000-0000-0000-0000-0000000000d2",
    status: "approved",
    reviewedAt: "2026-12-01T10:00:00Z",
  },
  {
    ...BASE_CLAIM,
    id: "00000000-0000-0000-0000-0000000000d3",
    status: "rejected",
    message: null,
    rejectReason: "This is a different Rahim: ours is batch 2010.",
    reviewedAt: "2026-12-01T10:00:00Z",
    person: { ...BASE_CLAIM.person!, team: null },
  },
  { ...BASE_CLAIM, id: "00000000-0000-0000-0000-0000000000d4", status: "cancelled", person: null },
];

export function ClaimStatusCardSamples() {
  return (
    <div className="flex max-w-2xl flex-col gap-3">
      {MY_CLAIMS.map((claim) => (
        <ClaimStatusCard key={claim.id} claim={claim} canWithdraw={false} />
      ))}
    </div>
  );
}

const REVIEW_CLAIMS: ReviewableClaim[] = [
  {
    id: "00000000-0000-0000-0000-0000000000e1",
    message: "I'm Rahim from batch 2012, I play left back.",
    claimPosition: null,
    createdAt: "2026-12-01T08:00:00Z",
    person: {
      id: "00000000-0000-0000-0000-0000000000b1",
      fullName: "Rahim Chowdhury",
      batchYear: 2012,
      photoUrl: null,
      position: "DEF",
      teamId: TEAM.id,
    },
    claimant: { name: "Rahim C.", email: null },
  },
  {
    id: "00000000-0000-0000-0000-0000000000e2",
    message: null,
    claimPosition: "MID",
    createdAt: "2026-12-01T09:00:00Z",
    person: {
      id: "00000000-0000-0000-0000-0000000000b2",
      fullName: "Shafiqul Islam",
      batchYear: 1998,
      photoUrl: null,
      position: null,
      teamId: null,
    },
    claimant: { name: "Shafiq Islam", email: "shafiq@example.com" },
  },
];

export function ClaimReviewSamples() {
  return (
    <div className="flex max-w-2xl flex-col gap-3">
      {REVIEW_CLAIMS.map((claim) => (
        <ClaimReviewItem key={claim.id} claim={claim} canReview={false} />
      ))}
    </div>
  );
}
