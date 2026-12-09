import { Skeleton, SkeletonStatus } from "@/components/ui/skeleton";

export default function AgentApiDocsLoading() {
  return (
    <main className="container py-16" aria-busy="true">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
        <Skeleton className="h-6 w-32 rounded-full" />
        <div className="space-y-2">
          <Skeleton className="h-9 w-96 max-w-full" />
          <Skeleton className="h-4 w-full max-w-3xl" />
        </div>
        <Skeleton className="h-96 w-full rounded-2xl" />
      </div>
      <SkeletonStatus label="Loading agent API docs" />
    </main>
  );
}
