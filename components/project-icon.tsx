import { FolderKanban } from "lucide-react";

import { cn } from "@/lib/utils";

export function ProjectIcon({ icon, className }: { icon: string | null; className?: string }) {
  return (
    <span aria-hidden="true" className={cn("inline-flex size-5 shrink-0 items-center justify-center text-base leading-none", className)}>
      {icon ?? <FolderKanban className="size-4 text-muted-foreground" />}
    </span>
  );
}
