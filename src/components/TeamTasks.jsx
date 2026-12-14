// src/components/TeamTasks.jsx
//
// Team (Operations Assistant), Phase 5: the "Tasks" tab on the Team page.
// A read-only view of the tasks given and finished on WhatsApp, with filters
// for status, person and day. Tasks are created and updated by chatting with
// the assistant. Photo proof sent for a task can be viewed (and deleted) here.

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CalendarDays,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Loader2,
  RefreshCw,
  X,
} from "lucide-react";
import { listTeamTasks } from "../api/ops";
import TaskPhotos from "./TaskPhotos";

const STATUS_TABS = [
  { key: "open", label: "Open" },
  { key: "overdue", label: "Overdue" },
  { key: "done", label: "Done" },
  { key: "cancelled", label: "Cancelled" },
  { key: "all", label: "All" },
];

const STATUS_BADGE = {
  open: { label: "Open", cls: "bg-sky-50 text-sky-700 border-sky-100" },
  in_progress: {
    label: "In progress",
    cls: "bg-indigo-50 text-indigo-700 border-indigo-100",
  },
  done: {
    label: "Done",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-100",
  },
  cancelled: {
    label: "Cancelled",
    cls: "bg-slate-100 text-slate-500 border-slate-200",
  },
};

const errMsg = (err, fallback) => err?.response?.data?.error || fallback;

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

