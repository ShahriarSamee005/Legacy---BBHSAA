"use client";

import { motion, useMotionValue, useSpring } from "motion/react";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from "react";

import { cn } from "@/lib/utils";

// The interactive card (design.md 7, 8.9, 10.3; step 4.4): the front and the back stacked, with
//   - flip: tap the card (or Enter / Space on its button), a 400 ms Y rotation; a cross-fade with
//     reduced motion,
//   - tilt: up to 6° following the pointer, only with a fine pointer that can hover; a light
//     highlight on the frame follows the cursor,
//   - twinkle: the sparkles' CSS loop (card.css), off with reduced motion,
//   - reveal: rise, scale 0.9 → 1, sparkles one by one and a light sweep (~900 ms), once; the
//     `reveal` query parameter is then dropped so a refresh doesn't replay it.
// The faces stay server-rendered (`front` / `back` are elements); this only moves them.

const EASE_STANDARD = [0.2, 0.8, 0.2, 1] as const;
const EASE_EMPHASIS = [0.3, 1.3, 0.5, 1] as const;
const MAX_TILT = 6;

const REDUCED = "(prefers-reduced-motion: reduce)";

function subscribeReduced(onChange: () => void) {
  const query = window.matchMedia(REDUCED);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** prefers-reduced-motion, kept in sync (false on the server). */
function usePrefersReducedMotion() {
  return useSyncExternalStore(
    subscribeReduced,
    () => window.matchMedia(REDUCED).matches,
    () => false,
  );
}

export function InteractiveCard({
  name,
  width,
  front,
  back,
  reveal = false,
  className,
}: {
  name: string;
  width: number;
  front: ReactNode;
  back: ReactNode;
  reveal?: boolean;
  className?: string;
}) {
  const reduce = usePrefersReducedMotion();
  const [flipped, setFlipped] = useState(false);
  const [canTilt, setCanTilt] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  const rotateX = useMotionValue(0);
  const rotateY = useMotionValue(0);
  const springX = useSpring(rotateX, { stiffness: 220, damping: 22 });
  const springY = useSpring(rotateY, { stiffness: 220, damping: 22 });

  useEffect(() => {
    const query = window.matchMedia("(hover: hover) and (pointer: fine)");
    const update = () => setCanTilt(query.matches && !reduce);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, [reduce]);

  // Play the reveal once: drop ?reveal=1 from the address without a navigation.
  useEffect(() => {
    if (!reveal) return;
    const url = new URL(window.location.href);
    if (!url.searchParams.has("reveal")) return;
    url.searchParams.delete("reveal");
    window.history.replaceState(window.history.state, "", url);
  }, [reveal]);

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    if (!canTilt || event.pointerType !== "mouse" || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    rotateY.set((px - 0.5) * 2 * MAX_TILT);
    rotateX.set(-(py - 0.5) * 2 * MAX_TILT);
    ref.current.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
    ref.current.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
    ref.current.style.setProperty("--shine", "1");
  }

  function onPointerLeave() {
    rotateX.set(0);
    rotateY.set(0);
    ref.current?.style.setProperty("--shine", "0");
  }

  const height = Math.round((width * 944) / 600);
  const revealing = reveal && !reduce;

  return (
    <div
      ref={ref}
      className={cn(
        "pc-interactive",
        !reduce && "pc-twinkle",
        revealing && "pc-revealing",
        reduce && "pc-reduced",
        className,
      )}
      style={{ width, height } as CSSProperties}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
    >
      <motion.div
        className="pc-tilt"
        style={{ rotateX: springX, rotateY: springY, transformPerspective: 1200 }}
        initial={reveal ? (reduce ? { opacity: 0 } : { opacity: 0, y: 40, scale: 0.9 }) : false}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: reduce ? 0.2 : 0.6, ease: reduce ? EASE_STANDARD : EASE_EMPHASIS }}
      >
        <motion.div
          className="pc-flip"
          animate={reduce ? undefined : { rotateY: flipped ? 180 : 0 }}
          transition={{ duration: 0.4, ease: EASE_STANDARD }}
        >
          <motion.div
            className="pc-face"
            aria-hidden={flipped}
            inert={flipped}
            animate={reduce ? { opacity: flipped ? 0 : 1 } : undefined}
            transition={{ duration: 0.4 }}
          >
            {front}
            <div className="pc-shine" aria-hidden />
            {revealing && <div className="pc-sweep" aria-hidden />}
          </motion.div>
          <motion.div
            className="pc-face pc-face--back"
            aria-hidden={!flipped}
            inert={!flipped}
            initial={false}
            animate={reduce ? { opacity: flipped ? 1 : 0 } : undefined}
            transition={{ duration: 0.4 }}
          >
            {back}
          </motion.div>
        </motion.div>
      </motion.div>
      <button
        type="button"
        className="pc-flip-button"
        aria-label={
          flipped ? `Show the front of ${name}'s card` : `Flip ${name}'s card to see career stats`
        }
        aria-pressed={flipped}
        onClick={() => setFlipped((value) => !value)}
      />
    </div>
  );
}
