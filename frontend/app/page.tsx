import { HomeSections } from "@/components/home/HomeSections";
import { MelaScene } from "@/components/home/MelaScene";
import { HeritageFooter, HeritageHeader } from "@/components/ui";

export default function HomePage() {
  return (
    <div className="flex min-h-[100dvh] flex-col bg-parchment text-indigo-ink">
      <main>
        <MelaScene />
        {/* On a laptop the links of the website start below the scene and stay in view. */}
        <div className="sticky top-0 z-30 hidden lg:block"><HeritageHeader /></div>
        <HomeSections />
      </main>
      <HeritageFooter />
    </div>
  );
}
