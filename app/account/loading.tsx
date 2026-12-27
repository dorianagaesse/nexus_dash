import { Skeleton, SkeletonStatus } from "@/components/ui/skeleton";

export default function AccountLoading() {
  return (
    <section
      aria-labelledby="user-hub-loading-heading"
      aria-busy="true"
      className="space-y-5"
    >
      <div className="space-y-2">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      <Skeleton className="h-48 rounded-xl border border-border/70 bg-muted/40" />
      <h1 id="user-hub-loading-heading" className="sr-only">
        Loading user hub
      </h1>
      <SkeletonStatus label="Loading your account information." />
    </section>
  );
}
