import Link from "next/link";
import { Layers3 } from "lucide-react";
export const metadata = {
  title: "Connected apps | NexusDash",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-dvh bg-muted/40 px-4 py-10 text-foreground">
      <div className="mx-auto max-w-xl">
        <div className="mb-6 flex items-center justify-between">
          <Link href="/projects" className="flex items-center gap-2 font-semibold">
            <span className="rounded-lg bg-blue-600 p-2 text-white">
              <Layers3 size={18} />
            </span>
            NexusDash
          </Link>
          <Link className="text-sm underline underline-offset-4" href="/connect">
            Manage connections
          </Link>
        </div>
        <section className="space-y-5 rounded-2xl border bg-card p-6 shadow-sm">{children}</section>
      </div>
    </main>
  );
}
