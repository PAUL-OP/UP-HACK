"use client";

import { Check, CircleCheck, Clock } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

import { get } from "../market/api";
import { useDate, useLoad } from "../market/parts";
import { useColourName } from "../voice/language";
import { Loading, MAIN_BUTTON, OTHER_BUTTON, Problem } from "../voice/ScreenParts";
import { Offers, Shares } from "./Offers";
import { Box, hasPhone, isNotReady, PrintButton, StepBar, Sure, Swatch, TextInput, today, useChange, useItemName, useWool, WhatsApp, Wrong,
  type Group, type MyWool, type Send } from "./kit";
import { keyOf, PARTS, showKg } from "./numbers";

export type PartProps = { group: Group; busy: boolean; send: Send };

/** One group. What it shows depends on the step the group is at. */
export function GroupPage({ id }: { id: string }) {
  const { t } = useWool();
  const router = useRouter();
  const date = useDate();
  const path = `/wool-groups/${id}`;
  const { data: group, code, again, show } = useLoad(() => get<Group>(path), path, 15_000);
  const { busy, code: wrong, send } = useChange<Group>((next) => (next ? show(next) : router.replace("/artisan/wool")), again);
  const notReady = isNotReady(code);
  useEffect(() => {
    if (notReady) router.replace("/artisan/wool");
  }, [notReady, router]);

  if (notReady) return null;
  if (code === "group_not_found" || code === "invalid") return <Wrong code="group_not_found" />;
  if (code) return <Problem message="errorNetwork" onRetry={again} />;
  if (!group) return <Loading />;
  const props = { group, busy, send };
  const open = ["collecting", "confirmed", "comparing"].includes(group.status);
  const picked = group.offers.find((offer) => offer.id === group.offer_id);
  const buying = ["comparing", "picked"].includes(group.status) || group.offer_id !== null;
  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-3xl font-bold break-words">{group.name}</h1>
        <p className="mt-1 text-lg break-words">{group.place}{group.status === "collecting" && ` · ${t("untilDate", { date: date(group.last_date) })}`}</p>
      </div>
      <StepBar step={group.status} />
      <Wrong code={wrong} />
      {buying && <p className="rounded-xl bg-marigold px-3 py-2.5 text-center text-lg font-bold">{t("direct")}</p>}
      {group.status === "closed" && <p className="rounded-xl bg-sand-wash p-3 text-lg font-semibold">{t("closedText")}</p>}
      {group.status !== "collecting" && group.status !== "closed" && !group.confirmed && <p className="rounded-xl bg-sand-wash p-3 text-lg">{t("leftOut")}</p>}

      {picked && <Shares group={group} offer={picked} />}
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-8">
        <div className="flex min-w-0 flex-col gap-5">
          {group.status === "collecting" && <MyPart {...props} />}
          {group.status === "confirmed" && (group.is_maker ? <Shades {...props} /> : <Box title={t("shades")}><p className="text-lg">{t("shadesWait")}</p></Box>)}
          {buying && <Request group={group} />}
          {(group.status === "collecting" || (!buying && group.status !== "confirmed")) && <Together group={group} />}
        </div>
        <div className="flex min-w-0 flex-col gap-5">
          {group.is_maker && group.status === "collecting" && <MakerTools {...props} />}
          <Members group={group} />
        </div>
      </div>
      {buying && <Offers {...props} />}

      {(open || group.is_maker) && group.status !== "closed" && (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {open && <Sure label={t("leave")} question={t("leaveSure")} busy={busy} onYes={() => send("POST", `${path}/leave`)} />}
          {group.is_maker && <Sure label={t("close")} question={t("closeSure")} busy={busy} onYes={() => send("POST", `${path}/close`)} />}
        </div>
      )}
    </div>
  );
}

