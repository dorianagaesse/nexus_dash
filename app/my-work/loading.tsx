import { Skeleton, SkeletonStatus } from "@/components/ui/skeleton";

export default function MyWorkLoading() {
  return (
    <main className="container py-10 sm:py-16" aria-busy="true">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <Skeleton className="h-9 w-40" />
          <Skeleton className="h-4 w-20" />
        </div>
        <Skeleton className="h-11 w-full max-w-2xl rounded-lg" />
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, index) => (
            <Skeleton key={index} className="h-20 w-full rounded-xl" />
          ))}
        </div>
      </div>
      <SkeletonStatus label="Loading your work" />
    </main>
  );
}
