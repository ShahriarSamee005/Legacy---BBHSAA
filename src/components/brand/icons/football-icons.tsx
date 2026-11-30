import type { ReactNode, SVGProps } from "react";

// Stand-in football icons (design.md 6, 14.2) until the custom set arrives.
// Paths are from Tabler Icons v3 (https://tabler.io/icons), MIT License,
// Copyright (c) 2020-2024 Paweł Kuna. The first six are exactly the ones embedded in
// docs/card-mock.html; shoe, hand-stop and the ball-plus are added for AST, SAV and G+A.
// Drawn in `currentColor` with the card's 1.9 stroke on a 24-unit grid.

type IconProps = Omit<SVGProps<SVGSVGElement>, "children"> & { size?: number };

function Icon({ size = 24, children, ...props }: IconProps & { children: ReactNode }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  );
}

const BALL = (
  <>
    <path d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0" />
    <path d="M12 7l4.76 3.45l-1.76 5.55h-6l-1.76 -5.55l4.76 -3.45" />
    <path d="M12 7v-4m3 13l2.5 3m-.74 -8.55l3.74 -1.45m-11.44 7.05l-2.56 2.95m.74 -8.55l-3.74 -1.45" />
  </>
);

/** APP: appearances (Tabler `shirt`). */
export function ShirtIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M15 4l6 2v5h-3v8a1 1 0 0 1 -1 1h-10a1 1 0 0 1 -1 -1v-8h-3v-5l6 -2a3 3 0 0 0 6 0" />
    </Icon>
  );
}

/** GLS: goals (Tabler `ball-football`). */
export function BallIcon(props: IconProps) {
  return <Icon {...props}>{BALL}</Icon>;
}

/** AST: assists (Tabler `shoe`, stand-in for a boot). */
export function BootIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 6h5.426a1 1 0 0 1 .863 .496l1.064 1.823a3 3 0 0 0 1.896 1.407l4.677 1.114a4 4 0 0 1 3.074 3.89v2.27a1 1 0 0 1 -1 1h-16a1 1 0 0 1 -1 -1v-10a1 1 0 0 1 1 -1" />
      <path d="M14 13l1 -2" />
      <path d="M8 18v-1a4 4 0 0 0 -4 -4h-1" />
      <path d="M10 12l1.5 -3" />
    </Icon>
  );
}

/** G+A: goals + assists (Tabler `ball-football`, scaled down, with a plus). */
export function BallPlusIcon(props: IconProps) {
  return (
    <Icon {...props}>
      {/* stroke scaled back up so it matches the other icons after scale(.8) */}
      <g transform="translate(0 4.8) scale(.8)" strokeWidth={1.9 / 0.8}>
        {BALL}
      </g>
      <path d="M19.5 1.5v6M16.5 4.5h6" />
    </Icon>
  );
}

/** CS: clean sheets (Tabler `shield`). */
export function ShieldIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 3a12 12 0 0 0 8.5 3a12 12 0 0 1 -8.5 15a12 12 0 0 1 -8.5 -15a12 12 0 0 0 8.5 -3" />
    </Icon>
  );
}

/** SAV: saves (Tabler `hand-stop`, stand-in for a glove). */
export function GloveIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M8 13v-7.5a1.5 1.5 0 0 1 3 0v6.5" />
      <path d="M11 5.5v-2a1.5 1.5 0 1 1 3 0v8.5" />
      <path d="M14 5.5a1.5 1.5 0 0 1 3 0v6.5" />
      <path d="M17 7.5a1.5 1.5 0 0 1 3 0v8.5a6 6 0 0 1 -6 6h-2h.208a6 6 0 0 1 -5.012 -2.7a69.74 69.74 0 0 1 -.196 -.3c-.312 -.479 -1.407 -2.388 -3.286 -5.728a1.5 1.5 0 0 1 .536 -2.022a1.867 1.867 0 0 1 2.28 .28l1.47 1.47" />
    </Icon>
  );
}

/** MOM: Man of the Match (Tabler `star`). */
export function StarIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 17.75l-6.172 3.245l1.179 -6.873l-5 -4.867l6.9 -1l3.086 -6.253l3.086 6.253l6.9 1l-5 4.867l1.179 6.873l-6.158 -3.245" />
    </Icon>
  );
}

/** BDF: Best Defender of the Match (Tabler `award`). */
export function AwardIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M6 9a6 6 0 1 0 12 0a6 6 0 1 0 -12 0" />
      <path d="M12 15l3.4 5.89l1.598 -3.233l3.598 .232l-3.4 -5.889" />
      <path d="M6.802 12l-3.4 5.89l3.598 -.233l1.598 3.232l3.4 -5.889" />
    </Icon>
  );
}

/** WIN: matches won (Tabler `trophy`). */
export function TrophyIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M8 21l8 0" />
      <path d="M12 17l0 4" />
      <path d="M7 4l10 0" />
      <path d="M17 4v8a5 5 0 0 1 -10 0v-8" />
      <path d="M3 9a2 2 0 1 0 4 0a2 2 0 1 0 -4 0" />
      <path d="M17 9a2 2 0 1 0 4 0a2 2 0 1 0 -4 0" />
    </Icon>
  );
}