// ---------- Collecting ----------
function MyPart({ group, busy, send }: PartProps) {
  const { t } = useWool();
  const colour = useColourName();
  const { data: wool, code, again } = useLoad(() => get<MyWool>("/my/wool"), `pick-${group.id}`);
  const saved = group.lines.filter((line) => line.ref !== null).map((line) => line.ref!);
  const [changed, setChanged] = useState<string[] | null>(null); // what is ticked, until it is saved
  const path = `/wool-groups/${group.id}`;

  if (group.confirmed) {
    return <Box title={t("myPart")}><p className="flex items-start gap-2 text-lg font-semibold"><CircleCheck aria-hidden="true" className="mt-0.5 size-6 shrink-0 text-forest" />{t("locked", { kg: showKg(group.my_grams) })}</p></Box>;
  }
  if (group.late) return <Box title={t("myPart")}><p className="text-lg">{t("late")}</p></Box>;
  if (code) return <Problem message="errorNetwork" onRetry={again} />;
  if (!wool) return <Loading />;

  const lines = wool.lines.filter((line) => !line.bought);
  const ticked = (changed ?? saved).filter((ref) => lines.some((line) => line.ref === ref));
  const isSaved = changed === null && !group.wool_changed;
  const toggle = (ref: string) => setChanged(ticked.includes(ref) ? ticked.filter((one) => one !== ref) : [...ticked, ref]);
  async function save() {
    if (await send("PUT", `${path}/wool`, { refs: ticked })) setChanged(null);
    else again(); // my own wool may have changed
  }
  return (
    <Box title={t("myPart")}>
      {group.wool_changed && <p role="status" className="rounded-xl bg-marigold-soft p-3 text-lg font-semibold">{t("woolChanged")}</p>}
      {lines.length === 0 ? (
        <>
          <p className="text-lg">{t("noWoolYet")}</p>
          <Link href="/artisan/wool" className={OTHER_BUTTON}>{t("toMyWool")}</Link>
        </>
      ) : (
        <>
          <p className="text-lg">{t("pick")}</p>
          <ul className="flex flex-col gap-2">
            {lines.map((line) => {
              const elsewhere = line.group !== null && line.group.id !== group.id;
              return (
                <li key={line.ref}>
                  <label className={`flex min-h-14 items-center gap-3 rounded-2xl border-2 border-sand-line bg-ivory px-3 py-2 text-lg has-checked:border-[var(--color-terracotta-dark)] has-checked:bg-terracotta-soft ${elsewhere ? "opacity-70" : "cursor-pointer"}`}>
                    <input type="checkbox" name="pick" disabled={elsewhere || busy} checked={ticked.includes(line.ref)} onChange={() => toggle(line.ref)} className="size-7 shrink-0 accent-[var(--color-terracotta-dark)]" />
                    <Swatch hex={line.hex} colour={line.colour} />
                    <span className="min-w-0 flex-1 break-words">
                      {colour(line.colour)} · {t(line.material)}
                      {line.shade && <span className="block text-base">{t("shadeIs", { shade: line.shade })}</span>}
                      {elsewhere && <span className="block text-base">{t("inGroup", { name: line.group!.name })}</span>}
                    </span>
                    <span className="font-semibold whitespace-nowrap">{t("kg", { kg: showKg(line.grams) })}</span>
                  </label>
                </li>
              );
            })}
          </ul>
          {isSaved && group.my_grams > 0
            ? <Sure main label={t("confirm", { kg: showKg(group.my_grams) })} question={t("confirmSure", { kg: showKg(group.my_grams) })} busy={busy} onYes={() => send("POST", `${path}/confirm`, { grams: group.my_grams })} />
            : <button type="button" disabled={busy || isSaved} onClick={save} className={MAIN_BUTTON}>{t(busy ? "sending" : "putIn")}</button>}
        </>
      )}
    </Box>
  );
}

