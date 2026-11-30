"use client";

import { useId } from "react";

import { batchLabel } from "./card-stats";

// Batch medal (design.md 8.7), the mock's SVG unchanged. A client component only for useId():
// several cards on one page each need their own gradient ids.

// [cx, cy, rotation] of the 14 laurel leaves, 7 per side from the bottom up (from the mock).
const LEAVES: readonly (readonly [number, number, number])[] = [
  [29.9, 82.2, -220],
  [20.5, 73.9, -201],
  [14.3, 63.0, -182],
  [12.0, 50.7, -163],
  [13.9, 38.3, -144],
  [19.7, 27.1, -125],
  [28.8, 18.5, -106],
  [70.1, 82.2, 40],
  [79.5, 73.9, 21],
  [85.7, 63.0, 2],
  [88.0, 50.7, -17],
  [86.1, 38.3, -36],
  [80.3, 27.1, -55],
  [71.2, 18.5, -74],
];

export function BatchMedal({ batchYear }: { batchYear: number | null }) {
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const ring = `${id}-rg`;
  const leaf = `${id}-lf`;
  const disc = `${id}-cg`;

  return (
    <div className="pc-md">
      <svg width="104" height="104" viewBox="0 0 100 100">
        <defs>
          <linearGradient id={ring} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset=".35" stopColor="#8fb6d6" />
            <stop offset=".6" stopColor="#e9f4fb" />
            <stop offset="1" stopColor="#4d6f96" />
          </linearGradient>
          <linearGradient id={leaf} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#A8DFF7" />
            <stop offset="1" stopColor="#0BA8E4" />
          </linearGradient>
          <radialGradient id={disc} cx=".4" cy=".35">
            <stop offset="0" stopColor="#1D2F63" />
            <stop offset="1" stopColor="#070E22" />
          </radialGradient>
        </defs>
        <circle cx="50" cy="50" r="48" fill={`url(#${ring})`} />
        <circle cx="50" cy="50" r="44" fill={`url(#${disc})`} />
        {LEAVES.map(([cx, cy, rotate]) => (
          <ellipse
            key={`${cx}-${cy}`}
            cx={cx}
            cy={cy}
            rx="3.4"
            ry="7.8"
            transform={`rotate(${rotate} ${cx} ${cy})`}
            fill={`url(#${leaf})`}
          />
        ))}
        <text
          x="50"
          y="52"
          textAnchor="middle"
          fontStyle="italic"
          fontWeight="800"
          fontSize="34"
          fill="#fff"
        >
          {batchLabel(batchYear)}
        </text>
        <text
          x="50"
          y="69"
          textAnchor="middle"
          fontStyle="italic"
          fontWeight="700"
          fontSize="14"
          fill="#A8DFF7"
        >
          Batch
        </text>
        <path
          d="M50 77 l2.4 4.8 5.3.8-3.8 3.7.9 5.3-4.8-2.5-4.8 2.5.9-5.3-3.8-3.7 5.3-.8z"
          fill="#0BA8E4"
          stroke="#A8DFF7"
          strokeWidth=".6"
        />
      </svg>
    </div>
  );
}
