import type { Metadata } from "next";
import localFont from "next/font/local";
import { LenisProvider } from "@/providers/lenis-provider";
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

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${chillax.variable} ${satoshi.variable} ${geistMono.variable} h-full antialiased [scrollbar-width:none] [&::-webkit-scrollbar]:hidden has-[[data-intro]]:overflow-hidden`}
    >
      <body className="flex min-h-full flex-col font-primary">
        <LenisProvider>{children}</LenisProvider>
      </body>
    </html>
  );
}
