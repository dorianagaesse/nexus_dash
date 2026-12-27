import { Card, CardContent } from "@/components/ui/card";
import { Skeleton, SkeletonStatus } from "@/components/ui/skeleton";

export function AuthPageSkeleton({ label }: { label: string }) {
  return (
    <main className="container py-16" aria-busy="true">
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
        <Skeleton className="h-6 w-36 rounded-full" />
        <div className="space-y-2">
          <Skeleton className="h-9 w-64 max-w-full" />
          <Skeleton className="h-4 w-full max-w-md" />
        </div>
        <Card>
          <CardContent className="space-y-4 pt-6">
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-11 w-full" />
            <Skeleton className="h-10 w-40" />
          </CardContent>
        </Card>
      </div>
      <SkeletonStatus label={label} />
    </main>
  );
}
