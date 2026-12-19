// pages/HomeDashboard.jsx — logged-in analytics dashboard shown at "/".
// SINGLE-FILE VERSION: helpers, components and styles are all in this file.
// Drop-in replacement for the old HomeDashboard.jsx. No new npm packages.
//
// Uses the same two APIs as before (no backend change):
//   GET /api/analytics/dashboard      -> workspace totals + groups
//   GET /api/analytics/message-stats  -> sent / delivered / read + daily series
// Data refreshes itself every REFRESH_MS while the tab is visible.

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Link, useNavigate } from "react-router-dom";
import { useKindeAuth } from "@kinde-oss/kinde-auth-react";
import {
  RefreshCw,
  ChevronRight,
  AlertTriangle,
  Search,
  ArrowDown,
  ArrowUp,
  Users,
  CalendarDays,
} from "lucide-react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import {
  fetchMessageAnalytics,
  fetchDashboardAnalytics,
} from "../api/analytics";
import SEO from "../components/SEO";

/* ============================== STYLES ============================== */
const DASHBOARD_CSS = `
/* styles/dashboard.css — tokens and the few things Tailwind can't express
   for the analytics dashboard (HomeDashboard.jsx). */

.sv-dash {
  --sv-canvas: #f4f5f9;
  --sv-panel: #ffffff;
  --sv-line: #e4e6ee;
  --sv-line-soft: #eef0f5;
  --sv-ink: #171a2b;
  --sv-ink-2: #4f566e;
  --sv-ink-3: #8389a0;
  --sv-brand: #4a4fc4;      /* matches the sidebar's active item */
  --sv-brand-soft: #eceefb;

  /* Delivery stages — validated categorical set (CVD + normal vision, all pairs).
     Read uses WhatsApp-style blue so it reads like the blue ticks people know. */
  --sv-sent: #f47230;
  --sv-delivered: #00b894;
  --sv-read: #257de0;

  /* Status — always paired with a text label, never colour alone */
  --sv-good: #13895a;
  --sv-warn: #b7791f;
  --sv-bad: #c53030;

  background: var(--sv-canvas);
  color: var(--sv-ink);
  font-feature-settings: "tnum" 1, "cv11" 1;
}

.sv-panel {
  background: var(--sv-panel);
  border: 1px solid var(--sv-line);
  border-radius: 14px;
}

.sv-num {
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.025em;
}

/* Keyboard focus that is actually visible */
.sv-dash :is(button, a, input, select, [tabindex]):focus-visible {
  outline: 2px solid var(--sv-brand);
  outline-offset: 2px;
  border-radius: 8px;
}

/* The one orchestrated moment: funnel bars fill on first paint */
.sv-bar-fill {
  transform-origin: left center;
  animation: sv-grow 700ms cubic-bezier(0.2, 0.8, 0.2, 1) both;
}
.sv-bar-fill[data-i="1"] { animation-delay: 120ms; }
.sv-bar-fill[data-i="2"] { animation-delay: 240ms; }
@keyframes sv-grow {
  from { transform: scaleX(0); }
  to { transform: scaleX(1); }
}

/* Live dot */
.sv-live-dot { position: relative; }
.sv-live-dot::after {
  content: "";
  position: absolute;
  inset: -3px;
  border-radius: 999px;
  background: currentColor;
  opacity: 0.35;
  animation: sv-ping 2s ease-out infinite;
}
@keyframes sv-ping {
  0% { transform: scale(0.6); opacity: 0.45; }
  80%, 100% { transform: scale(1.9); opacity: 0; }
}

/* Skeleton shimmer */
.sv-skel {
  background: linear-gradient(90deg, #eceef4 0%, #f6f7fa 50%, #eceef4 100%);
  background-size: 200% 100%;
  animation: sv-shimmer 1.4s linear infinite;
  border-radius: 8px;
}
@keyframes sv-shimmer {
  from { background-position: 200% 0; }
  to { background-position: -200% 0; }
}

@media (prefers-reduced-motion: reduce) {
  .sv-bar-fill,
  .sv-live-dot::after,
  .sv-skel { animation: none; }
}
`;

/* ============================== HELPERS ============================= */
// utils/dashboardDates.js
// Date helpers for the analytics dashboard. All dates are LOCAL (IST for most
// users) — never toISOString(), which shifts to UTC and can return yesterday.

const toYMD = (d) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

const parseYMD = (s) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};

const RANGE_PRESETS = [
  { id: "today", label: "Today", days: 1 },
  { id: "7d", label: "7 days", days: 7 },
  { id: "30d", label: "30 days", days: 30 },
  { id: "90d", label: "90 days", days: 90 },
  { id: "all", label: "All time", days: null },
];

