import Link from "next/link";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
        <p className="eyebrow">404 · Not on this desk</p>
        <h1 className="mt-2 text-3xl leading-tight text-ink sm:text-4xl">
          That case is not here.
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">
          The public ID may be wrong, or this demo instance may have restarted
          and cleared its in-memory store. A Turso-backed deployment keeps cases
          across restarts.
        </p>

        <div className="mt-6 flex flex-wrap gap-2">
          <Link href="/#report" className="btn btn-primary">
            Send a new report
          </Link>
          <Link href="/dashboard" className="btn btn-secondary">
            See recent cases
          </Link>
          <Link href="/architecture" className="btn btn-ghost">
            How the desk works
          </Link>
        </div>

        <div className="card mt-8 p-5">
          <p className="eyebrow">Storage</p>
          <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
            The live demo prefers a free Turso database. If no Turso URL is set,
            it seeds an in-process store so every page still works — but a cold
            start resets it. The health endpoint reports which mode is active.
          </p>
          <a href="/api/health" className="link-quiet mt-2 inline-block text-[13px] font-semibold">
            Check the storage mode →
          </a>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
