"use client";

import { ArrowRight, CircleHelp, ClipboardList, Hammer, Sparkles } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";

import { LanguageButton, useText, type KeyOf } from "@/components/voice/language";
import { cn } from "@/lib/utils";
import { CourtyardWall, FarPalace, FloorRunner, FrameCorner, Garland, Lantern, LightString, StallArt, type Craft } from "./MelaArt";
import css from "./mela.module.css";

const MENU = [
  { href: "/create", text: "menuCreate", icon: Sparkles },
  { href: "/artisan", text: "menuKarigar", icon: Hammer },
  { href: "/orders", text: "menuOrders", icon: ClipboardList },
  { href: "#how-it-works", text: "menuHow", icon: CircleHelp },
] as const;

const STALLS: { craft: Craft; place: KeyOf<"home"> }[] = [
  { craft: "carpets", place: "carpetsPlace" }, // the only open stall
  { craft: "brass", place: "brassPlace" },
  { craft: "chikankari", place: "chikankariPlace" },
  { craft: "silk", place: "silkPlace" },
  { craft: "pottery", place: "potteryPlace" },
  { craft: "wood", place: "woodPlace" },
];

/** Moves the layers a little with the mouse, near ones more. Also rests the scene when it is off screen. */
function useDepth() {
  const scene = useRef<HTMLElement>(null);

  useEffect(() => {
    const element = scene.current;
    if (!element) return;

    const watcher = new IntersectionObserver(([entry]) => element.classList.toggle(css.resting, !entry.isIntersecting));
    watcher.observe(element);

    const wanted = window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
    const layers = [...element.querySelectorAll<HTMLElement>("[data-depth]")];
    const goal = { x: 0, y: 0 };
    const now = { x: 0, y: 0 };
    let frame = 0;

    const step = () => {
      now.x += (goal.x - now.x) * 0.08;
      now.y += (goal.y - now.y) * 0.08;
      for (const layer of layers) {
        const depth = Number(layer.dataset.depth);
        layer.style.transform = `translate3d(${(-now.x * depth).toFixed(2)}px, ${(-now.y * depth * 0.4).toFixed(2)}px, 0)`;
      }
      const moving = Math.abs(goal.x - now.x) + Math.abs(goal.y - now.y) > 0.002;
      frame = moving ? requestAnimationFrame(step) : 0; // stop when nothing changes
    };
    const start = () => { frame ||= requestAnimationFrame(step); };
    const onMove = (event: PointerEvent) => {
      if (!wanted.matches) return;
      goal.x = (event.clientX / window.innerWidth) * 2 - 1;
      goal.y = (event.clientY / window.innerHeight) * 2 - 1;
      start();
    };
    const onLeave = () => { goal.x = 0; goal.y = 0; start(); };

    element.addEventListener("pointermove", onMove);
    element.addEventListener("pointerleave", onLeave);
    return () => {
      watcher.disconnect();
      cancelAnimationFrame(frame);
      element.removeEventListener("pointermove", onMove);
      element.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return scene;
}

function Lights({ className }: { className: string }) {
  return (
    <div className={cn(css.lights, className)}>
      <LightString part="wire" />
      <LightString part="odd" className={css.glowA} />
      <LightString part="even" className={css.glowB} />
    </div>
  );
}

/** Big letters with light bulbs along their edges. */
function Sign() {
  const { t } = useText("home");
  const letters = { x: 300, y: 112, textAnchor: "middle", textLength: 560, lengthAdjust: "spacingAndGlyphs", fontSize: 122, fontWeight: 700 } as const;
  const name = t("appName");
  return (
    <h1 className={css.sign}>
      <span className="sr-only">{name}, </span>
      <svg aria-hidden="true" className={cn(css.signArt, "font-body")} viewBox="0 0 600 140">
        <defs>
          <radialGradient id="sign-light">
            <stop offset="0" stopColor="#F6C33D" stopOpacity="0.55" />
            <stop offset="0.6" stopColor="#D95B32" stopOpacity="0.22" />
            <stop offset="1" stopColor="#D95B32" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse cx="300" cy="72" rx="330" ry="110" fill="url(#sign-light)" />
        <text {...letters} y="118" fill="#6d2412" stroke="#6d2412" strokeWidth="12" strokeLinejoin="round">{name}</text>
        <text {...letters} fill="#D95B32" stroke="#F6C33D" strokeWidth="9" strokeLinejoin="round" paintOrder="stroke">{name}</text>
        <text {...letters} fill="none" stroke="#fff3c4" strokeWidth="4.6" strokeLinecap="round" strokeDasharray="0 11">{name}</text>
      </svg>
      <span lang="hi" className={cn(css.signHindi, "font-body-hindi")}>{t("hindi")}</span>
    </h1>
  );
}

export function MelaScene() {
  const { t, language } = useText("home");
  const scene = useDepth();

  return (
    <section ref={scene} lang={language} aria-label={t("sceneLabel")} className={cn(css.scene, "font-body")}>
      <div className={css.layer} data-depth="3">
        <div className={css.stars} />
        <div className={css.moon} />
      </div>
      <div className={css.layer} data-depth="6"><FarPalace className={css.far} /></div>
      <div className={css.layer} data-depth="10">
        <CourtyardWall className={css.wall} />
        <div className={css.floor}><FloorRunner className={css.runner} /></div>
      </div>
      <div className={css.layer} data-depth="16">
        <Lights className={css.lightsHigh} />
        <Lights className={css.lightsLow} />
      </div>
      <div className={css.layer} data-depth="24">
        {[css.lantern1, css.lantern2].map((place) => (
          <div key={place} className={cn(css.lantern, place)}><span className={css.flame} /><Lantern /></div>
        ))}
        {["", css.right].map((side) => (
          <div key={side} className={cn("absolute inset-0", side)}>
            <div className={css.pillar} />
            <FrameCorner className={css.corner} />
            <Garland className={css.garland} />
          </div>
        ))}
      </div>

      <div className={css.top}><LanguageButton /></div>

      <div className={css.stage}>
        <Sign />
        <div className={css.words}>
          <p className={cn(css.line, "font-display")}>{t("mainLine")}</p>
          <p className={css.first}>{t("firstCraft")}</p>
        </div>

        <ul aria-label={t("stallsLabel")} className={css.stalls}>
          {STALLS.map(({ craft, place }) => {
            const open = craft === "carpets";
            const stall = (
              <>
                {open && <span className={css.openGlow} />}
                <StallArt craft={craft} className={css.stallArt} />
                <span className={css.plate}>
                  {t(craft)}
                  <span className={css.place}>{t(place)}</span>
                  <span className={css.tag}>{t(open ? "open" : "comingSoon")}</span>
                </span>
              </>
            );
            return (
              <li key={craft} className={cn(css.stall, open ? css.stallOpen : css.soon, craft === "brass" && css.phoneFirst)}>
                {open ? <Link href="/create">{stall}</Link> : stall}
              </li>
            );
          })}
        </ul>

        <nav aria-label={t("menuLabel")} className={css.board}>
          <ul>
            {MENU.map(({ href, text, icon: Icon }, i) => (
              <li key={href}>
                <Link href={href} className={i === 0 ? css.main : undefined}>
                  <Icon aria-hidden="true" className="size-5" />
                  {t(text)}
                  <ArrowRight aria-hidden="true" className="size-5" />
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </section>
  );
}
