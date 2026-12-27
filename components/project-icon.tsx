"use client";

import { FolderKanban } from "lucide-react";
import { useState } from "react";

import { getEmojiAssetUrl } from "@/lib/emoji";
import { cn } from "@/lib/utils";

export function ProjectIcon({ icon, className }: { icon: string | null; className?: string }) {
  const [unavailableIcon, setUnavailableIcon] = useState<string | null>(null);

  return (
    <span aria-hidden="true" className={cn("inline-flex size-5 shrink-0 items-center justify-center", className)}>
      {icon && icon !== unavailableIcon ? (
        // The picker uses the same images, independent of installed emoji fonts.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={icon}
          src={getEmojiAssetUrl(icon)}
          alt=""
          className="size-full"
          draggable={false}
          onError={() => setUnavailableIcon(icon)}
        />
      ) : (
        <FolderKanban className="size-4 text-muted-foreground" />
      )}
    </span>
  );
}
