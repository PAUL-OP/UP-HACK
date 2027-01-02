"use client";

import { ChevronRight, Pencil, Plus, Trash2, Undo2, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { useAccount } from "../market/account";
import { get, newKey } from "../market/api";
import { useDate, useLoad } from "../market/parts";
import { useColourName } from "../voice/language";
import { BackLink, CARD, Loading, MAIN_BUTTON, OrderName, OTHER_BUTTON, Problem } from "../voice/ScreenParts";
import { Choices } from "../voice/ShopParts";
import hi from "../../messages/hi.json";
import { Box, COLOURS, hasPhone, isNotReady, KgInput, StepBadge, Swatch, Tag, TextInput, today, useChange, useWool, Wrong,
  type Group, type Line, type Material, type MyWool as Wool, type Send, type WoolKey } from "./kit";
import { englishColour, MAX_GRAMS, readAmount, showKg, toField } from "./numbers";
import { SampleWool } from "./SampleWool";

/** The wool page of a signed-in karigar. Before the database has the new tables: the sample page. */
export function MyWool() {
  const { t } = useWool();
  const { data, code, again, show } = useLoad(() => get<Wool>("/my/wool"), "my-wool");
  const { busy, code: wrong, send } = useChange<Wool>(show, again);
  const [form, setForm] = useState<Line | "new" | null>(null);

  if (isNotReady(code)) return <SampleWool />;
  return (
    <>
      <BackLink href="/artisan" />
      <h1 className="text-3xl font-bold">{t("title")}</h1>
      <p className="mt-1 mb-4 text-lg">{t("intro")}</p>
      {code ? <Problem message="errorNetwork" onRetry={again} /> : !data ? <Loading /> : (
        <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-8">
          <div className="flex min-w-0 flex-col gap-5">
            <Totals wool={data} />
            {data.orders_without_chart > 0 && <p className="rounded-xl bg-sand-wash p-3 text-lg">{t("noChart", { count: data.orders_without_chart })}</p>}
            {form === null && <button type="button" onClick={() => setForm("new")} className={MAIN_BUTTON}><Plus aria-hidden="true" className="size-6" />{t("add")}</button>}
            {form !== null && <EntryForm key={form === "new" ? "new" : form.ref} line={form === "new" ? null : form} busy={busy} wrong={wrong} send={send} onDone={() => setForm(null)} />}
            <Groups wool={data} />
          </div>
          <div className="flex min-w-0 flex-col gap-5">
            {form === null && <Wrong code={wrong} />}
            <Lines title="lines" lines={data.lines.filter((line) => !line.bought)} busy={busy} send={send} onEdit={setForm} />
            <Lines title="alreadyBought" lines={data.lines.filter((line) => line.bought)} busy={busy} send={send} onEdit={setForm} />
          </div>
        </div>
      )}
    </>
  );
}

function Totals({ wool }: { wool: Wool }) {
  const { t } = useWool();
  const colour = useColourName();
  if (wool.totals.length === 0) {
    return (
      <div className={`p-6 text-center ${CARD}`}>
        <p className="text-xl font-semibold">{t("nothing")}</p>
        <p className="mt-2 text-lg">{t("nothingHint")}</p>
      </div>
    );
  }
  return (
    <Box title={t("toBuy")}>
      {(["wool", "cotton"] as const).filter((material) => wool.material_grams[material] > 0).map((material) => (
        <div key={material}>
          <p className="flex items-baseline justify-between gap-3 rounded-xl bg-peacock-soft px-3 py-2 text-xl font-bold">
            <span>{t(material)}</span><span data-total={material} className="whitespace-nowrap">{t("kg", { kg: showKg(wool.material_grams[material]) })}</span>
          </p>
          <ul className="divide-y divide-sand-border">
            {wool.totals.filter((row) => row.material === material).map((row) => (
              <li key={row.colour} className="flex items-center gap-2 py-2.5 text-lg">
                <Swatch hex={row.hexes[0]} colour={row.colour} />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold break-words">{colour(row.colour)}</span>
                  <span className="flex flex-wrap gap-1">{row.estimate_grams > 0 && <Tag kind="order" />}{row.entered_grams > 0 && <Tag kind="entry" />}</span>
                </span>
                <span className="font-semibold whitespace-nowrap">{t("kg", { kg: showKg(row.grams) })}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </Box>
  );
}

const SMALL = "flex min-h-12 items-center justify-center gap-2 rounded-xl border-[1.5px] border-indigo/80 bg-ivory px-3 text-lg font-semibold hover:bg-sand-wash disabled:opacity-60";

function Lines({ title, lines, busy, send, onEdit }: { title: WoolKey; lines: Line[]; busy: boolean; send: Send; onEdit: (line: Line) => void }) {
  const { t } = useWool();
  const colour = useColourName();
  const [removing, setRemoving] = useState<string | null>(null);
  if (lines.length === 0) return null;
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-xl font-semibold">{t(title)}</h2>
      <ul className="flex flex-col gap-3">
        {lines.map((line) => (
          <li key={line.ref} data-line={line.colour} className={`flex flex-col gap-2 p-4 ${CARD}`}>
            <div className="flex items-start gap-2 text-lg">
              <Swatch hex={line.hex} colour={line.colour} />
              <span className="min-w-0 flex-1 break-words">
                <span className="font-semibold">{colour(line.colour)}</span> · {t(line.material)}
                {line.shade && <span className="block text-base">{t("shadeIs", { shade: line.shade })}</span>}
                {line.kind === "order" && <span className="block text-base"><OrderName id={line.order_id!} />{line.quantity! > 1 && ` · ${t("quantity", { count: line.quantity! })}`}</span>}
                {line.note && <span className="block text-base">{line.note}</span>}
                {line.group && <span className="block text-base font-semibold text-peacock-dark">{t("inGroup", { name: line.group.name })}</span>}
              </span>
              <span className="text-right font-bold whitespace-nowrap">{t("kg", { kg: showKg(line.grams) })}<span className="block"><Tag kind={line.kind} /></span></span>
            </div>
            {removing === line.ref ? (
              <div className="flex flex-col gap-2 rounded-xl bg-marigold-soft p-3">
                <p className="text-lg font-semibold">{t("removeSure")}</p>
                <div className="grid grid-cols-2 gap-2">
                  <button type="button" disabled={busy} onClick={async () => { await send("DELETE", `/my/wool/${line.id}`); setRemoving(null); }} className={SMALL}>{t("yes")}</button>
                  <button type="button" onClick={() => setRemoving(null)} className={SMALL}>{t("no")}</button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={busy} onClick={() => send("PUT", "/my/wool/bought", { ref: line.ref, bought: !line.bought })} className={`flex-1 ${SMALL}`}>
                  {line.bought && <Undo2 aria-hidden="true" className="size-5" />}{t(line.bought ? "markToBuy" : "markBought")}
                </button>
                {line.kind === "entry" && (
                  <>
                    <button type="button" aria-label={t("edit")} onClick={() => { onEdit(line); window.scrollTo({ top: 0 }); }} className={`min-w-12 ${SMALL}`}><Pencil aria-hidden="true" className="size-5" /></button>
                    <button type="button" aria-label={t("remove")} onClick={() => setRemoving(line.ref)} className={`min-w-12 ${SMALL}`}><Trash2 aria-hidden="true" className="size-5" /></button>
                  </>
                )}
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function EntryForm({ line, busy, wrong, send, onDone }: { line: Line | null; busy: boolean; wrong: string | null; send: Send; onDone: () => void }) {
  const { t } = useWool();
  const colourName = useColourName();
  const known = !line || line.colour in COLOURS;
  const [key] = useState(newKey);
  const [material, setMaterial] = useState<Material>(line?.material ?? "wool");
  const [picked, setPicked] = useState<string | null>(line ? (known ? line.colour : "other") : null);
  const [other, setOther] = useState(line && !known ? line.colour : "");
  const [shade, setShade] = useState(line?.shade ?? "");
  const [kg, setKg] = useState(line ? toField(line.grams, 3) : "");
  const [note, setNote] = useState(line?.note ?? "");
  const [bad, setBad] = useState<WoolKey | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const colour = picked === "other" ? englishColour(other, hi.colourWords) : picked;
    const grams = readAmount(kg, 3, 1, MAX_GRAMS);
    const problem = !colour || hasPhone(colour) ? "badColour" : grams === null ? "badKg" : hasPhone(shade) ? "badForm" : null;
    setBad(problem);
    if (problem) return;
    const values = { material, colour, shade, grams, note };
    if (await (line ? send("PUT", `/my/wool/${line.id}`, values) : send("POST", "/my/wool", { ...values, client_key: key }))) onDone();
  }
  const option = "flex min-h-14 min-w-0 items-center gap-2 rounded-xl border-2 bg-ivory px-2.5 text-left text-lg";
  return (
    <form onSubmit={onSubmit} noValidate className={`flex flex-col gap-5 p-4 ${CARD}`}>
      <Choices name="material" title={t("material")} options={[{ value: "wool", label: t("wool") }, { value: "cotton", label: t("cotton") }]} value={material} onChange={setMaterial} />
      <div role="group" aria-label={t("colour")}>
        <p className="text-lg font-semibold">{t("colour")}</p>
        <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
          {[...Object.keys(COLOURS), "other"].map((colour) => (
            <button key={colour} type="button" aria-pressed={picked === colour} onClick={() => setPicked(colour)}
              className={`${option} ${picked === colour ? "border-[var(--color-terracotta-dark)] bg-terracotta-soft font-semibold" : "border-sand-line"}`}>
              {colour !== "other" && <Swatch colour={colour} />}
              <span className="min-w-0 break-words">{colour === "other" ? t("otherColour") : colourName(colour)}</span>
            </button>
          ))}
        </div>
      </div>
      {picked === "other" && <TextInput name="colour" label={t("colourName")} value={other} onChange={setOther} max={40} />}
      <KgInput value={kg} onChange={setKg} />
      <TextInput name="shade" label={t("shade")} value={shade} onChange={setShade} max={60} optional />
      <TextInput name="note" label={t("note")} value={note} onChange={setNote} max={300} optional />
      <Wrong text={bad} code={bad ? null : wrong} />
      <button type="submit" disabled={busy} className={MAIN_BUTTON}>{t(busy ? "sending" : "save")}</button>
      <button type="button" onClick={onDone} className={OTHER_BUTTON}>{t("cancel")}</button>
    </form>
  );
}

function Groups({ wool }: { wool: Wool }) {
  const { t } = useWool();
  const date = useDate();
  const [making, setMaking] = useState(false);
  return (
    <section className="flex flex-col gap-3">
      <h2 className="flex items-center gap-2 text-xl font-semibold"><Users aria-hidden="true" className="size-6" />{t("groups")}</h2>
      <p className="text-lg">{t("groupsText")}</p>
      {wool.groups.map((group) => (
        <Link key={group.id} href={`/artisan/wool/groups/${group.id}`} className={`flex items-center gap-3 p-4 hover:border-terracotta ${CARD}`}>
          <span className="flex min-w-0 flex-1 flex-col items-start gap-1">
            <span className="text-lg font-bold break-words">{group.name}</span>
            <span className="text-base break-words">{group.place} · {group.members === 1 ? t("memberOne") : t("membersCount", { count: group.members })}</span>
            {group.status === "collecting" && <span className="text-base">{t("untilDate", { date: date(group.last_date) })}</span>}
            <StepBadge step={group.status} />
          </span>
          <ChevronRight aria-hidden="true" className="size-6 shrink-0" />
        </Link>
      ))}
      {making ? <NewGroup onCancel={() => setMaking(false)} /> : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button type="button" onClick={() => setMaking(true)} className={OTHER_BUTTON}>{t("create")}</button>
          <Link href="/artisan/wool/join" className={OTHER_BUTTON}>{t("join")}</Link>
        </div>
      )}
    </section>
  );
}

function NewGroup({ onCancel }: { onCancel: () => void }) {
  const { t } = useWool();
  const router = useRouter();
  const who = useAccount();
  const [key] = useState(newKey);
  const [name, setName] = useState("");
  const [place, setPlace] = useState(who.state === "in" ? (who.shop?.place ?? "") : "");
  const [last, setLast] = useState("");
  const [bad, setBad] = useState<WoolKey | null>(null);
  const { busy, code, send } = useChange<Group>((made) => router.push(`/artisan/wool/groups/${made.id}`), () => {});
  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const problem = !name.trim() || !place.trim() || hasPhone(name) || hasPhone(place) ? "badName" : !last || last < today() ? "badDate" : null;
    setBad(problem);
    if (!problem) send("POST", "/wool-groups", { client_key: key, name, place, last_date: last });
  }
  return (
    <form onSubmit={onSubmit} noValidate className={`flex flex-col gap-5 p-4 ${CARD}`}>
      <TextInput name="group" label={t("groupName")} value={name} onChange={setName} max={80} />
      <TextInput name="place" label={t("groupPlace")} value={place} onChange={setPlace} max={80} />
      <TextInput name="last" label={t("lastDate")} value={last} onChange={setLast} kind="date" />
      <p className="rounded-xl bg-sand-wash p-3 text-base">{t("joinPrivacy")}</p>
      <Wrong text={bad} code={bad ? null : code} />
      <button type="submit" disabled={busy} className={MAIN_BUTTON}>{t(busy ? "sending" : "create")}</button>
      <button type="button" onClick={onCancel} className={OTHER_BUTTON}>{t("cancel")}</button>
    </form>
  );
}
