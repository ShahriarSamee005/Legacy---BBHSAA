"use client";

import { Camera } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

import { CardPhotoStep, type CardPhotoStepProps } from "./card-photo-step";

// "Change card photo" on /me (design.md 9, 11.2): a full-screen sheet on phones, a dialog on
// desktop. Saving closes it and reloads /me with ?reveal=1, so the new card shows with the reveal
// (design.md 7, step 4.4).

const DESKTOP = "(min-width: 768px)";

function subscribe(onChange: () => void) {
  const query = window.matchMedia(DESKTOP);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function useIsDesktop() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(DESKTOP).matches,
    () => false,
  );
}

const TITLE = "Change card photo";
const DESCRIPTION = "Your photo sits on your card. Drag or zoom to place it.";

export function CardPhotoSheet(props: Omit<CardPhotoStepProps, "onSaved" | "onSkip">) {
  const [open, setOpen] = useState(false);
  const isDesktop = useIsDesktop();
  const router = useRouter();

  const step = (
    <CardPhotoStep
      {...props}
      onSaved={() => {
        setOpen(false);
        router.replace("/me?reveal=1", { scroll: false });
      }}
    />
  );

  const trigger = (
    <Button size="lg" variant="outline" onClick={() => setOpen(true)}>
      <Camera aria-hidden strokeWidth={1.75} />
      {TITLE}
    </Button>
  );

  if (isDesktop) {
    return (
      <>
        {trigger}
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="font-display text-2xl font-bold">{TITLE}</DialogTitle>
              <DialogDescription className="text-[15px]">{DESCRIPTION}</DialogDescription>
            </DialogHeader>
            {open && step}
          </DialogContent>
        </Dialog>
      </>
    );
  }

  return (
    <>
      {trigger}
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="overflow-y-auto p-4 pb-8 data-[side=bottom]:h-dvh">
          <SheetHeader className="p-0 pr-12">
            <SheetTitle className="font-display text-2xl font-bold">{TITLE}</SheetTitle>
            <SheetDescription className="text-[15px]">{DESCRIPTION}</SheetDescription>
          </SheetHeader>
          {open && step}
        </SheetContent>
      </Sheet>
    </>
  );
}
