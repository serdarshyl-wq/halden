import type { Metadata } from "next";
import localFont from "next/font/local";
import type { CSSProperties } from "react";
import { HORIZON_ROW } from "@/config/hero";
import { LenisProvider } from "@/providers/lenis-provider";
import bgBack from "../../public/images/halden_bg_back.webp";
import "./globals.css";

// Variable woff2: one file per family covers every weight.
const chillax = localFont({
  src: "../fonts/Chillax-Variable.woff2",
  variable: "--font-chillax",
  weight: "200 700",
  display: "swap",
});

const satoshi = localFont({
  src: "../fonts/Satoshi-Variable.woff2",
  variable: "--font-satoshi",
  weight: "300 900",
  display: "swap",
});

// Latin subset from Next's bundled Geist Mono (OFL), for the intro counter and labels.
const geistMono = localFont({
  src: "../fonts/GeistMono-Variable.woff2",
  variable: "--font-geist-mono",
  weight: "400 600",
  display: "swap",
});

export const metadata: Metadata = {
  title: "HALDEN-ONE",
  description: "Halden One. Time without the rush. An edition of 300.",
};

// The hero photo's horizon, for the intro's line and the header's H: the
// photo fills the width from the top, so it lies this share of the width
// down. A device's styles may place it otherwise.
const PAGE = {
  "--horizon-share": HORIZON_ROW / bgBack.width,
} as CSSProperties;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${chillax.variable} ${satoshi.variable} ${geistMono.variable} h-full antialiased [scrollbar-width:none] [&::-webkit-scrollbar]:hidden has-[[data-intro]]:overflow-hidden`}
    >
      <body
        style={PAGE}
        className="flex min-h-full flex-col font-primary [--horizon:calc(100vw*var(--horizon-share))]"
      >
        <LenisProvider>{children}</LenisProvider>
      </body>
    </html>
  );
}