// Returns { from, to } as YYYY-MM-DD strings, or { from: "", to: "" } for all time.
const rangeFor = (presetId, custom = {}) => {
  if (presetId === "custom")
    return { from: custom.from || "", to: custom.to || "" };
  const preset = RANGE_PRESETS.find((p) => p.id === presetId);
  if (!preset || !preset.days) return { from: "", to: "" };
  const to = new Date();
  const from = new Date();
  from.setDate(to.getDate() - (preset.days - 1));
  return { from: toYMD(from), to: toYMD(to) };
};

const fmtShort = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
});
const fmtLong = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

const formatDay = (ymd) => fmtShort.format(parseYMD(ymd));
const formatDayLong = (ymd) => fmtLong.format(parseYMD(ymd));

const describeRange = (presetId, from, to) => {
  if (presetId === "all" || (!from && !to)) return "All time";
  if (presetId === "today") return "Today";
  const preset = RANGE_PRESETS.find((p) => p.id === presetId);
  if (preset && preset.days) return `Last ${preset.days} days`;
  return `${formatDayLong(from)} to ${formatDayLong(to)}`;
};

// The API only returns days that had messages. A trend line needs the quiet
// days too, so fill every day in the range with zeros.
const fillDailySeries = (rows = [], from, to) => {
  const byDate = new Map(rows.map((r) => [r.date, r]));
  let start = from
    ? parseYMD(from)
    : rows.length
      ? parseYMD(rows[0].date)
      : null;
  let end = to
    ? parseYMD(to)
    : rows.length
      ? parseYMD(rows[rows.length - 1].date)
      : null;
  if (!start || !end || start > end) return rows;

  // Guard against very long "all time" spans: cap at ~400 points.
  const spanDays = Math.round((end - start) / 86400000) + 1;
  if (spanDays > 400) return rows;

  const out = [];
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const key = toYMD(d);
    const r = byDate.get(key);
    out.push({
      date: key,
      sent: r?.sent || 0,
      delivered: r?.delivered || 0,
      read: r?.read || 0,
    });
  }
  return out;
};

const greeting = (date = new Date()) => {
  const h = date.getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
};

const nf = new Intl.NumberFormat("en-IN");
const pct = (num, den, digits = 1) =>
  den > 0 ? Number(((num / den) * 100).toFixed(digits)) : 0;

/* ============================ COMPONENTS ============================ */
/* ---- Ticks ---- */
// WhatsApp-style delivery ticks: one tick = sent, two grey = delivered, two blue = read.

const Tick = ({ x = 0 }) => (
  <path
    d={`M${1 + x} 8.5 L${4.5 + x} 12 L${12 + x} 4`}
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
  />
);

const Ticks = ({ count = 1, className = "", title }) => (
  <svg
    viewBox={count === 2 ? "0 0 19 16" : "0 0 14 16"}
    className={className}
    role={title ? "img" : undefined}
    aria-hidden={title ? undefined : true}
    aria-label={title}
  >
    <Tick />
    {count === 2 && <Tick x={5.5} />}
  </svg>
);

/* ---- DeliveryFunnel ---- */
// The hero of the dashboard: what happened to the messages you sent.

const Stage = ({
  i,
  label,
  ticks,
  tickColor,
  value,
  ofSent,
  sub,
  barColor,
}) => (
  <div className="min-w-0">
    <div className="flex items-center gap-2 text-sm font-medium text-[var(--sv-ink-2)]">
      <span style={{ color: tickColor }} className="inline-flex">
        <Ticks
          count={ticks}
          className={`h-4 ${ticks === 2 ? "w-[19px]" : "w-[14px]"}`}
        />
      </span>
      <span>{label}</span>
    </div>
    <p className="sv-num mt-2 text-[34px] leading-none font-semibold sm:text-[40px]">
      {nf.format(value)}
    </p>
    <p className="mt-2 text-sm text-[var(--sv-ink-3)]">{sub}</p>

    {/* Share of everything sent */}
    <div
      className="mt-4 h-2 w-full overflow-hidden rounded-full bg-[var(--sv-line-soft)]"
      role="img"
      aria-label={`${label}: ${ofSent}% of sent messages`}
    >
      <div
        className="sv-bar-fill h-full rounded-full"
        data-i={i}
        style={{ width: `${Math.min(ofSent, 100)}%`, background: barColor }}
      />
    </div>
  </div>
);

const Step = ({ value, label }) => (
  <div className="hidden lg:flex flex-col items-center justify-center px-2 text-center">
    <div className="flex items-center gap-1 rounded-full border border-[var(--sv-line)] bg-white px-2.5 py-1 text-xs font-semibold text-[var(--sv-ink-2)]">
      <span className="sv-num">{value}%</span>
      <ChevronRight
        className="h-3.5 w-3.5 text-[var(--sv-ink-3)]"
        aria-hidden
      />
    </div>
    <span className="mt-1.5 text-[11px] text-[var(--sv-ink-3)]">{label}</span>
  </div>
);

