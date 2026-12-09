"use client";

import { ProjectIcon } from "@/components/project-icon";
import { EmojiPickerButton } from "@/components/ui/emoji-picker-button";

export function ProjectIconField({
  icon,
  onChange,
  disabled = false,
  inline = true,
  label = "Project icon",
}: {
  icon: string | null;
  onChange: (icon: string | null) => void;
  disabled?: boolean;
  inline?: boolean;
  label?: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap items-center gap-2">
      <EmojiPickerButton
        inline={inline}
        label={label}
        trigger={<ProjectIcon icon={icon} className="size-6" />}
        defaultOption={icon ? { label: "Use folder", onSelect: () => onChange(null) } : undefined}
        onSelectEmoji={onChange}
        disabled={disabled}
      />
      <span className="sr-only" role="status">{icon ? `Selected emoji ${icon}` : "Default folder icon"}</span>
    </div>
  );
}
