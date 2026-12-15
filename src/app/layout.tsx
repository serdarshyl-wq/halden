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

const TITLE = "HALDEN-ONE";
const DESCRIPTION = "Halden One. Time without the rush. An edition of 300.";

// Shared links show the hero (app/opengraph-image.jpg, its alt beside it).
export const metadata: Metadata = {
  metadataBase: new URL("https://halden.temnyy.dev"),
  title: TITLE,
  description: DESCRIPTION,
  openGraph: {
    type: "website",
    url: "/",
    siteName: "Halden",
    title: TITLE,
    description: DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
  },
};

// The hero photo's box, for the hero, the intro's line and the header's H:
// it fills the width from the top, unless a device's styles size and place
// it otherwise. Its horizon lies this share of its height down.
const PAGE = {
  "--photo-ratio": bgBack.height / bgBack.width,
  "--horizon-share": HORIZON_ROW / bgBack.height,
} as CSSProperties;
const PHOTO =
  "[--photo-w:100vw] [--photo-top:0px] [--photo-fade:0px] [--photo-h:calc(var(--photo-w)*var(--photo-ratio))] [--horizon:calc(var(--photo-top)+var(--photo-h)*var(--horizon-share))]";

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${chillax.variable} ${satoshi.variable} ${geistMono.variable} h-full antialiased [scrollbar-width:none] [&::-webkit-scrollbar]:hidden has-[[data-intro],#site-menu[data-open]]:overflow-hidden`}
    >
      <body
        style={PAGE}
        className={`flex min-h-full flex-col font-primary ${PHOTO}`}
      >
        <LenisProvider>{children}</LenisProvider>
      </body>
    </html>
  );
}