function MakerTools({ group, busy, send }: PartProps) {
  const { t } = useWool();
  const [last, setLast] = useState<string | null>(null);
  const path = `/wool-groups/${group.id}`;
  const link = `${location.origin}/artisan/wool/join?code=${group.code}`;
  const all = group.members.every((member) => member.confirmed);
  const some = group.members.some((member) => member.confirmed);
  const canFinish = some && (all || group.late);
  return (
    <>
      <Box title={t("invite")}>
        <div>
          <p className="text-base">{t("code")}</p>
          <p data-code className="text-3xl font-bold tracking-[0.12em] select-all min-[360px]:text-4xl">{group.code}</p>
        </div>
        <WhatsApp main text={t("inviteText", { name: group.name, code: group.code!, link })} />
        <button type="button" disabled={busy} onClick={() => send("POST", `${path}/code`)} className={OTHER_BUTTON}>{t("newCode")}</button>
        <p className="text-base">{t("newCodeHint")}</p>
      </Box>
      <Box title={t("finish")}>
        {group.late && <p className="text-lg font-semibold">{t("late")} {!all && t("finishLate")}</p>}
        {canFinish
          ? <Sure main label={t("finish")} question={t("finishSure")} busy={busy} onYes={() => send("POST", `${path}/end`)} />
          : <p className="text-lg">{t("finishWait")}</p>}
        {last === null ? <button type="button" onClick={() => setLast(group.last_date)} className={OTHER_BUTTON}>{t("changeDate")}</button> : (
          <form noValidate onSubmit={async (event) => { event.preventDefault(); if (last >= today() && (await send("POST", `${path}/date`, { last_date: last }))) setLast(null); }} className="flex flex-col gap-3">
            <TextInput name="last" label={t("lastDate")} value={last} onChange={setLast} kind="date" />
            {last < today() && <Wrong text="badDate" />}
            <button type="submit" disabled={busy} className={OTHER_BUTTON}>{t("save")}</button>
          </form>
        )}
      </Box>
    </>
  );
}

function Members({ group }: { group: Group }) {
  const { t } = useWool();
  return (
    <Box title={`${t("members")} (${group.members.length})`}>
      <ul className="divide-y divide-sand-border">
        {group.members.map((member) => (
          <li key={member.id} className="flex items-start justify-between gap-3 py-2.5 text-lg">
            <span className="min-w-0">
              <span className="block font-semibold break-words">{member.name}{member.id === group.me && ` (${t("you")})`}</span>
              <span className="block text-base break-words">{member.place}{member.maker && ` · ${t("maker")}`}</span>
            </span>
            <span className="shrink-0 text-right">
              <span className="block font-semibold whitespace-nowrap">{t("kg", { kg: showKg(member.grams) })}</span>
              <span className="flex items-center justify-end gap-1 text-base">
                {member.confirmed ? <CircleCheck aria-hidden="true" className="size-4 text-forest" /> : <Clock aria-hidden="true" className="size-4" />}
                {t(member.confirmed ? "confirmed" : "notConfirmed")}
              </span>
            </span>
          </li>
        ))}
      </ul>
    </Box>
  );
}

function ItemRows({ group, shades }: { group: Group; shades?: boolean }) {
  const { t } = useWool();
  const name = useItemName();
  return (
    <>
      <ul className="divide-y divide-sand-border">
        {group.items.map((item) => (
          <li key={keyOf(item)} className="flex items-center gap-2 py-2.5 text-lg">
            <Swatch hex={group.lines.find((line) => keyOf(line) === keyOf(item) && line.hex)?.hex} colour={item.colour} />
            <span className="min-w-0 flex-1 break-words">
              <span className="font-semibold">{name(item, group.items)}</span> · {t(item.material)}
              {shades && item.shade && <span className="block text-base">{t("shadeIs", { shade: item.shade })}</span>}
            </span>
            <span className="font-semibold whitespace-nowrap">{t("kg", { kg: showKg(item.grams) })}</span>
          </li>
        ))}
      </ul>
      <p className="flex justify-between gap-3 border-t-2 border-indigo pt-2 text-lg font-bold"><span>{t("total")}</span><span data-group-total>{t("kg", { kg: showKg(group.total_grams) })}</span></p>
    </>
  );
}

function Together({ group }: { group: Group }) {
  const { t } = useWool();
  return group.items.length === 0 ? null : <Box title={t("together")}><ItemRows group={group} /></Box>;
}

