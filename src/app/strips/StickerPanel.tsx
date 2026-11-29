"use client";

import { memo, useEffect, useMemo, useState } from "react";
import { DECORATIONS, decorationSvg } from "@/lib/stripDecor";
import { loadChunk, loadStickerIndex, stickerSvg, svgDataUrl, type StickerIndex } from "./render";

type Item = { src: string; label: string };
const OURS = "deco";
const label = (name: string) => name.replace(/-(fill|duotone)$/, " ($1)").replace(/-/g, " ");

/** Browse and search every sticker; tapping one adds it to the strip. */
export const StickerPanel = memo(function StickerPanel({ onPick }: { onPick: (src: string) => void }) {
  const [index, setIndex] = useState<StickerIndex | null>(null);
  const [error, setError] = useState("");
  const [set, setSet] = useState(OURS);
  const [group, setGroup] = useState<string>("");
  const [query, setQuery] = useState("");

  useEffect(() => {
    loadStickerIndex().then(setIndex, () => setError("Stickers couldn't load. Check your connection and try again."));
  }, []);

  const sets = useMemo(() => [{ id: OURS, label: "Studio picks", groups: [] as { id: string; label: string; count: number }[] }, ...(index?.sets ?? [])], [index]);
  const current = sets.find((s) => s.id === set) ?? sets[0];
  const groupId = current.groups.some((g) => g.id === group) ? group : current.groups[0]?.id ?? "";

  const q = query.trim().toLowerCase();
  const items: Item[] = useMemo(() => {
    if (q.length >= 2) {
      const words = q.split(/\s+/);
      const match = (s: string) => words.every((w) => s.includes(w));
      const ours = DECORATIONS.filter((d) => match(`${d.label} ${d.id}`.toLowerCase())).map((d) => ({ src: `deco:${d.id}`, label: d.label }));
      const lib = Object.entries(index?.names ?? {}).flatMap(([chunk, names]) =>
        names.filter((n) => match(n.replace(/-/g, " "))).map((n) => ({ src: `${chunk}:${n}`, label: label(n) })));
      return [...ours, ...lib].slice(0, 240);
    }
    if (current.id === OURS) return DECORATIONS.map((d) => ({ src: `deco:${d.id}`, label: d.label }));
    return [];
  }, [q, index, current.id]);

  return (
    <div>
      <input
        type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search: heart, cat, bow…"
        className="w-full rounded-full border border-line bg-white px-3 py-1.5 text-sm" aria-label="Search stickers"
      />
      {q.length < 2 && (
        <>
          <div className="mt-2 flex flex-wrap gap-1" role="tablist" aria-label="Sticker sets">
            {sets.map((s) => (
              <button key={s.id} type="button" role="tab" aria-selected={s.id === current.id} onClick={() => { setSet(s.id); setGroup(""); }}
                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${s.id === current.id ? "bg-ink text-paper" : "bg-white text-ink-soft ring-1 ring-line"}`}>
                {s.label}
              </button>
            ))}
          </div>
          {current.groups.length > 1 && (
            <div className="mt-1.5 flex flex-wrap gap-1">
              {current.groups.map((g) => (
                <button key={g.id} type="button" onClick={() => setGroup(g.id)} aria-pressed={g.id === groupId}
                  className={`rounded-full px-2 py-0.5 text-[11px] ${g.id === groupId ? "bg-accent text-white" : "bg-paper-2 text-ink-soft"}`}>
                  {g.label}
                </button>
              ))}
            </div>
          )}
        </>
      )}
      {error && <p className="mt-2 text-xs font-semibold text-accent" role="alert">{error}</p>}
      {q.length >= 2 || current.id === OURS ? (
        <Grid items={items} onPick={onPick} empty={q ? "No stickers match. Try another word." : ""} />
      ) : groupId ? (
        <ChunkGrid key={groupId} chunk={groupId} onPick={onPick} />
      ) : (
        <p className="mt-3 text-xs text-ink-soft">Loading…</p>
      )}
      {index && (
        <p className="mt-3 text-[10px] leading-snug text-ink-soft">
          Stickers: {index.sets.map((s) => `${s.label} (${s.licence})`).join(" · ")}. <a href="/stickers/LICENSES.txt" className="underline">Licences</a>
        </p>
      )}
    </div>
  );
});

function ChunkGrid({ chunk, onPick }: { chunk: string; onPick: (src: string) => void }) {
  const [names, setNames] = useState<string[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    loadChunk(chunk).then((c) => setNames(Object.keys(c.items)), () => setFailed(true));
  }, [chunk]);
  if (failed) return <p className="mt-3 text-xs font-semibold text-accent">These stickers couldn&apos;t load. Please try again.</p>;
  if (!names) return <p className="mt-3 text-xs text-ink-soft">Loading…</p>;
  return <Grid items={names.map((n) => ({ src: `${chunk}:${n}`, label: label(n) }))} onPick={onPick} />;
}

function Grid({ items, onPick, empty = "" }: { items: Item[]; onPick: (src: string) => void; empty?: string }) {
  const [shown, setShown] = useState(120);
  if (!items.length) return empty ? <p className="mt-3 text-xs text-ink-soft">{empty}</p> : null;
  return (
    <>
      <ul className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(2.6rem,1fr))] gap-1">
        {items.slice(0, shown).map((it) => (
          <li key={it.src}>
            <button type="button" onClick={() => onPick(it.src)} title={it.label} aria-label={`Add ${it.label}`}
              className="grid aspect-square w-full place-items-center rounded-lg bg-[#eceae6] p-1 hover:bg-[#dedad3] active:scale-95">
              <Thumb src={it.src} />
            </button>
          </li>
        ))}
      </ul>
      {items.length > shown && (
        <button type="button" onClick={() => setShown((n) => n + 160)} className="mt-2 w-full rounded-full border border-line bg-white py-1.5 text-xs font-semibold">
          Show more ({items.length - shown})
        </button>
      )}
    </>
  );
}

const thumbs = new Map<string, string>();
function Thumb({ src }: { src: string }) {
  const [url, setUrl] = useState(() => thumbs.get(src) ?? (src.startsWith("deco:") ? deco(src) : ""));
  useEffect(() => {
    if (url) return;
    let alive = true;
    stickerSvg(src, undefined, 96).then((svg) => {
      if (!svg || !alive) return;
      const u = svgDataUrl(svg);
      thumbs.set(src, u);
      setUrl(u);
    }, () => {});
    return () => { alive = false; };
  }, [src, url]);
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt="" className="max-h-full max-w-full" draggable={false} /> : <span className="h-4 w-4 animate-pulse rounded-full bg-black/10" />;
}

function deco(src: string) {
  const d = DECORATIONS.find((x) => `deco:${x.id}` === src);
  if (!d) return "";
  const u = svgDataUrl(decorationSvg(d, undefined, 96));
  thumbs.set(src, u);
  return u;
}
