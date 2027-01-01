"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Bookmark, Check, ChevronDown, ChevronUp, ExternalLink } from "lucide-react";

import { useAccount, token } from "../../../components/market/account";
import { useLanguage } from "../../../components/voice/language";
import { CARD, MAIN_BUTTON } from "../../../components/voice/ScreenParts";
import data from "./opportunities.json";

type Localized = { en: string; hi: string };

type ChecklistItem = {
  id: string;
  en: string;
  hi: string;
};

type ChecklistCategory =
  | "eligibility"
  | "documents"
  | "stall"
  | "travel"
  | "inventory"
  | "packing";

type Opportunity = {
  id: string;
  type: "scheme" | "mela";
  name: Localized;
  who: Localized;
  benefit: Localized;
  documents: Localized;
  last_date: Localized;
  official_url: string;
  checked_date: string;
  checklists: Partial<Record<ChecklistCategory, ChecklistItem[]>>;
};

type PrepStatus = "not_started" | "preparing" | "applied";

type PrepRecord = {
  saved: boolean;
  prep_status: PrepStatus;
  checked_items: string[];
  notes: string;
};

type FilterTab = "all" | "scheme" | "mela" | "saved";

const ITEMS = data as Opportunity[];
const CATEGORY_ORDER: ChecklistCategory[] = [
  "eligibility",
  "documents",
  "stall",
  "travel",
  "inventory",
  "packing",
];

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const STORAGE_KEY = "kalasetu_opportunities_prep_v1";

const EMPTY_PREP: PrepRecord = {
  saved: false,
  prep_status: "not_started",
  checked_items: [],
  notes: "",
};

const LABELS = {
  en: {
    back: "← Back to orders",
    title: "Schemes & Melas",
    subtitle:
      "Save official schemes and fairs, tick off preparation steps, and apply on the official government website.",
    syncedAccount: "Saved to your account",
    savedDevice: "Saved on this device (sign in to sync across devices)",
    syncFallback: "Saved on this device (account sync unavailable right now)",
    tabAll: "All",
    tabSchemes: "Schemes",
    tabMelas: "Melas",
    tabSaved: "Saved",
    noSaved: "You haven't saved any schemes or melas yet. Tap Save on any card to keep it here.",
    scheme: "Scheme",
    mela: "Mela / Fair",
    save: "Save",
    saved: "Saved",
    who: "Who it is for",
    benefit: "Benefit",
    documents: "Documents",
    lastDate: "Last date",
    checked: "Link checked",
    openChecklist: "Preparation checklist",
    hideChecklist: "Hide checklist",
    readyCount: (done: number, total: number) => `${done} / ${total} ready`,
    statusLabel: "Preparation status",
    status: {
      not_started: "Not started",
      preparing: "Preparing",
      applied: "Applied on official site",
    },
    categories: {
      eligibility: "Eligibility",
      documents: "Documents",
      stall: "Stall setup",
      travel: "Travel & stay",
      inventory: "Inventory",
      packing: "Packing",
    },
    notesLabel: "Notes (stall no., travel time, or reference no.)",
    notesPlaceholder: "Add a short note for yourself...",
    officialNote: "Official registration always happens on the government website below.",
    openSite: "Open official site",
  },
  hi: {
    back: "← ऑर्डर पर वापस जाएँ",
    title: "योजनाएँ और मेले",
    subtitle:
      "सरकारी योजनाओं और मेलों को सहेजें, तैयारी की सूची पूरी करें, और आधिकारिक वेबसाइट पर आवेदन करें।",
    syncedAccount: "आपके खाते में सहेजा गया",
    savedDevice: "इस फ़ोन पर सहेजा गया (सभी जगह रखने के लिए लॉगिन करें)",
    syncFallback: "इस फ़ोन पर सहेजा गया (खाता सिंक अभी उपलब्ध नहीं है)",
    tabAll: "सभी",
    tabSchemes: "योजनाएँ",
    tabMelas: "मेले",
    tabSaved: "सहेजे गए",
    noSaved: "आपने अभी कोई योजना या मेला नहीं सहेजा है। किसी भी कार्ड पर सहेजें दबाएँ।",
    scheme: "योजना",
    mela: "मेला / बाज़ार",
    save: "सहेजें",
    saved: "सहेजा गया",
    who: "किसके लिए है",
    benefit: "लाभ",
    documents: "दस्तावेज़",
    lastDate: "अंतिम तिथि",
    checked: "लिंक जाँचा गया",
    openChecklist: "तैयारी की सूची",
    hideChecklist: "सूची बंद करें",
    readyCount: (done: number, total: number) => `${done} / ${total} तैयार`,
    statusLabel: "तैयारी की स्थिति",
    status: {
      not_started: "शुरू नहीं हुआ",
      preparing: "तैयारी चल रही है",
      applied: "आधिकारिक साइट पर आवेदन किया",
    },
    categories: {
      eligibility: "पात्रता",
      documents: "दस्तावेज़",
      stall: "स्टॉल की तैयारी",
      travel: "यात्रा और ठहरना",
      inventory: "माल और गिनती",
      packing: "पैकिंग",
    },
    notesLabel: "नोट्स (स्टॉल नंबर, ट्रेन का समय, या आवेदन संदर्भ)",
    notesPlaceholder: "अपने लिए छोटा नोट लिखें...",
    officialNote: "आधिकारिक पंजीकरण हमेशा नीचे दी गई सरकारी वेबसाइट पर ही करें।",
    openSite: "आधिकारिक वेबसाइट खोलें",
  },
} as const;

