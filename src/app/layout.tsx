import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Inter } from "next/font/google";

import { ThemeProvider } from "@/components/theme-provider";
import { cn } from "@/lib/utils";
import "@/styles/globals.css";

// Fonts (design.md 4.1). next/font self-hosts them at build time: no runtime CDN.
const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-inter",
  display: "swap",
});

const barlowCondensed = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  style: ["normal", "italic"],
  variable: "--font-barlow-condensed",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Legacy",
  description: "Blue Bird High School alumni football: fixtures, results, teams and player cards.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#070e22" },
    { media: "(prefers-color-scheme: light)", color: "#eef6fc" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={cn(inter.variable, barlowCondensed.variable)}
    >
      <body className="min-h-dvh antialiased">
        <ThemeProvider>{children}</ThemeProvider>
        {/* Vercel Analytics and Speed Insights (step 5.7): cookieless page views and real-user
            performance, collected only on Vercel once enabled in the dashboard (privacy page) */}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
