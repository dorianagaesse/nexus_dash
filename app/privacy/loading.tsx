import { Skeleton, SkeletonStatus } from "@/components/ui/skeleton";

export default function PrivacyPolicyLoading() {
  return (
    <main className="min-h-dvh bg-background text-foreground" aria-busy="true">
      <div className="border-b border-border/70 bg-card/65">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 py-5 sm:px-8 lg:px-10">
          <div className="flex items-center gap-3">
            <Skeleton className="size-10 rounded-xl" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-3 w-24" />
            </div>
          </div>
          <Skeleton className="hidden h-11 w-40 sm:block" />
        </div>
      </div>

      <div className="mx-auto w-full max-w-6xl px-5 py-12 sm:px-8 sm:py-16 lg:px-10 lg:py-20">
        <div className="max-w-3xl space-y-5">
          <Skeleton className="h-8 w-64 max-w-full rounded-full" />
          <Skeleton className="h-12 w-80 max-w-full" />
          <Skeleton className="h-5 w-full max-w-2xl" />
          <Skeleton className="h-5 w-2/3 max-w-2xl" />
        </div>
        <div className="mt-12 max-w-3xl space-y-10">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="space-y-3">
              <Skeleton className="h-7 w-64 max-w-full" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-4/5" />
            </div>
          ))}
        </div>
      </div>
      <SkeletonStatus label="Loading privacy policy" />
    </main>
  );
}