// ---------- Confirmed: one shade for each colour ----------
function Shades({ group, busy, send }: PartProps) {
  const { t } = useWool();
  const name = useItemName();
  const [typed, setTyped] = useState<Record<string, string>>({});
  const [bad, setBad] = useState(false);
  const path = `/wool-groups/${group.id}`;
  const linesOf = (key: string) => group.lines.filter((line) => keyOf(line) === key);
  // If the members wrote only one shade, it is the suggestion.
  const shadeOf = (key: string) => typed[key] ?? (() => {
    const written = [...new Set(linesOf(key).map((line) => line.shade).filter(Boolean))];
    return written.length === 1 ? written[0] : "";
  })();
  const colours = [...new Set(group.items.map((item) => `${item.material}|${item.colour}`))];

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    const shades = group.items.map(({ material, colour, part }) => ({ material, colour, part, shade: shadeOf(keyOf({ material, colour, part })).trim() }));
    const wrong = shades.some((row) => !row.shade || hasPhone(row.shade));
    setBad(wrong);
    if (!wrong) send("POST", `${path}/shades`, { shades });
  }
  return (
    <form onSubmit={onSubmit} noValidate>
      <Box title={t("shades")}>
        <p className="text-lg">{t("shadesText")}</p>
        {colours.map((one) => {
          const items = group.items.filter((item) => `${item.material}|${item.colour}` === one);
          const lines = group.lines.filter((line) => `${line.material}|${line.colour}` === one);
          const parts = Math.min(PARTS.length, Math.max(...items.map((item) => item.part)) + 2); // one more than in use
          return (
            <fieldset key={one} className="flex min-w-0 flex-col gap-3 rounded-2xl border border-sand-line p-3">
              {items.map((item) => (
                <TextInput key={keyOf(item)} name={`shade-${item.part}`} max={60} value={shadeOf(keyOf(item))} onChange={(text) => setTyped((old) => ({ ...old, [keyOf(item)]: text }))}
                  label={`${t("shadeFor", { colour: name(item, group.items) })} (${t(item.material)}, ${t("kg", { kg: showKg(item.grams) })})`} />
              ))}
              {lines.length > 1 && lines.map((line) => {
                const who = group.members.find((member) => member.id === line.member)?.name ?? "";
                return (
                  <div key={line.id} className="flex flex-wrap items-center gap-2 text-base">
                    <Swatch hex={line.hex} colour={line.colour} />
                    <span className="min-w-0 flex-1 basis-32 break-words">{who}, {t("kg", { kg: showKg(line.grams) })}{line.shade && <span className="block">{t("shadeIs", { shade: line.shade })}</span>}</span>
                    <span className="flex gap-1.5">
                      {PARTS.slice(0, parts).map((letter, part) => (
                        <button key={letter} type="button" disabled={busy} aria-pressed={line.part === part} aria-label={t("putInto", { name: who, part: letter })}
                          onClick={() => line.part !== part && send("POST", `${path}/move`, { line: line.id, part })}
                          className={`size-12 rounded-xl border-2 text-lg font-bold ${line.part === part ? "border-indigo bg-indigo text-white" : "border-sand-line bg-ivory"}`}>{letter}</button>
                      ))}
                    </span>
                  </div>
                );
              })}
            </fieldset>
          );
        })}
        {bad && <Wrong text="badShade" />}
        <button type="submit" disabled={busy} className={MAIN_BUTTON}><Check aria-hidden="true" className="size-6" />{t(busy ? "sending" : "confirmShades")}</button>
      </Box>
    </form>
  );
}

// ---------- From then on: one request for the supplier ----------
function Request({ group }: { group: Group }) {
  const { t } = useWool();
  const name = useItemName();
  const title = t("requestTitle", { name: group.name, place: group.place });
  const text = [
    title,
    ...group.items.map((item) => `- ${t(item.material)}, ${name(item, group.items)}, ${t("shadeIs", { shade: item.shade ?? "-" })}: ${t("kg", { kg: showKg(item.grams) })}`),
    `${t("total")}: ${t("kg", { kg: showKg(group.total_grams) })}`, t("requestText"),
  ].join("\n");
  return (
    <Box title={t("request")} className="print-this">
      <p className="text-lg font-semibold break-words">{title}</p>
      <ItemRows group={group} shades />
      <p className="text-lg">{t("requestText")}</p>
      {group.left_later > 0 && <p className="no-print rounded-xl bg-marigold-soft p-3 text-lg">{t("leftLater", { count: group.left_later })}</p>}
      {group.status === "comparing" && <div className="no-print grid grid-cols-1 gap-3 sm:grid-cols-2"><WhatsApp main text={text} /><PrintButton /></div>}
    </Box>
  );
}
