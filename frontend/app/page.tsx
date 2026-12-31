import { HomeSections } from "@/components/home/HomeSections";
import { MelaScene } from "@/components/home/MelaScene";
import { HeritageFooter } from "@/components/ui";

export default function HomePage() {
  return (
    <div className="flex min-h-[100dvh] flex-col bg-parchment text-indigo-ink">
      <main>
        <MelaScene />
        <HomeSections />
      </main>
      <HeritageFooter />
    </div>
  );
}
