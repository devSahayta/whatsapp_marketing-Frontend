// src/components/team/TeamTasks.jsx
//
// Team (Operations Assistant), Phase 5: the "Tasks" tab on the Team page.
// A read-only view of the tasks given and finished on WhatsApp, with filters
// for status, person and day. Open work is grouped as Late, Due today, Later
// and No due date, so problems show first. Tasks are created and updated by
// chatting with the assistant. Photo proof sent for a task can be viewed (and
// deleted) here.
// initialStatus: the filter to open with ("open" by default; the Today
// banner's "See late work" opens it with "overdue").

import { useCallback, useEffect, useState } from "react";
import {
  CalendarDays,
  Camera,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Loader2,
  RefreshCw,
  X,
} from "lucide-react";
import { listTeamTasks } from "../../api/ops";
import TaskPhotos from "./TaskPhotos";
import { initials } from "./teamUi";

const STATUS_TABS = [
  { key: "open", label: "Open", count: "open" },
  { key: "overdue", label: "Late", count: "overdue" },
  { key: "done", label: "Done" },
  { key: "cancelled", label: "Cancelled" },
  { key: "all", label: "All" },
];

const errMsg = (err, fallback) => err?.response?.data?.error || fallback;

const localDay = (iso, tz) =>
  new Date(iso).toLocaleDateString("en-CA", { timeZone: tz || "Asia/Kolkata" });

function formatWhen(iso, tz) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const opts = { timeZone: tz || "Asia/Kolkata" };
  const day = (x) => x.toLocaleDateString("en-CA", opts);
  const time = d.toLocaleTimeString("en-IN", {
    ...opts,
    hour: "numeric",
    minute: "2-digit",
  });
  const now = new Date();
  const dDay = day(d);
  if (dDay === day(now)) return `Today, ${time}`;
  if (dDay === day(new Date(now.getTime() + 86400000)))
    return `Tomorrow, ${time}`;
  if (dDay === day(new Date(now.getTime() - 86400000)))
    return `Yesterday, ${time}`;
  const date = d.toLocaleDateString("en-IN", {
    ...opts,
    day: "numeric",
    month: "short",
  });
  return `${date}, ${time}`;
}

/** Open work in groups, problems first. Other filters: one plain list. */
function groupTasks(tasks, status, tz) {
  if (status !== "open" && status !== "overdue") return [{ key: "all", tasks }];
  const today = localDay(new Date().toISOString(), tz);
  const groups = [
    { key: "late", title: "Late", tone: "text-rose-700", tasks: [] },
    { key: "today", title: "Due today", tone: "text-slate-900", tasks: [] },
    { key: "later", title: "Later", tone: "text-slate-900", tasks: [] },
    { key: "none", title: "No due date", tone: "text-slate-900", tasks: [] },
  ];
  const by = Object.fromEntries(groups.map((g) => [g.key, g]));
  for (const t of tasks) {
    if (t.overdue) by.late.tasks.push(t);
    else if (!t.due_at) by.none.tasks.push(t);
    else if (localDay(t.due_at, tz) === today) by.today.tasks.push(t);
    else by.later.tasks.push(t);
  }
  return groups.filter((g) => g.tasks.length);
}

function TaskRow({ t, tz, onPhotos }) {
  const done = t.status === "done";
  const cancelled = t.status === "cancelled";
  const due = formatWhen(t.due_at, tz);
  const finished = formatWhen(t.completed_at, tz);
  return (
    <li className="flex flex-wrap items-start gap-x-4 gap-y-2 px-5 py-3.5">
      <span
        aria-hidden="true"
        className={`mt-0.5 h-[18px] w-[18px] shrink-0 rounded-full border-[1.5px] ${
          done
            ? "border-blue-600 bg-blue-600"
            : t.overdue
              ? "border-rose-600"
              : "border-slate-400"
        }`}
      />
      <div className="min-w-0 flex-1 basis-60">
        <p
          className={`mb-0 text-sm ${
            done || cancelled
              ? "text-slate-500 line-through"
              : "font-medium text-slate-900"
          }`}
        >
          {t.priority === "high" && !done && !cancelled && (
            <span className="mr-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs font-semibold text-amber-800 no-underline">
              High
            </span>
          )}
          {t.title}
        </p>
        {t.details && (
          <p className="mb-0 mt-0.5 line-clamp-2 text-sm text-slate-500">
            {t.details}
          </p>
        )}
        <p className="mb-0 mt-0.5 text-xs text-slate-500">
          Given by {t.created_by === "You" ? "you" : t.created_by},{" "}
          {formatWhen(t.created_at, tz)}
          {cancelled ? ". Cancelled" : ""}
        </p>
        {(t.proof_required || t.photo_count > 0) && (
          <button
            type="button"
            onClick={() => onPhotos(t)}
            className={`mt-1.5 inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium transition ${
              t.photo_count > 0
                ? "border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100"
                : "border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100"
            }`}
          >
            <Camera className="h-3.5 w-3.5" />
            {t.photo_count > 0
              ? `View photo${t.photo_count > 1 ? `s (${t.photo_count})` : ""}`
              : "Photo needed"}
          </button>
        )}
      </div>
      <span className="inline-flex items-center gap-2 text-sm text-slate-700">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-50 text-[11px] font-semibold text-blue-700">
          {initials(t.assigned_to?.name)}
        </span>
        {t.assigned_to?.name || "Someone"}
        {t.assigned_to?.removed ? " (removed)" : ""}
      </span>
      <span
        className={`w-36 text-right text-sm tabular-nums ${
          t.overdue ? "text-rose-700" : "text-slate-500"
        }`}
      >
        {done && finished ? `Done ${finished}` : due ? due : "No due date"}
      </span>
    </li>
  );
}

