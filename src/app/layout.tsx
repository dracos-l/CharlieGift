import type { Metadata } from "next";
import "@fontsource-variable/inter";
import type { CSSProperties } from "react";
import { siteConfig } from "@/site.config";
import "./globals.css";

const siteUrl = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: siteConfig.siteTitle, template: `%s · ${siteConfig.siteTitle}` },
  description: "Rankings, records, rivalries and awards for our fantasy leagues.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className="h-full antialiased"
      style={{ "--accent": siteConfig.accent } as CSSProperties}
    >
      <body className="min-h-full bg-page font-sans text-base leading-normal text-ink">{children}</body>
    </html>
  );
}