const DeliveryFunnel = ({ data, rangeLabel }) => {
  const sent = data?.sent || 0;
  const delivered = data?.delivered || 0;
  const read = data?.read || 0;
  const deliveryRate = pct(delivered, sent);
  const readRate = data?.open_rate ?? pct(read, delivered);
  const notDelivered = Math.max(sent - delivered, 0);

  return (
    <section className="sv-panel p-5 sm:p-7" aria-labelledby="funnel-title">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="funnel-title" className="text-base font-semibold">
          Message delivery
        </h2>
        <p className="text-sm text-[var(--sv-ink-3)]">{rangeLabel}</p>
      </div>

      {sent === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-[var(--sv-line)] px-6 py-10 text-center">
          <p className="font-medium">No messages sent in this period</p>
          <p className="mt-1 text-sm text-[var(--sv-ink-3)]">
            Send a campaign to see how many messages are delivered and read.
          </p>
          <Link
            to="/campaigns/create"
            className="mt-4 inline-flex rounded-lg bg-[var(--sv-brand)] px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
          >
            Create campaign
          </Link>
        </div>
      ) : (
        <>
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-3 lg:grid-cols-[1fr_auto_1fr_auto_1fr] lg:gap-4">
            <Stage
              i={0}
              label="Sent"
              ticks={1}
              tickColor="var(--sv-ink-3)"
              value={sent}
              ofSent={100}
              sub="Left your number"
              barColor="var(--sv-sent)"
            />
            <Step value={deliveryRate} label="delivered" />
            <Stage
              i={1}
              label="Delivered"
              ticks={2}
              tickColor="var(--sv-ink-3)"
              value={delivered}
              ofSent={deliveryRate}
              sub={`${deliveryRate}% of sent`}
              barColor="var(--sv-delivered)"
            />
            <Step value={readRate} label="opened" />
            <Stage
              i={2}
              label="Read"
              ticks={2}
              value={read}
              ofSent={pct(read, sent)}
              sub={`${readRate}% of delivered`}
              barColor="var(--sv-read)"
              tickColor="var(--sv-read)"
            />
          </div>

          {notDelivered > 0 && deliveryRate < 90 && (
            <div className="mt-6 flex items-start gap-3 rounded-xl bg-[#fff7ed] px-4 py-3 text-sm text-[#8a4b12]">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
              <p>
                <span className="font-semibold">
                  {nf.format(notDelivered)} messages
                </span>{" "}
                weren't delivered. Numbers that aren't on WhatsApp or have
                blocked you are the usual cause. Clean up the group before your
                next campaign.
              </p>
            </div>
          )}
        </>
      )}
    </section>
  );
};

/* ---- WorkspaceStats ---- */
// A single quiet strip of workspace totals — one panel with dividers,
// not four floating cards.

const Stat = ({ label, value, note, to }) => (
  <Link
    to={to}
    className="block bg-white px-5 py-4 transition-colors hover:bg-[#fafbfd] sm:px-6 sm:py-5"
  >
    <p className="text-sm text-[var(--sv-ink-2)]">{label}</p>
    <p className="sv-num mt-1.5 text-2xl font-semibold leading-tight">
      {nf.format(value || 0)}
    </p>
    <p className="mt-1 text-xs text-[var(--sv-ink-3)]">{note}</p>
  </Link>
);

const WorkspaceStats = ({ data }) => {
  const o = data?.overview || data || {};
  const t = o.trends || {};
  const plus = (n, when) =>
    n > 0 ? `+${nf.format(n)} ${when}` : `None new ${when}`;

  return (
    <section className="sv-panel overflow-hidden" aria-label="Workspace totals">
      {/* gap-px over a tinted background draws the dividers at every breakpoint */}
      <div className="grid grid-cols-2 gap-px bg-[var(--sv-line-soft)] lg:grid-cols-4">
        <Stat
          label="Contacts"
          value={o.total_contacts}
          note={plus(t.contacts_today, "today")}
          to="/groups"
        />
        <Stat
          label="Groups"
          value={o.total_groups}
          note={plus(t.groups_this_month, "this month")}
          to="/groups"
        />
        <Stat
          label="Messages"
          value={o.total_messages}
          note={plus(t.messages_today, "today")}
          to="/chat"
        />
        <Stat
          label="Active chats"
          value={o.active_chats}
          note={`${t.chat_active_percentage || 0}% of all chats`}
          to="/chat"
        />
      </div>
    </section>
  );
};

/* ---- ActivityChart ---- */
// Daily sent / delivered / read as lines, with a table view and series toggles.

const SERIES = [
  { key: "sent", label: "Sent", color: "var(--sv-sent)", hex: "#f47230" },
  {
    key: "delivered",
    label: "Delivered",
    color: "var(--sv-delivered)",
    hex: "#00b894",
  },
  { key: "read", label: "Read", color: "var(--sv-read)", hex: "#257de0" },
];

const ChartTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload;
  return (
    <div className="min-w-[180px] rounded-lg border border-[var(--sv-line)] bg-white px-3 py-2.5 text-sm shadow-[0_8px_24px_-12px_rgba(23,26,43,0.25)]">
      <p className="mb-1.5 font-semibold">{formatDayLong(label)}</p>
      {SERIES.map((s) => (
        <div
          key={s.key}
          className="flex items-center justify-between gap-6 py-0.5"
        >
          <span className="flex items-center gap-2 text-[var(--sv-ink-2)]">
            <span
              className="h-2 w-2 rounded-full"
              style={{ background: s.hex }}
            />
            {s.label}
          </span>
          <span className="sv-num font-medium">{nf.format(row[s.key])}</span>
        </div>
      ))}
      {row.delivered > 0 && (
        <p className="mt-1.5 border-t border-[var(--sv-line-soft)] pt-1.5 text-xs text-[var(--sv-ink-3)]">
          {pct(row.read, row.delivered)}% of delivered were read
        </p>
      )}
    </div>
  );
};

const ActivityChart = ({ data = [], rangeLabel }) => {
  const [hidden, setHidden] = useState({});
  const [view, setView] = useState("chart");

  const totals = useMemo(
    () =>
      data.reduce(
        (acc, r) => ({
          sent: acc.sent + r.sent,
          delivered: acc.delivered + r.delivered,
          read: acc.read + r.read,
        }),
        { sent: 0, delivered: 0, read: 0 },
      ),
    [data],
  );

  const busiest = useMemo(
    () =>
      data.reduce((best, r) => (r.sent > (best?.sent || 0) ? r : best), null),
    [data],
  );

  const empty =
    data.length === 0 || totals.sent + totals.delivered + totals.read === 0;

  return (
    <section className="sv-panel p-5 sm:p-7" aria-labelledby="activity-title">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 id="activity-title" className="text-base font-semibold">
            Daily activity
          </h2>
          <p className="mt-1 text-sm text-[var(--sv-ink-3)]">
            {busiest && busiest.sent > 0
              ? `Busiest day was ${formatDayLong(busiest.date)} with ${nf.format(busiest.sent)} sent`
              : rangeLabel}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Legend doubles as series toggles */}
          {SERIES.map((s) => {
            const off = hidden[s.key];
            return (
              <button
                key={s.key}
                type="button"
                aria-pressed={!off}
                onClick={() => setHidden((h) => ({ ...h, [s.key]: !h[s.key] }))}
                className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-sm transition-colors ${
                  off
                    ? "border-[var(--sv-line)] text-[var(--sv-ink-3)]"
                    : "border-[var(--sv-line)] bg-white text-[var(--sv-ink)]"
                }`}
              >
                <span
                  className="h-0.5 w-3.5 rounded-full"
                  style={{ background: off ? "#c9cdd9" : s.color }}
                />
                {s.label}
                <span className="sv-num text-[var(--sv-ink-3)]">
                  {nf.format(totals[s.key])}
                </span>
              </button>
            );
          })}

          <div
            className="ml-1 flex rounded-lg bg-[var(--sv-line-soft)] p-0.5"
            role="group"
            aria-label="View"
          >
            {["chart", "table"].map((v) => (
              <button
                key={v}
                type="button"
                aria-pressed={view === v}
                onClick={() => setView(v)}
                className={`rounded-md px-2.5 py-1 text-sm capitalize ${
                  view === v
                    ? "bg-white font-medium shadow-sm"
                    : "text-[var(--sv-ink-2)]"
                }`}
              >
                {v}
              </button>
            ))}
          </div>
        </div>
      </div>

      {empty ? (
        <div className="mt-6 flex h-[240px] items-center justify-center rounded-xl border border-dashed border-[var(--sv-line)] text-sm text-[var(--sv-ink-3)]">
          No message activity in this period.
        </div>
      ) : view === "chart" ? (
        <div className="mt-6 h-[300px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={data}
              margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
            >
              <CartesianGrid vertical={false} stroke="#eef0f5" />
              <XAxis
                dataKey="date"
                tickFormatter={formatDay}
                tick={{ fill: "#8389a0", fontSize: 12 }}
                axisLine={{ stroke: "#e4e6ee" }}
                tickLine={false}
                minTickGap={28}
                tickMargin={10}
              />
              <YAxis
                allowDecimals={false}
                tick={{ fill: "#8389a0", fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                width={48}
                tickFormatter={(v) => nf.format(v)}
              />
              <Tooltip
                content={<ChartTooltip />}
                cursor={{ stroke: "#c9cdd9", strokeWidth: 1 }}
              />
              {SERIES.map((s) =>
                hidden[s.key] ? null : (
                  <Line
                    key={s.key}
                    type="linear"
                    dataKey={s.key}
                    name={s.label}
                    stroke={s.hex}
                    strokeWidth={2}
                    dot={
                      data.length === 1
                        ? { r: 4, fill: s.hex, strokeWidth: 0 }
                        : false
                    }
                    activeDot={{ r: 5, strokeWidth: 2, stroke: "#fff" }}
                    isAnimationActive={false}
                  />
                ),
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="mt-6 max-h-[300px] overflow-auto rounded-xl border border-[var(--sv-line-soft)]">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-[#fafbfd] text-left text-[var(--sv-ink-2)]">
              <tr>
                <th className="px-4 py-2.5 font-medium">Date</th>
                {SERIES.map((s) => (
                  <th
                    key={s.key}
                    className="px-4 py-2.5 text-right font-medium"
                  >
                    {s.label}
                  </th>
                ))}
                <th className="px-4 py-2.5 text-right font-medium">
                  Read rate
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--sv-line-soft)]">
              {[...data].reverse().map((r) => (
                <tr key={r.date}>
                  <td className="px-4 py-2">{formatDayLong(r.date)}</td>
                  {SERIES.map((s) => (
                    <td key={s.key} className="sv-num px-4 py-2 text-right">
                      {nf.format(r[s.key])}
                    </td>
                  ))}
                  <td className="sv-num px-4 py-2 text-right text-[var(--sv-ink-2)]">
                    {r.delivered ? `${pct(r.read, r.delivered)}%` : "–"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};

/* ---- GroupsLeaderboard ---- */
// Groups ranked by how they perform: searchable, sortable, rows open the group.

const PAGE = 8;

const STATUS = {
  active: { label: "Active", color: "var(--sv-good)" },
  paused: { label: "Paused", color: "var(--sv-warn)" },
  completed: { label: "Completed", color: "var(--sv-ink-3)" },
};

const COLUMNS = [
  { key: "group_name", label: "Group", align: "left" },
  { key: "contact_count", label: "Contacts", align: "right" },
  { key: "message_count", label: "Messages", align: "right" },
  { key: "response_rate", label: "Reply rate", align: "left" },
  { key: "status", label: "Status", align: "left" },
];

const replyTone = (r) =>
  r >= 70 ? "var(--sv-good)" : r >= 40 ? "var(--sv-warn)" : "var(--sv-bad)";

const GroupsLeaderboard = ({ data }) => {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState({ key: "message_count", dir: "desc" });
  const [showAll, setShowAll] = useState(false);

  const groups = data?.groups || [];

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? groups.filter(
          (g) =>
            g.group_name?.toLowerCase().includes(q) ||
            g.description?.toLowerCase().includes(q),
        )
      : groups;
    const dir = sort.dir === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      const av = a[sort.key] ?? "";
      const bv = b[sort.key] ?? "";
      if (typeof av === "number" && typeof bv === "number")
        return (av - bv) * dir;
      return String(av).localeCompare(String(bv)) * dir;
    });
  }, [groups, query, sort]);

  const visible = showAll || query ? rows : rows.slice(0, PAGE);

  const toggleSort = (key) =>
    setSort((s) =>
      s.key === key
        ? { key, dir: s.dir === "asc" ? "desc" : "asc" }
        : {
            key,
            dir: key === "group_name" || key === "status" ? "asc" : "desc",
          },
    );

  const avgReply = groups.length
    ? Math.round(
        groups.reduce((s, g) => s + (g.response_rate || 0), 0) / groups.length,
      )
    : 0;

  return (
    <section
      className="sv-panel overflow-hidden"
      aria-labelledby="groups-title"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 pt-5 sm:px-7 sm:pt-6">
        <div>
          <h2 id="groups-title" className="text-base font-semibold">
            Groups
          </h2>
          <p className="mt-1 text-sm text-[var(--sv-ink-3)]">
            {groups.length
              ? `${groups.length} ${groups.length === 1 ? "group" : "groups"}, average reply rate ${avgReply}%`
              : "Groups you message will appear here"}
          </p>
        </div>
        {groups.length > 0 && (
          <label className="relative block w-full sm:w-64">
            <span className="sr-only">Search groups</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sv-ink-3)]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search groups"
              className="w-full rounded-lg border border-[var(--sv-line)] bg-white py-2 pl-9 pr-3 text-sm placeholder:text-[var(--sv-ink-3)] focus:border-[var(--sv-brand)] focus:outline-none"
            />
          </label>
        )}
      </div>

      {groups.length === 0 ? (
        <div className="m-5 rounded-xl border border-dashed border-[var(--sv-line)] px-6 py-10 text-center sm:m-7">
          <Users
            className="mx-auto h-6 w-6 text-[var(--sv-ink-3)]"
            aria-hidden
          />
          <p className="mt-3 font-medium">No groups yet</p>
          <p className="mt-1 text-sm text-[var(--sv-ink-3)]">
            Import contacts into a group to start messaging them.
          </p>
          <Link
            to="/createGroup"
            className="mt-4 inline-flex rounded-lg bg-[var(--sv-brand)] px-4 py-2 text-sm font-semibold text-white hover:opacity-90"
          >
            Create group
          </Link>
        </div>
      ) : (
        <>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-y border-[var(--sv-line-soft)] bg-[#fafbfd] text-[var(--sv-ink-2)]">
                  {COLUMNS.map((c) => {
                    const active = sort.key === c.key;
                    return (
                      <th
                        key={c.key}
                        scope="col"
                        aria-sort={
                          active
                            ? sort.dir === "asc"
                              ? "ascending"
                              : "descending"
                            : "none"
                        }
                        className={`px-5 py-2.5 font-medium first:pl-5 sm:first:pl-7 last:pr-5 sm:last:pr-7 ${
                          c.align === "right" ? "text-right" : "text-left"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => toggleSort(c.key)}
                          className={`inline-flex items-center gap-1 ${active ? "text-[var(--sv-ink)]" : ""}`}
                        >
                          {c.label}
                          {active &&
                            (sort.dir === "asc" ? (
                              <ArrowUp className="h-3.5 w-3.5" aria-hidden />
                            ) : (
                              <ArrowDown className="h-3.5 w-3.5" aria-hidden />
                            ))}
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--sv-line-soft)]">
                {visible.map((g) => {
                  const st = STATUS[g.status] || STATUS.active;
                  const rate = g.response_rate || 0;
                  return (
                    <tr
                      key={g.group_id}
                      onClick={() => navigate(`/dashboard/${g.group_id}`)}
                      className="cursor-pointer transition-colors hover:bg-[#fafbfd]"
                    >
                      <td className="max-w-[280px] py-3 pl-5 pr-5 sm:pl-7">
                        <Link
                          to={`/dashboard/${g.group_id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="block truncate font-medium text-[var(--sv-ink)] hover:text-[var(--sv-brand)]"
                        >
                          {g.group_name}
                        </Link>
                        {g.description && (
                          <p className="mt-0.5 truncate text-xs text-[var(--sv-ink-3)]">
                            {g.description}
                          </p>
                        )}
                      </td>
                      <td className="sv-num px-5 py-3 text-right">
                        {nf.format(g.contact_count || 0)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <span className="sv-num">
                          {nf.format(g.message_count || 0)}
                        </span>
                        <p
                          className="sv-num mt-0.5 text-xs text-[var(--sv-ink-3)]"
                          title="Messages you sent and replies received"
                        >
                          {nf.format(g.admin_messages || 0)} out,{" "}
                          {nf.format(g.user_messages || 0)} in
                        </p>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <div
                            className="h-1.5 w-24 overflow-hidden rounded-full bg-[var(--sv-line-soft)]"
                            title="Replies received per message sent. Can go above 100% when contacts reply more than once."
                          >
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${Math.min(rate, 100)}%`,
                                background: replyTone(rate),
                              }}
                            />
                          </div>
                          <span className="sv-num w-12 font-medium">
                            {rate}%
                          </span>
                        </div>
                      </td>
                      <td className="py-3 pl-5 pr-5 sm:pr-7">
                        <span className="inline-flex items-center gap-2 text-[var(--sv-ink-2)]">
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ background: st.color }}
                          />
                          {st.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
                {visible.length === 0 && (
                  <tr>
                    <td
                      colSpan={COLUMNS.length}
                      className="px-7 py-8 text-center text-[var(--sv-ink-3)]"
                    >
                      No groups match "{query}".
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {!query && rows.length > PAGE && (
            <div className="border-t border-[var(--sv-line-soft)] px-5 py-3 sm:px-7">
              <button
                type="button"
                onClick={() => setShowAll((v) => !v)}
                className="text-sm font-medium text-[var(--sv-brand)] hover:underline"
              >
                {showAll ? "Show fewer" : `Show all ${rows.length} groups`}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
};

/* ---- RangeControl ---- */
// Date range: quick presets plus a custom range.

const RangeControl = ({ preset, custom, onChange, disabled }) => {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(custom.from || "");
  const [to, setTo] = useState(custom.to || "");
  const boxRef = useRef(null);
  const today = toYMD(new Date());

  useEffect(() => {
    if (!open) return;
    const onDown = (e) =>
      boxRef.current && !boxRef.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const segBtn = (active) =>
    `whitespace-nowrap rounded-md px-3 py-1.5 text-sm transition-colors ${
      active
        ? "bg-white font-semibold text-[var(--sv-ink)] shadow-[0_1px_2px_rgba(23,26,43,0.12)]"
        : "text-[var(--sv-ink-2)] hover:text-[var(--sv-ink)]"
    }`;

  return (
    <div className="relative min-w-0" ref={boxRef}>
      <div
        className="flex max-w-full overflow-x-auto rounded-lg bg-[#e9ebf2] p-1"
        role="group"
        aria-label="Date range"
      >
        {RANGE_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            disabled={disabled}
            aria-pressed={preset === p.id}
            onClick={() => onChange(p.id)}
            className={segBtn(preset === p.id)}
          >
            {p.label}
          </button>
        ))}
        <button
          type="button"
          disabled={disabled}
          aria-pressed={preset === "custom"}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className={`${segBtn(preset === "custom")} inline-flex items-center gap-1.5`}
        >
          <CalendarDays className="h-3.5 w-3.5" aria-hidden />
          Custom
        </button>
      </div>

      {open && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!from || !to) return;
            onChange("custom", { from, to });
            setOpen(false);
          }}
          className="absolute right-0 z-20 mt-2 w-[300px] rounded-xl border border-[var(--sv-line)] bg-white p-4 shadow-[0_16px_40px_-16px_rgba(23,26,43,0.3)]"
        >
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs font-medium text-[var(--sv-ink-2)]">
              From
              <input
                type="date"
                value={from}
                max={to || today}
                onChange={(e) => setFrom(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--sv-line)] px-2 py-1.5 text-sm text-[var(--sv-ink)] focus:border-[var(--sv-brand)] focus:outline-none"
              />
            </label>
            <label className="text-xs font-medium text-[var(--sv-ink-2)]">
              To
              <input
                type="date"
                value={to}
                min={from || undefined}
                max={today}
                onChange={(e) => setTo(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[var(--sv-line)] px-2 py-1.5 text-sm text-[var(--sv-ink)] focus:border-[var(--sv-brand)] focus:outline-none"
              />
            </label>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg px-3 py-1.5 text-sm text-[var(--sv-ink-2)] hover:bg-[var(--sv-line-soft)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!from || !to}
              className="rounded-lg bg-[var(--sv-brand)] px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-40"
            >
              Show range
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

/* ================================ PAGE ============================== */
const REFRESH_MS = 60_000;

const getDisplayName = (user) => {
  if (!user) return "";
  if (user.given_name) return user.given_name;
  if (user.full_name) return user.full_name.split(" ")[0];
  if (user.email) return user.email.split("@")[0];
  return "";
};

const useNow = (everyMs) => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), everyMs);
    return () => clearInterval(id);
  }, [everyMs]);
  return now;
};

const agoLabel = (ts, now) => {
  if (!ts) return "";
  const s = Math.max(0, Math.round((now - ts) / 1000));
  if (s < 10) return "Updated just now";
  if (s < 60) return `Updated ${s}s ago`;
  const m = Math.round(s / 60);
  return `Updated ${m} min ago`;
};

const Skeleton = () => (
  <div className="space-y-5" aria-busy="true" aria-label="Loading analytics">
    <div className="sv-panel p-7">
      <div className="sv-skel h-4 w-40" />
      <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i}>
            <div className="sv-skel h-4 w-20" />
            <div className="sv-skel mt-3 h-10 w-32" />
            <div className="sv-skel mt-4 h-2 w-full" />
          </div>
        ))}
      </div>
    </div>
    <div className="sv-panel grid grid-cols-2 gap-6 p-6 lg:grid-cols-4">
      {[0, 1, 2, 3].map((i) => (
        <div key={i}>
          <div className="sv-skel h-3.5 w-20" />
          <div className="sv-skel mt-2.5 h-7 w-16" />
        </div>
      ))}
    </div>
    <div className="sv-panel p-7">
      <div className="sv-skel h-4 w-32" />
      <div className="sv-skel mt-6 h-[260px] w-full" />
    </div>
  </div>
);

const HomeDashboard = () => {
  const { isAuthenticated, user, getToken } = useKindeAuth();

  const [preset, setPreset] = useState("all");
  const [custom, setCustom] = useState({ from: "", to: "" });

  const [messageAnalytics, setMessageAnalytics] = useState(null);
  const [dashboardAnalytics, setDashboardAnalytics] = useState(null);
  const [status, setStatus] = useState("idle"); // idle | loading | refreshing | error
  const [error, setError] = useState("");
  const [updatedAt, setUpdatedAt] = useState(null);

  const inFlight = useRef(false);
  const requestId = useRef(0);
  const now = useNow(10_000);

  const { from, to } = useMemo(
    () => rangeFor(preset, custom),
    [preset, custom],
  );
  const rangeLabel = describeRange(preset, from, to);

  const load = useCallback(
    async ({ background = false } = {}) => {
      if (!user?.id) return;
      if (background && inFlight.current) return;
      inFlight.current = true;
      const myId = ++requestId.current;
      setStatus((s) =>
        background || s === "refreshing" ? "refreshing" : "loading",
      );

      const [msg, dash] = await Promise.allSettled([
        fetchMessageAnalytics(user.id, from || undefined, to || undefined),
        fetchDashboardAnalytics(user.id, from || undefined, to || undefined),
      ]);

      // A newer request (e.g. range changed) superseded this one.
      if (myId !== requestId.current) return;
      inFlight.current = false;

      if (msg.status === "fulfilled") setMessageAnalytics(msg.value.data);
      if (dash.status === "fulfilled") setDashboardAnalytics(dash.value.data);

      if (msg.status === "rejected" && dash.status === "rejected") {
        console.error("Analytics load failed", msg.reason, dash.reason);
        setError(
          "Couldn't load analytics. Check your connection and try again.",
        );
        setStatus("error");
        return;
      }
      setError(
        msg.status === "rejected" || dash.status === "rejected"
          ? "Some numbers couldn't be refreshed. Showing the last ones we have."
          : "",
      );
      setUpdatedAt(Date.now());
      setStatus("idle");
    },
    [user?.id, from, to],
  );

  // Initial load and whenever the range changes.
  useEffect(() => {
    if (!isAuthenticated) return;
    (async () => {
      await getToken();
      load({ background: Boolean(updatedAt) });
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, load]);

  // Live refresh: poll while visible, catch up when the tab comes back.
  useEffect(() => {
    if (!isAuthenticated) return;
    const tick = () =>
      document.visibilityState === "visible" && load({ background: true });
    const id = setInterval(tick, REFRESH_MS);
    const onVis = () => {
      if (
        document.visibilityState === "visible" &&
        updatedAt &&
        Date.now() - updatedAt > REFRESH_MS
      ) {
        load({ background: true });
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [isAuthenticated, load, updatedAt]);

  const handleRange = (id, range) => {
    if (id === "custom" && range) setCustom(range);
    setPreset(id);
  };

  const daily = useMemo(
    () => fillDailySeries(messageAnalytics?.daily_chart || [], from, to),
    [messageAnalytics, from, to],
  );

  const firstLoad = !updatedAt && status !== "error";
  const name = getDisplayName(user);
  const refreshing = status === "refreshing" || status === "loading";

  return (
    <>
      <SEO title="Dashboard" noindex />
      <style>{DASHBOARD_CSS}</style>

      <div className="sv-dash min-h-screen px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
        <div className="mx-auto max-w-[1200px] space-y-5">
          {/* Header */}
          <header className="flex flex-col gap-4 pb-1 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h1 className="text-[26px] font-semibold leading-tight tracking-[-0.02em] sm:text-[28px]">
                {greeting()}
                {name ? `, ${name}` : ""}
              </h1>
              <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[var(--sv-ink-2)]">
                <span>How your WhatsApp messages are doing</span>
                {updatedAt && (
                  <span
                    className="inline-flex items-center gap-2 text-[var(--sv-ink-3)]"
                    aria-live="polite"
                  >
                    <span
                      className="sv-live-dot h-2 w-2 rounded-full"
                      style={{
                        background: "var(--sv-good)",
                        color: "var(--sv-good)",
                      }}
                      aria-hidden
                    />
                    Live, {agoLabel(updatedAt, now).toLowerCase()}
                  </span>
                )}
              </p>
            </div>

            <div className="flex min-w-0 items-center gap-2">
              <RangeControl
                preset={preset}
                custom={custom}
                onChange={handleRange}
              />
              <button
                type="button"
                onClick={() => load({ background: true })}
                disabled={refreshing}
                className="inline-flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-lg border border-[var(--sv-line)] bg-white text-[var(--sv-ink-2)] hover:text-[var(--sv-ink)] disabled:opacity-60"
                aria-label="Refresh now"
                title="Refresh now"
              >
                <RefreshCw
                  className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
                />
              </button>
            </div>
          </header>

          {error && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#f3d2d2] bg-[#fdf3f3] px-4 py-3 text-sm text-[#8f2424]"
            >
              <span>{error}</span>
              <button
                type="button"
                onClick={() => load()}
                className="font-semibold underline underline-offset-2"
              >
                Try again
              </button>
            </div>
          )}

          {firstLoad ? (
            <Skeleton />
          ) : (
            <div
              className={`space-y-5 transition-opacity ${status === "loading" ? "opacity-60" : ""}`}
            >
              <DeliveryFunnel
                data={messageAnalytics?.overview}
                rangeLabel={rangeLabel}
              />
              <WorkspaceStats data={dashboardAnalytics?.overview} />
              <ActivityChart data={daily} rangeLabel={rangeLabel} />
              <GroupsLeaderboard
                data={dashboardAnalytics?.groups_performance}
              />
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default HomeDashboard;
