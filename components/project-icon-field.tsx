"use client";

import { ProjectIcon } from "@/components/project-icon";
import { Button } from "@/components/ui/button";
import { EmojiPickerButton } from "@/components/ui/emoji-picker-button";

export function ProjectIconField({
  icon,
  onChange,
  disabled = false,
}: {
  icon: string | null;
  onChange: (icon: string | null) => void;
  disabled?: boolean;
}) {
  return (
    <div role="group" aria-label="Project icon" className="space-y-2">
      <p className="text-sm font-medium">Project icon</p>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex size-11 shrink-0 items-center justify-center rounded-md border border-border bg-muted/40">
          <ProjectIcon icon={icon} className="text-xl" />
          <span className="sr-only" role="status">{icon ? `Selected emoji ${icon}` : "Default folder icon"}</span>
        </div>
        <EmojiPickerButton
          inline
          label="Choose emoji"
          className="[&>button]:h-11 [&>button]:text-sm"
          onSelectEmoji={onChange}
          disabled={disabled}
        />
        {icon ? (
          <Button type="button" variant="ghost" className="h-11 px-2" disabled={disabled} onClick={() => onChange(null)}>
            Use folder
          </Button>
        ) : null}
      </div>
    </div>
  );
}
