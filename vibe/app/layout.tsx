import type { Metadata } from "next";
import { IBM_Plex_Mono, Instrument_Sans, Instrument_Serif } from "next/font/google";
import "./globals.css";

// The app's own faces: serif for display, sans for UI text, mono for notes.
const landingSerif = Instrument_Serif({ variable: "--font-landing-serif", subsets: ["latin"], weight: "400", style: ["normal", "italic"] });
const landingSans = Instrument_Sans({ variable: "--font-landing-sans", subsets: ["latin"], weight: ["400", "500", "600"] });
const landingMono = IBM_Plex_Mono({ variable: "--font-landing-mono", subsets: ["latin"], weight: ["400", "500"] });

export const metadata: Metadata = {
  title: "Vibe — Design Language Generator",
  description:
    "Stop building with AI defaults. Define your palette, typography, and component style — then export a prompt that makes your tools follow your vision.",
  openGraph: {
    title: "Vibe — Design Language Generator",
    description: "Stop building with AI defaults. Define your design language and export a prompt for Cursor, Claude, or ChatGPT.",
    siteName: "Vibe by Upcurious",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${landingSerif.variable} ${landingSans.variable} ${landingMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body
        className="min-h-full bg-[#f1ece2] font-[family-name:var(--font-landing-sans)]"
        style={{ colorScheme: "light" }}
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