export default function TeamTasks({ initialStatus = "open" }) {
  const [filters, setFilters] = useState({
    status: STATUS_TABS.some((s) => s.key === initialStatus)
      ? initialStatus
      : "open",
    staff_id: "",
    day: "",
  });
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [photoTask, setPhotoTask] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = { status: filters.status, page };
      if (filters.staff_id) params.staff_id = filters.staff_id;
      if (filters.day) params.day = filters.day;
      const r = await listTeamTasks(params);
      setData(r.data);
    } catch (err) {
      setError(errMsg(err, "Couldn't load the tasks. Please try again."));
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    load();
  }, [load]);

  const setFilter = (field, value) => {
    setPage(1);
    setFilters((f) => ({ ...f, [field]: value }));
  };

  const summary = data?.summary || { open: 0, overdue: 0, done_today: 0 };
  const tz = data?.timezone;
  const totalPages = data
    ? Math.max(1, Math.ceil(data.total / data.page_size))
    : 1;
  const groups = data?.tasks?.length
    ? groupTasks(data.tasks, filters.status, tz)
    : [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          role="tablist"
          aria-label="Which tasks"
          className="flex w-fit flex-wrap overflow-hidden rounded-lg border border-slate-300 bg-white"
        >
          {STATUS_TABS.map((t) => {
            const on = filters.status === t.key;
            const n = t.count ? summary[t.count] : null;
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setFilter("status", t.key)}
                className={`h-9 px-3.5 text-sm transition ${
                  on
                    ? "bg-blue-600 font-semibold text-white"
                    : "font-medium text-slate-700 hover:bg-slate-50"
                }`}
              >
                {t.label}
                {n ? (
                  <span className="ml-1.5 tabular-nums opacity-90">{n}</span>
                ) : null}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filters.staff_id}
            onChange={(e) => setFilter("staff_id", e.target.value)}
            aria-label="Filter by person"
            className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-700"
          >
            <option value="">Everyone</option>
            {(data?.people || []).map((p) => (
              <option key={p.staff_id} value={p.staff_id}>
                {p.name}
                {p.removed ? " (removed)" : ""}
              </option>
            ))}
          </select>
          <div className="flex items-center gap-1">
            <input
              type="date"
              value={filters.day}
              onChange={(e) => setFilter("day", e.target.value)}
              aria-label="Filter by day"
              className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-sm text-slate-700"
            />
            {filters.day && (
              <button
                type="button"
                onClick={() => setFilter("day", "")}
                aria-label="Clear day"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={load}
            disabled={loading}
            aria-label="Refresh"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {filters.day && (
        <p className="mb-0 flex items-center gap-1.5 text-sm text-slate-600">
          <CalendarDays className="h-4 w-4" />
          Showing tasks due or finished on this day.
        </p>
      )}

      {loading && !data ? (
        <div className="flex justify-center rounded-xl border border-slate-200 bg-white p-10">
          <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
        </div>
      ) : error ? (
        <div className="rounded-xl border border-rose-200 bg-white p-6 text-sm text-rose-700">
          {error}{" "}
          <button
            type="button"
            onClick={load}
            className="font-medium underline"
          >
            Try again
          </button>
        </div>
      ) : !groups.length ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <ClipboardList className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mb-0 mt-2 text-sm font-medium text-slate-900">
            No tasks here.
          </p>
          <p className="mb-0 mt-1 text-sm text-slate-600">
            Give work on WhatsApp, for example "Ravi ko bolo kal tak invoice
            bhej de".
          </p>
        </div>
      ) : (
        <div className={`space-y-5 ${loading ? "opacity-60" : ""}`}>
          {groups.map((g) => (
            <section key={g.key} className="space-y-2">
              {g.title && (
                <h2
                  className={`text-[inherit] text-sm font-semibold ${g.tone}`}
                >
                  {g.title}{" "}
                  <span className="font-normal tabular-nums text-slate-500">
                    {g.tasks.length}
                  </span>
                </h2>
              )}
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                {g.tasks.map((t) => (
                  <TaskRow
                    key={t.task_id}
                    t={t}
                    tz={tz}
                    onPhotos={setPhotoTask}
                  />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {data && data.total > data.page_size && (
        <div className="flex items-center justify-between text-sm text-slate-600">
          <span>
            {data.total} tasks, page {data.page} of {totalPages}
          </span>
          <div className="flex gap-1">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => p - 1)}
              aria-label="Previous page"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => p + 1)}
              aria-label="Next page"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <p className="mb-0 text-sm text-slate-600">
        Tasks are given and closed on WhatsApp. To change one, message the
        assistant. Photos sent as proof are kept for 30 days.
      </p>

      {photoTask && (
        <TaskPhotos
          task={photoTask}
          timezone={tz}
          onClose={() => setPhotoTask(null)}
          onChanged={load}
        />
      )}
    </div>
  );
}
