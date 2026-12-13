import type { Metadata, Viewport } from "next";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

const TITLE = "CivicPulse — a multi-agent civic desk";
const DESCRIPTION =
  "CivicPulse turns a messy civic report into a routed, tracked case. Five agents intake, deduplicate, verify, route and follow up. Built for Freetown.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: TITLE,
    template: "%s · CivicPulse",
  },
  description: DESCRIPTION,
  applicationName: "CivicPulse",
  formatDetection: { telephone: false },
  openGraph: {
    type: "website",
    siteName: "CivicPulse",
    url: "/",
    title: TITLE,
    description: DESCRIPTION,
  },
  twitter: {
    card: "summary",
    title: TITLE,
    description: DESCRIPTION,
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#f3efe6",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        <a href="#main" className="skip-link">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
