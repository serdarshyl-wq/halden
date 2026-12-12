import { statSync } from "node:fs";
import { join } from "node:path";
import { BraceletSection } from "@/components/bracelet-section";
import { FinishesSection } from "@/components/finishes-section";
import { Hero } from "@/components/hero";
import { Intro } from "@/components/intro";
import { MovementSection } from "@/components/movement-section";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { SpecsSection } from "@/components/specs-section";
import { TimeSection } from "@/components/time-section";
import { ASSETS, sceneUrls } from "@/config/hero";
import bgBack from "../../public/images/halden_bg_back.webp";
import bgFore from "../../public/images/halden_bg_fore.webp";

// Byte sizes for the intro's progress, read at build time (a URL's version
// query is not part of its file), for both sets; the intro takes its own.
const bytes = (url: string) =>
  statSync(join(process.cwd(), "public", url.split("?")[0])).size;
const list = (set: typeof ASSETS.desktop) =>
  sceneUrls(set).map((url) => ({ url, bytes: bytes(url) }));

const files = { desktop: list(ASSETS.desktop), touch: list(ASSETS.touch) };
const images = [
  { url: bgBack.src, bytes: bytes("images/halden_bg_back.webp") },
  { url: bgFore.src, bytes: bytes("images/halden_bg_fore.webp") },
];

export default function Home() {
  return (
    <>
      <Intro files={files} images={images} />
      <SiteHeader />
      <main className="flex-1">
        <Hero />
        <TimeSection />
        <MovementSection />
        <BraceletSection />
        <FinishesSection />
        <SpecsSection />
      </main>
      <SiteFooter />
    </>
  );
}
