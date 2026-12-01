"use client";

import { useState } from "react";

import { ImageUpload, type TeamImage } from "@/features/teams/image-upload";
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
