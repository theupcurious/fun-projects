import type { Metadata } from "next";
import { IBM_Plex_Mono, Instrument_Sans, Instrument_Serif, Space_Grotesk } from "next/font/google";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
});

// Landing-page faces. They only define CSS variables here; the welcome screen
// opts into them, so the editor keeps Space Grotesk.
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
      className={`${spaceGrotesk.variable} ${landingSerif.variable} ${landingSans.variable} ${landingMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body
        className="min-h-full bg-[#0d0d0d] font-[family-name:var(--font-space-grotesk)]"
        style={{ colorScheme: "dark" }}
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
