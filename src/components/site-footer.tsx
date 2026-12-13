import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-line bg-surface-2">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-[1.4fr_1fr] sm:px-6 lg:px-8">
        <div>
          <p className="font-serif text-lg font-semibold text-ink">CivicPulse</p>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-ink-soft">
            A five-agent civic desk built in Freetown for the Zyrelyx Global AI
            Hackathon 2026. It turns one messy report into a routed, tracked
            case — with a human still in the loop.
          </p>
          <p className="mt-3 text-xs leading-relaxed text-muted">
            Prototype. Agency names are real; contact routes, response targets
            and operating hours are illustrative. Do not use this demo for an
            emergency.
          </p>
        </div>

        <nav aria-label="Footer" className="grid grid-cols-2 gap-2 text-sm">
          <Link className="link-quiet py-1" href="/">
            Report an issue
          </Link>
          <Link className="link-quiet py-1" href="/console">
            Agency console
          </Link>
          <Link className="link-quiet py-1" href="/dashboard">
            Dashboard
          </Link>
          <Link className="link-quiet py-1" href="/architecture">
            Architecture
          </Link>
          <a className="link-quiet py-1" href="/api/health">
            API health
          </a>
          <a
            className="link-quiet py-1"
            href="https://zyrelyx-global-ai-hackathon.devpost.com/"
            rel="noreferrer"
          >
            The hackathon
          </a>
        </nav>
      </div>

      <div className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-4 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>Built in Freetown, Sierra Leone · 2026</p>
          <p>No accounts. No webfonts. No images to download.</p>
        </div>
      </div>
    </footer>
  );
}
