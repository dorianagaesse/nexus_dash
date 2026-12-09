import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton, SkeletonStatus } from "@/components/ui/skeleton";

export default function HomeLoading() {
  return (
    <main
      className="relative isolate grid min-h-dvh overflow-hidden bg-background lg:grid-cols-[minmax(0,1fr)_minmax(520px,0.86fr)]"
      aria-busy="true"
    >
      <section className="hidden min-h-dvh px-10 py-10 lg:flex lg:flex-col xl:px-16 xl:py-12">
        <div className="flex items-center gap-3">
          <Skeleton className="size-10 rounded-xl" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-3 w-40" />
          </div>
        </div>
        <div className="my-auto max-w-2xl space-y-5 py-8">
          <Skeleton className="h-7 w-64 max-w-full rounded-full" />
          <Skeleton className="h-12 w-full max-w-xl" />
          <Skeleton className="h-12 w-4/5 max-w-xl" />
          <Skeleton className="h-20 w-full max-w-xl rounded-2xl" />
          <Skeleton className="h-40 w-full max-w-xl rounded-2xl" />
        </div>
      </section>

      <section className="flex min-h-dvh items-start justify-center px-4 pb-8 pt-20 sm:items-center sm:px-8 sm:py-20 lg:px-12">
        <div className="w-full max-w-[440px]">
          <Card>
            <CardHeader className="space-y-6 p-5 pb-4 sm:p-7 sm:pb-5">
              <Skeleton className="h-11 w-full rounded-xl" />
              <div className="space-y-2">
                <Skeleton className="h-7 w-48 max-w-full" />
                <Skeleton className="h-4 w-full" />
              </div>
            </CardHeader>
            <CardContent className="grid gap-4 p-5 pt-0 sm:p-7 sm:pt-0">
              <Skeleton className="h-12 w-full rounded-lg" />
              <Skeleton className="h-12 w-full rounded-lg" />
              <Skeleton className="h-12 w-full rounded-lg" />
            </CardContent>
          </Card>
        </div>
      </section>
      <SkeletonStatus label="Loading sign in" />
    </main>
  );
}
