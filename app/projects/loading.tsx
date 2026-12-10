import { Skeleton } from "@/components/ui/skeleton";

import { ProjectListSkeleton } from "./project-list-skeleton";

export default function ProjectsLoading() {
  return (
    <main className="container py-4 sm:py-10" aria-busy="true">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-4">
        <div aria-hidden="true" className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <Skeleton className="h-9 w-28 rounded" />
          <Skeleton className="h-10 w-full sm:w-40" />
        </div>
        <ProjectListSkeleton />
      </div>
    </main>
  );
}