function readLocalPrep(): Record<string, PrepRecord> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Partial<PrepRecord>>;
    const clean: Record<string, PrepRecord> = {};
    for (const [id, rec] of Object.entries(parsed)) {
      if (!rec || typeof rec !== "object") continue;
      clean[id] = {
        saved: Boolean(rec.saved),
        prep_status:
          rec.prep_status === "preparing" || rec.prep_status === "applied"
            ? rec.prep_status
            : "not_started",
        checked_items: Array.isArray(rec.checked_items)
          ? rec.checked_items.filter((x): x is string => typeof x === "string")
          : [],
        notes: typeof rec.notes === "string" ? rec.notes.slice(0, 1000) : "",
      };
    }
    return clean;
  } catch {
    return {};
  }
}

function writeLocalPrep(map: Record<string, PrepRecord>) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors in private browsing.
  }
}

function totalChecklistCount(item: Opportunity): number {
  let count = 0;
  for (const cat of CATEGORY_ORDER) {
    count += item.checklists[cat]?.length ?? 0;
  }
  return count;
}

function keyFor(cat: ChecklistCategory, itemId: string): string {
  return `${cat}:${itemId}`;
}

export default function ArtisanOpportunitiesPage() {
  const { language } = useLanguage();
  const labels = LABELS[language];
  const account = useAccount();

  const [tab, setTab] = useState<FilterTab>("all");
  const [prepMap, setPrepMap] = useState<Record<string, PrepRecord>>({});
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [syncMode, setSyncMode] = useState<"local" | "cloud" | "fallback">("local");
  const loadedRef = useRef<string | null>(null);

  // Load saved prep from localStorage first, then overlay Supabase if signed in.
  useEffect(() => {
    const local = readLocalPrep();
    setPrepMap(local);

    const userId = account.state === "in" ? account.id : null;
    if (!userId || !SUPABASE_URL || !SUPABASE_ANON_KEY) {
      setSyncMode("local");
      loadedRef.current = null;
      return;
    }
    if (loadedRef.current === userId) return;
    loadedRef.current = userId;

    let cancelled = false;
    (async () => {
      try {
        const jwt = await token();
        if (!jwt || cancelled) return;
        const baseUrl = SUPABASE_URL.replace(/\/+$/, "");
        const res = await fetch(
          `${baseUrl}/rest/v1/artisan_opportunity_prep?select=opportunity_id,saved,prep_status,checked_items,notes`,
          {
            headers: {
              apikey: SUPABASE_ANON_KEY,
              Authorization: `Bearer ${jwt}`,
            },
          },
        );
        if (!res.ok) {
          if (!cancelled) setSyncMode("fallback");
          return;
        }
        const rows = (await res.json()) as Array<{
          opportunity_id: string;
          saved: boolean;
          prep_status: PrepStatus;
          checked_items: string[];
          notes: string;
        }>;
        if (cancelled) return;
        const merged = { ...local };
        for (const row of rows) {
          merged[row.opportunity_id] = {
            saved: Boolean(row.saved),
            prep_status:
              row.prep_status === "preparing" || row.prep_status === "applied"
                ? row.prep_status
                : "not_started",
            checked_items: Array.isArray(row.checked_items) ? row.checked_items : [],
            notes: typeof row.notes === "string" ? row.notes : "",
          };
        }
        setPrepMap(merged);
        writeLocalPrep(merged);
        setSyncMode("cloud");
      } catch {
        if (!cancelled) setSyncMode("fallback");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [account]);

  const persistRow = useCallback(
    async (opportunityId: string, record: PrepRecord) => {
      if (account.state !== "in" || !SUPABASE_URL || !SUPABASE_ANON_KEY || syncMode !== "cloud") {
        return;
      }
      try {
        const jwt = await token();
        if (!jwt) return;
        const baseUrl = SUPABASE_URL.replace(/\/+$/, "");
        const res = await fetch(
          `${baseUrl}/rest/v1/artisan_opportunity_prep?on_conflict=user_id,opportunity_id`,
          {
            method: "POST",
            headers: {
              apikey: SUPABASE_ANON_KEY,
              Authorization: `Bearer ${jwt}`,
              "Content-Type": "application/json",
              Prefer: "resolution=merge-duplicates,return=minimal",
            },
            body: JSON.stringify({
              user_id: account.id,
              opportunity_id: opportunityId,
              saved: record.saved,
              prep_status: record.prep_status,
              checked_items: record.checked_items,
              notes: record.notes.slice(0, 1000),
            }),
          },
        );
        if (!res.ok) setSyncMode("fallback");
      } catch {
        setSyncMode("fallback");
      }
    },
    [account, syncMode],
  );

  const updatePrep = useCallback(
    (opportunityId: string, updater: (prev: PrepRecord) => PrepRecord) => {
      setPrepMap((prevMap) => {
        const prev = prevMap[opportunityId] ?? EMPTY_PREP;
        const next = updater(prev);
        const updated = { ...prevMap, [opportunityId]: next };
        writeLocalPrep(updated);
        void persistRow(opportunityId, next);
        return updated;
      });
    },
    [persistRow],
  );

  const counts = useMemo(() => {
    const schemes = ITEMS.filter((i) => i.type === "scheme").length;
    const melas = ITEMS.filter((i) => i.type === "mela").length;
    const saved = ITEMS.filter((i) => prepMap[i.id]?.saved).length;
    return { all: ITEMS.length, scheme: schemes, mela: melas, saved };
  }, [prepMap]);

  const visibleItems = useMemo(() => {
    if (tab === "all") return ITEMS;
    if (tab === "saved") return ITEMS.filter((i) => prepMap[i.id]?.saved);
    return ITEMS.filter((i) => i.type === tab);
  }, [tab, prepMap]);

  const syncMessage =
    syncMode === "cloud"
      ? labels.syncedAccount
      : syncMode === "fallback"
        ? labels.syncFallback
        : labels.savedDevice;

  return (
    <div className="pb-8">
      <Link
        href="/artisan"
        className="mb-3 inline-flex min-h-12 items-center text-lg font-semibold text-[var(--color-terracotta-dark)]"
      >
        {labels.back}
      </Link>

      <h1 className="text-3xl font-bold">{labels.title}</h1>
      <p className="mt-2 text-lg leading-relaxed text-[var(--color-indigo-muted)]">
        {labels.subtitle}
      </p>

      <p className="mt-2 text-sm text-[var(--color-indigo-muted)]">{syncMessage}</p>

      {/* Filter tabs */}
      <div
        role="tablist"
        aria-label={labels.title}
        className="mt-4 flex flex-wrap gap-2"
      >
        {(
          [
            ["all", labels.tabAll, counts.all],
            ["scheme", labels.tabSchemes, counts.scheme],
            ["mela", labels.tabMelas, counts.mela],
            ["saved", labels.tabSaved, counts.saved],
          ] as const
        ).map(([id, text, count]) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(id)}
              className={`min-h-11 rounded-full border px-4 py-1.5 text-base font-semibold transition-colors ${
                active
                  ? "border-indigo-ink bg-indigo-ink text-white"
                  : "border-[var(--color-border)] bg-white text-indigo-ink hover:bg-marigold/15"
              }`}
            >
              {text} ({count})
            </button>
          );
        })}
      </div>

      {visibleItems.length === 0 ? (
        <div className={`mt-5 p-6 text-center text-base text-[var(--color-indigo-muted)] ${CARD}`}>
          {labels.noSaved}
        </div>
      ) : (
        <ul className="mt-5 grid gap-4 lg:grid-cols-2 lg:gap-6">
          {visibleItems.map((item) => {
            const prep = prepMap[item.id] ?? EMPTY_PREP;
            const totalItems = totalChecklistCount(item);
            const checkedSet = new Set(prep.checked_items);
            const doneItems = CATEGORY_ORDER.reduce((sum, cat) => {
              const list = item.checklists[cat] ?? [];
              return (
                sum + list.filter((entry) => checkedSet.has(keyFor(cat, entry.id))).length
              );
            }, 0);
            const pct = totalItems > 0 ? Math.round((doneItems / totalItems) * 100) : 0;
            const isOpen = Boolean(expanded[item.id]);

            return (
              <li
                key={item.id}
                className={`flex flex-col p-5 ${CARD}`}
              >
                {/* Top row: badge + save button */}
                <div className="flex items-start justify-between gap-3">
                  <span
                    className={`inline-block rounded-full px-3 py-1 text-base font-semibold ${
                      item.type === "scheme"
                        ? "bg-marigold/30 text-indigo-ink"
                        : "bg-terracotta/15 text-[var(--color-terracotta-dark)]"
                    }`}
                  >
                    {item.type === "scheme" ? labels.scheme : labels.mela}
                  </span>

                  <button
                    type="button"
                    aria-pressed={prep.saved}
                    onClick={() =>
                      updatePrep(item.id, (prev) => ({ ...prev, saved: !prev.saved }))
                    }
                    className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3 py-1 text-sm font-semibold transition-colors ${
                      prep.saved
                        ? "border-[var(--color-terracotta-dark)] bg-[var(--color-terracotta-dark)] text-white"
                        : "border-[var(--color-border)] bg-white text-indigo-ink hover:bg-marigold/15"
                    }`}
                  >
                    <Bookmark
                      className="h-4 w-4"
                      fill={prep.saved ? "currentColor" : "none"}
                    />
                    {prep.saved ? labels.saved : labels.save}
                  </button>
                </div>

                <h2 className="mt-2.5 text-xl font-bold">{item.name[language]}</h2>

                <dl className="mt-3 space-y-2 text-base leading-relaxed">
                  <div>
                    <dt className="font-semibold text-[var(--color-indigo-muted)]">{labels.who}</dt>
                    <dd>{item.who[language]}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-[var(--color-indigo-muted)]">{labels.benefit}</dt>
                    <dd>{item.benefit[language]}</dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-[var(--color-indigo-muted)]">{labels.documents}</dt>
                    <dd>{item.documents[language]}</dd>
                  </div>
                  <div className="flex flex-wrap gap-x-6 gap-y-1 pt-1 text-sm text-[var(--color-indigo-muted)]">
                    <div>
                      <span className="font-semibold">{labels.lastDate}: </span>
                      <span>{item.last_date[language]}</span>
                    </div>
                    <div>
                      <span className="font-semibold">{labels.checked}: </span>
                      <span>{item.checked_date}</span>
                    </div>
                  </div>
                </dl>

                {/* Progress bar */}
                <div className="mt-4">
                  <div className="mb-1 flex items-center justify-between text-sm font-semibold">
                    <span>{labels.readyCount(doneItems, totalItems)}</span>
                    <span className="text-[var(--color-indigo-muted)]">
                      {labels.status[prep.prep_status]}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--color-border)]/50">
                    <div
                      className="h-full rounded-full bg-peacock transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {/* Expandable preparation checklist */}
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() =>
                    setExpanded((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                  }
                  className="mt-4 flex min-h-11 w-full items-center justify-between rounded-xl border border-[var(--color-border)] bg-ivory/60 px-3.5 py-2 text-base font-semibold text-indigo-ink"
                >
                  <span>{isOpen ? labels.hideChecklist : labels.openChecklist}</span>
                  {isOpen ? (
                    <ChevronUp className="h-5 w-5" />
                  ) : (
                    <ChevronDown className="h-5 w-5" />
                  )}
                </button>

                {isOpen && (
                  <div className="mt-3 space-y-4 rounded-xl border border-[var(--color-border)] bg-white p-4">
                    {/* Prep status selector */}
                    <div>
                      <label
                        htmlFor={`status-${item.id}`}
                        className="block text-sm font-semibold text-[var(--color-indigo-muted)]"
                      >
                        {labels.statusLabel}
                      </label>
                      <select
                        id={`status-${item.id}`}
                        value={prep.prep_status}
                        onChange={(e) =>
                          updatePrep(item.id, (prev) => ({
                            ...prev,
                            prep_status: e.target.value as PrepStatus,
                          }))
                        }
                        className="mt-1 min-h-11 w-full rounded-xl border border-[var(--color-border)] bg-white px-3 text-base text-indigo-ink"
                      >
                        <option value="not_started">{labels.status.not_started}</option>
                        <option value="preparing">{labels.status.preparing}</option>
                        <option value="applied">{labels.status.applied}</option>
                      </select>
                    </div>

                    {/* Grouped checklist sections */}
                    {CATEGORY_ORDER.map((cat) => {
                      const entries = item.checklists[cat];
                      if (!entries || entries.length === 0) return null;
                      return (
                        <div key={cat}>
                          <h3 className="text-sm font-bold uppercase tracking-wide text-[var(--color-terracotta-dark)]">
                            {labels.categories[cat]}
                          </h3>
                          <ul className="mt-1.5 space-y-2">
                            {entries.map((entry) => {
                              const k = keyFor(cat, entry.id);
                              const isChecked = checkedSet.has(k);
                              return (
                                <li key={k}>
                                  <button
                                    type="button"
                                    role="checkbox"
                                    aria-checked={isChecked}
                                    onClick={() =>
                                      updatePrep(item.id, (prev) => {
                                        const next = new Set(prev.checked_items);
                                        if (next.has(k)) next.delete(k);
                                        else next.add(k);
                                        return { ...prev, checked_items: Array.from(next) };
                                      })
                                    }
                                    className="flex w-full items-start gap-2.5 text-left text-base leading-snug"
                                  >
                                    <span
                                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
                                        isChecked
                                          ? "border-peacock bg-peacock text-white"
                                          : "border-[var(--color-border)] bg-white"
                                      }`}
                                    >
                                      {isChecked && <Check className="h-3.5 w-3.5" />}
                                    </span>
                                    <span
                                      className={
                                        isChecked
                                          ? "text-[var(--color-indigo-muted)] line-through"
                                          : "text-indigo-ink"
                                      }
                                    >
                                      {entry[language]}
                                    </span>
                                  </button>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      );
                    })}

                    {/* Notes */}
                    <div>
                      <label
                        htmlFor={`notes-${item.id}`}
                        className="block text-sm font-semibold text-[var(--color-indigo-muted)]"
                      >
                        {labels.notesLabel}
                      </label>
                      <textarea
                        id={`notes-${item.id}`}
                        rows={2}
                        maxLength={1000}
                        value={prep.notes}
                        placeholder={labels.notesPlaceholder}
                        onChange={(e) =>
                          updatePrep(item.id, (prev) => ({
                            ...prev,
                            notes: e.target.value.slice(0, 1000),
                          }))
                        }
                        className="mt-1 w-full rounded-xl border border-[var(--color-border)] bg-white px-3 py-2 text-base text-indigo-ink"
                      />
                    </div>
                  </div>
                )}

                <p className="mt-4 text-xs text-[var(--color-indigo-muted)]">
                  {labels.officialNote}
                </p>

                <a
                  href={item.official_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`mt-2 inline-flex items-center justify-center gap-2 text-center ${MAIN_BUTTON}`}
                >
                  <span>{labels.openSite}</span>
                  <ExternalLink className="h-4 w-4" />
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
