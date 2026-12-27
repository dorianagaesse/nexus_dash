import { Skeleton, SkeletonStatus } from "@/components/ui/skeleton";

export default function ProjectTodosLoading() {
  return (
    <main className="container py-6 sm:py-10" aria-busy="true">
      <div className="mx-auto w-full max-w-5xl space-y-6">
        <div className="space-y-3">
          <Skeleton className="h-11 w-32 rounded-lg" />
          <Skeleton className="h-6 w-28 rounded-full" />
          <Skeleton className="h-9 w-64 max-w-full rounded-lg" />
          <Skeleton className="h-5 w-full max-w-xl rounded" />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:max-w-xl">
          <Skeleton className="h-24 rounded-2xl" />
          <Skeleton className="h-24 rounded-2xl" />
        </div>
        <Skeleton className="h-72 rounded-2xl" />
      </div>
      <SkeletonStatus label="Loading project todos" />
    </main>
  );
}
