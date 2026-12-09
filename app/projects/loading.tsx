import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton, SkeletonStatus } from "@/components/ui/skeleton";

export default function ProjectsLoading() {
  return (
    <main className="container py-16" aria-busy="true">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
        <div className="space-y-2">
          <Skeleton className="h-9 w-72 rounded" />
          <Skeleton className="h-4 w-80 rounded" />
        </div>

        <Skeleton className="h-10 w-40" />

        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <Card key={index}>
              <CardHeader className="space-y-3">
                <div className="flex gap-2">
                  <Skeleton className="h-5 w-20 rounded-full" />
                  <Skeleton className="h-5 w-24 rounded-full" />
                </div>
                <Skeleton className="h-6 w-2/3 rounded" />
                <Skeleton className="h-4 w-1/2 rounded" />
              </CardHeader>
              <CardContent className="space-y-4">
                <Skeleton className="h-9 w-36" />
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-9 w-28" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
      <SkeletonStatus label="Loading projects" />
    </main>
  );
}
