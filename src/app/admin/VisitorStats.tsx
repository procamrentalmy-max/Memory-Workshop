import { connection } from "next/server";
import { db } from "@/lib/supabase";

type Row = { visitors: number; views: number };
type Stats = Row & {
  today_visitors: number; today_views: number;
  countries: (Row & { country: string })[]; pages: (Row & { path: string })[]; daily: (Row & { day: string })[];
  hours: (Row & { hour: number })[]; recent: { at: string; visitor: string; path: string; country: string }[];
};

const regionNames = new Intl.DisplayNames(["en"], { type: "region" });
const countryName = (code: string) => {
  if (code === "??") return "Unknown";
  try { return regionNames.of(code) ?? code; } catch { return code; }
};
const flag = (code: string) => (/^[A-Z]{2}$/.test(code) ? String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65)) : "🌐");
const PAGE_NAMES: Record<string, string> = {
  "/": "Home", "/pricing": "Pricing", "/collage": "Photo collage", "/strips": "Photo strips", "/photobooth": "Photobooth booking",
  "/shop": "Shop & Café", "/me": "My page", "/stickers": "Sticker maker", "/print": "Send to print", "/book": "Walk in",
  "/cafe": "Café photobooth: welcome", "/cafe/booth": "Café photobooth: Enter Photobooth (camera)", "/cafe/design": "Café photobooth: designing",
  "/cafe/print": "Café photobooth: send to print", "/join": "Create account", "/login": "Log in", "/v/[tag]": "NFC tag videos",
};

/** Visitors to the website: people (each browser counts once), pages opened, by country and by page. */
export async function VisitorStats({ days }: { days: number }) {
  await connection();
  const { data, error } = await db().rpc("visit_stats", { days });
  if (error) return <p className="mt-4 text-sm text-accent">Couldn&apos;t load the visitor numbers: {error.message}</p>;
  const s = data as Stats;
  const per = s.visitors ? (s.views / s.visitors).toFixed(1) : "0";
  const max = Math.max(1, ...s.daily.map((d) => d.visitors));
  const stat = (label: string, value: string | number, note?: string) => (
    <div className="rounded-2xl bg-card p-4 shadow-sm">
      <p className="text-xs text-ink-soft">{label}</p>
      <p className="font-display text-3xl font-semibold">{value}</p>
      {note && <p className="text-xs text-ink-soft">{note}</p>}
    </div>
  );
  return (
    <div className="mt-4 space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stat("People", s.visitors.toLocaleString(), `last ${days} days`)}
        {stat("Pages opened", s.views.toLocaleString(), `${per} per person`)}
        {stat("People today", s.today_visitors.toLocaleString())}
        {stat("Pages opened today", s.today_views.toLocaleString())}
      </div>

      {s.daily.length > 0 && (
        <div className="rounded-2xl bg-card p-4 shadow-sm">
          <p className="text-sm font-semibold">People per day</p>
          <div className="mt-3 flex h-28 items-end gap-1" role="img" aria-label="People per day">
            {s.daily.map((d) => (
              <div key={d.day} className="flex h-full flex-1 flex-col justify-end" title={`${d.day}: ${d.visitors} people, ${d.views} pages`}>
                <div className="rounded-t bg-accent/70" style={{ height: `${Math.max(4, (d.visitors / max) * 100)}%` }} />
              </div>
            ))}
          </div>
          <p className="mt-1 flex justify-between text-[11px] text-ink-soft"><span>{s.daily[0].day}</span><span>{s.daily[s.daily.length - 1].day}</span></p>
        </div>
      )}

      <Hours hours={s.hours} />

      <div className="grid gap-4 md:grid-cols-2">
        <Table title="By country" head={["Country", "People", "Pages"]}
          rows={s.countries.map((c) => [`${flag(c.country)} ${countryName(c.country)}`, c.visitors, c.views])} />
        <Table title="By page" head={["Page", "People", "Times opened"]}
          rows={s.pages.map((p) => [PAGE_NAMES[p.path] ?? p.path, p.visitors, p.views])} />
      </div>
      <Table title="Latest visits (Malaysia time)" head={["Time", "Who", "Country", "Page"]}
        rows={s.recent.map((r) => [klTime(r.at), `#${r.visitor}`, `${flag(r.country)} ${countryName(r.country)}`, PAGE_NAMES[r.path] ?? r.path])} />
      <p className="text-xs text-ink-soft">
        People = different phones or computers (one person on two devices counts twice); &ldquo;Who&rdquo; is a random code for each one, so
        you can see the same person coming back. Not counted: studio staff pages, anyone logged in as admin or staff, test browsers and
        search-engine bots. Only the country is kept, never names or IP addresses. Times are Malaysia time. Counting started on 1 Dec 2026.
      </p>
    </div>
  );
}

const klTime = (iso: string) =>
  new Date(iso).toLocaleString("en-MY", { timeZone: "Asia/Kuala_Lumpur", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });
const hourLabel = (h: number) => `${((h + 11) % 12) + 1}${h < 12 ? "am" : "pm"}`;

/** When people visit: people per hour of the day (Malaysia time), midnight to midnight. */
function Hours({ hours }: { hours: Stats["hours"] }) {
  if (hours.length === 0) return null;
  const byHour = Array.from({ length: 24 }, (_, h) => hours.find((x) => x.hour === h) ?? { hour: h, visitors: 0, views: 0 });
  const max = Math.max(1, ...byHour.map((h) => h.visitors));
  const busiest = [...byHour].sort((a, b) => b.visitors - a.visitors)[0];
  return (
    <div className="rounded-2xl bg-card p-4 shadow-sm">
      <p className="text-sm font-semibold">What time they visit <span className="font-normal text-ink-soft">· busiest: {hourLabel(busiest.hour)}–{hourLabel((busiest.hour + 1) % 24)}</span></p>
      <div className="mt-3 flex h-28 items-end gap-0.5" role="img" aria-label="People by hour of the day">
        {byHour.map((h) => (
          <div key={h.hour} className="flex h-full flex-1 flex-col justify-end" title={`${hourLabel(h.hour)}: ${h.visitors} people, ${h.views} pages`}>
            <div className={`rounded-t ${h.visitors ? "bg-sage" : "bg-line"}`} style={{ height: `${h.visitors ? Math.max(4, (h.visitors / max) * 100) : 2}%` }} />
          </div>
        ))}
      </div>
      <p className="mt-1 flex justify-between text-[11px] text-ink-soft"><span>12am</span><span>6am</span><span>12pm</span><span>6pm</span><span>11pm</span></p>
    </div>
  );
}

function Table({ title, head, rows }: { title: string; head: string[]; rows: (string | number)[][] }) {
  return (
    <div className="rounded-2xl bg-card p-4 shadow-sm">
      <p className="text-sm font-semibold">{title}</p>
      {rows.length === 0 ? (
        <p className="mt-2 text-sm text-ink-soft">No visits yet.</p>
      ) : (
        <table className="mt-2 w-full text-sm">
          <thead><tr className="text-left text-xs text-ink-soft">{head.map((h, i) => <th key={h} className={`pb-1 font-semibold ${i ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={String(r[0])} className="border-t border-line">
                {r.map((v, i) => <td key={i} className={`py-1.5 ${i ? "text-right tabular-nums" : ""}`}>{typeof v === "number" ? v.toLocaleString() : v}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