function SummaryCard({ icon: Icon, label, value, tone, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-3 rounded-2xl border bg-white p-4 text-left shadow-sm transition hover:border-indigo-300 ${
        active ? "border-indigo-400 ring-1 ring-indigo-200" : "border-gray-200"
      }`}
    >
      <div
        className={`flex h-10 w-10 items-center justify-center rounded-xl ${tone.bg}`}
      >
        <Icon className={`h-5 w-5 ${tone.fg}`} />
      </div>
      <div>
        <p className="text-2xl font-bold text-slate-900">{value}</p>
        <p className="text-xs text-slate-500">{label}</p>
      </div>
    </button>
  );
}

export default function TeamTasks() {
  const [filters, setFilters] = useState({
    status: "open",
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
  const today = new Date().toLocaleDateString("en-CA", {
    timeZone: tz || "Asia/Kolkata",
  });
  const filtered = filters.staff_id || filters.day;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <SummaryCard
          icon={ClipboardList}
          label="Open tasks"
          value={summary.open}
          tone={{ bg: "bg-sky-50", fg: "text-sky-600" }}
          active={filters.status === "open" && !filtered}
          onClick={() => {
            setPage(1);
            setFilters({ status: "open", staff_id: "", day: "" });
          }}
        />
        <SummaryCard
          icon={AlertTriangle}
          label="Overdue"
          value={summary.overdue}
          tone={{ bg: "bg-rose-50", fg: "text-rose-600" }}
          active={filters.status === "overdue" && !filtered}
          onClick={() => {
            setPage(1);
            setFilters({ status: "overdue", staff_id: "", day: "" });
          }}
        />
        <SummaryCard
          icon={CheckCircle2}
          label="Done today"
          value={summary.done_today}
          tone={{ bg: "bg-emerald-50", fg: "text-emerald-600" }}
          active={
            filters.status === "done" &&
            filters.day === today &&
            !filters.staff_id
          }
          onClick={() => {
            setPage(1);
            setFilters({ status: "done", staff_id: "", day: today });
          }}
        />
      </div>

      <div className="rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-gray-100 p-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {STATUS_TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setFilter("status", t.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  filters.status === t.key
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={filters.staff_id}
              onChange={(e) => setFilter("staff_id", e.target.value)}
              aria-label="Filter by person"
              className="rounded-lg border border-gray-300 px-2 py-1.5 text-xs text-slate-700"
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
                className="rounded-lg border border-gray-300 px-2 py-1 text-xs text-slate-700"
              />
              {filters.day && (
                <button
                  type="button"
                  onClick={() => setFilter("day", "")}
                  aria-label="Clear day"
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={load}
              disabled={loading}
              aria-label="Refresh"
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
              />
            </button>
          </div>
        </div>

        {filters.day && (
          <p className="flex items-center gap-1.5 border-b border-gray-100 bg-slate-50 px-4 py-2 text-xs text-slate-500">
            <CalendarDays className="h-3.5 w-3.5" />
            Showing tasks due or finished on this day.
          </p>
        )}

        {loading && !data ? (
          <div className="flex justify-center p-10">
            <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
          </div>
        ) : error ? (
          <div className="p-6 text-sm text-rose-600">
            {error}{" "}
            <button
              type="button"
              onClick={load}
              className="font-medium underline"
            >
              Try again
            </button>
          </div>
        ) : !data?.tasks?.length ? (
          <div className="p-10 text-center">
            <ClipboardList className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mt-2 text-sm text-slate-600">No tasks here.</p>
            <p className="mt-1 text-xs text-slate-400">
              Give work on WhatsApp, for example "Ravi ko bolo kal tak invoice
              bhej de".
            </p>
          </div>
        ) : (
          <ul
            className={`divide-y divide-gray-100 ${loading ? "opacity-60" : ""}`}
          >
            {data.tasks.map((t) => {
              const badge = STATUS_BADGE[t.status] || STATUS_BADGE.open;
              const due = formatWhen(t.due_at, tz);
              const finished = formatWhen(t.completed_at, tz);
              return (
                <li key={t.task_id} className="px-4 py-3.5 sm:px-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm font-medium ${
                          t.status === "cancelled"
                            ? "text-slate-400 line-through"
                            : "text-slate-900"
                        }`}
                      >
                        {t.priority === "high" && (
                          <span className="mr-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-700">
                            High
                          </span>
                        )}
                        {t.title}
                      </p>
                      {t.details && (
                        <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">
                          {t.details}
                        </p>
                      )}
                      <p className="mt-1 text-xs text-slate-500">
                        <span className="font-medium text-slate-700">
                          {t.assigned_to?.name || "Someone"}
                          {t.assigned_to?.removed ? " (removed)" : ""}
                        </span>
                        {" · given by "}
                        {t.created_by}
                        {" · "}
                        {formatWhen(t.created_at, tz)}
                      </p>
                      {(t.proof_required || t.photo_count > 0) && (
                        <button
                          type="button"
                          onClick={() => setPhotoTask(t)}
                          className={`mt-1.5 inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-xs font-medium transition ${
                            t.photo_count > 0
                              ? "border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                              : "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
                          }`}
                        >
                          <Camera className="h-3.5 w-3.5" />
                          {t.photo_count > 0
                            ? `View photo${t.photo_count > 1 ? `s (${t.photo_count})` : ""}`
                            : "Photo needed"}
                        </button>
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                          t.overdue
                            ? "border-rose-100 bg-rose-50 text-rose-700"
                            : badge.cls
                        }`}
                      >
                        {t.overdue ? "Overdue" : badge.label}
                      </span>
                      {t.status === "done" && finished ? (
                        <span className="text-xs text-emerald-700">
                          Done {finished}
                        </span>
                      ) : due ? (
                        <span
                          className={`text-xs ${t.overdue ? "text-rose-600" : "text-slate-500"}`}
                        >
                          Due {due}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">
                          No due date
                        </span>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {data && data.total > data.page_size && (
          <div className="flex items-center justify-between border-t border-gray-100 px-4 py-3 text-xs text-slate-600">
            <span>
              {data.total} tasks · page {data.page} of {totalPages}
            </span>
            <div className="flex gap-1">
              <button
                type="button"
                disabled={page <= 1 || loading}
                onClick={() => setPage((p) => p - 1)}
                aria-label="Previous page"
                className="rounded-lg border border-gray-200 p-1.5 hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={page >= totalPages || loading}
                onClick={() => setPage((p) => p + 1)}
                aria-label="Next page"
                className="rounded-lg border border-gray-200 p-1.5 hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      <p className="text-xs text-slate-500">
        Tasks are given and updated on WhatsApp. This list is for viewing only.
        Photos sent as proof are kept for 30 days.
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
