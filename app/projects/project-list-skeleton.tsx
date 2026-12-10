import { Skeleton, SkeletonStatus } from "@/components/ui/skeleton";

export function ProjectListSkeleton() {
  return (
    <div>
      <div aria-hidden="true" className="space-y-3">
        <Skeleton className="h-11 max-w-sm border border-input bg-muted/50" />
        <div className="divide-y divide-border/60 rounded-lg border border-border/60 bg-card">
          {Array.from({ length: 4 }, (_, index) => (
            <div key={index} className="flex min-h-[4.75rem] items-center gap-4 px-3">
              <Skeleton className="size-8 shrink-0" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-2/5 rounded" />
                <Skeleton className="h-3 w-3/5 rounded" />
              </div>
              <Skeleton className="hidden h-4 w-24 rounded sm:block" />
            </div>
          ))}
        </div>
      </div>
      <SkeletonStatus label="Loading projects" />
    </div>
  );
}
