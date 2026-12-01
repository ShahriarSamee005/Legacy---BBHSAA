"use client";

import { LogOut } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { leaveTeam } from "./squad-actions";
import { ConfirmActionDialog } from "./squad-manager";

// "Leave team" on the player's own profile (appflow.md 6c, 9): confirm, then the membership ends
// and the team shows under his previous teams. A captain who leaves stops being captain.
export function LeaveTeamButton({
  teamId,
  teamName,
  className,
}: {
  teamId: string;
  teamName: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" className={cn(className)} onClick={() => setOpen(true)}>
        <LogOut aria-hidden strokeWidth={1.75} />
        Leave team
      </Button>
      <ConfirmActionDialog
        open={open}
        onOpenChange={setOpen}
        title={`Leave ${teamName}?`}
        body={`You become a free agent and any team can invite you. ${teamName} shows under your previous teams. If you're the captain, the team will have no captain.`}
        confirmLabel="Leave team"
        destructive
        onConfirm={() => leaveTeam(teamId)}
      />
    </>
  );
}
