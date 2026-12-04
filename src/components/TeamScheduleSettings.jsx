// src/components/TeamScheduleSettings.jsx
//
// Team (Operations Assistant) – when the daily WhatsApp messages go out:
//   - Morning task list   (each team member's open tasks)
//   - Evening check-in    (asks for a work update, shows what is still open)
//   - Daily team summary  (to the owner's linked WhatsApp number)
// Each can be switched off or moved to another time. Times are India time.
//
// Renders nothing unless the Team feature is available AND switched on for
// this account, so other clients never see it. Self-contained, so it can be
// moved onto the Team page as is:
//   <TeamScheduleSettings />

import { useEffect, useMemo, useState } from "react";
import { CalendarClock, RefreshCw } from "lucide-react";
import {
  getTeamSettings,
  getTeamSchedule,
  updateTeamSchedule,
} from "../api/team";
import { showError, showSuccess } from "../utils/toast";

const ROWS = [
  {
    key: "morning",
    title: "Morning task list",
    description:
      "Each team member gets their open tasks for the day. People with no open tasks are skipped.",
  },
  {
    key: "evening",
    title: "Evening check-in",
    description:
      "Asks each team member with open tasks for a short work update. Skipped if they sent an update in the last 2 hours.",
  },
  {
    key: "summary",
    title: "Daily team summary",
    description:
      "You get a summary of tasks done, overdue tasks, blockers and who hasn't sent an update. Sent to your linked WhatsApp number.",
  },
];

const formatTime = (hhmm) => {
  const [h, m] = String(hhmm || "").split(":").map(Number);
  if (!Number.isFinite(h)) return "";
  const d = new Date();
  d.setHours(h, m || 0, 0, 0);
  return d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
};

const Toggle = ({ checked, onChange, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={() => onChange(!checked)}
    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition ${
      checked ? "bg-emerald-600" : "bg-slate-300"
    }`}
  >
    <span
      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
        checked ? "translate-x-5" : "translate-x-0.5"
      }`}
    />
  </button>
);

const TeamScheduleSettings = () => {
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(null); // last saved schedule
  const [form, setForm] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const s = await getTeamSettings();
        if (!s?.data?.available || !s?.data?.enabled) return; // stays hidden
        const r = await getTeamSchedule();
        if (cancelled) return;
        setSaved(r.data.schedule);
        setForm(r.data.schedule);
        setVisible(true);
      } catch {
        // Feature not available for this account (or older backend): hide.
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const dirty = useMemo(
    () => !!form && !!saved && JSON.stringify(form) !== JSON.stringify(saved),
    [form, saved],
  );

  const set = (field, value) => setForm((f) => ({ ...f, [field]: value }));

  const handleSave = async () => {
    try {
      setSaving(true);
      const payload = {};
      for (const { key } of ROWS) {
        payload[`${key}_time`] = form[`${key}_time`];
        payload[`${key}_enabled`] = form[`${key}_enabled`];
      }
      const r = await updateTeamSchedule(payload);
      setSaved(r.data.schedule);
      setForm(r.data.schedule);
      showSuccess("Daily message times saved.");
    } catch (error) {
      showError(error?.response?.data?.error || "Couldn't save the times. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (loading || !visible || !form) return null;

  return (
    <article className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-center gap-4">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-100">
          <CalendarClock className="h-6 w-6 text-emerald-600" />
        </div>
        <div>
          <h2 className="text-xl font-semibold text-gray-900">
            Team daily messages
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Choose when your team gets their WhatsApp task list and check-in,
            and when you get the daily summary. Times are India time (IST).
          </p>
        </div>
      </div>

      <div className="mt-5 divide-y divide-slate-100 rounded-2xl border border-slate-100">
        {ROWS.map(({ key, title, description }) => {
          const on = form[`${key}_enabled`];
          return (
            <div
              key={key}
              className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex items-start gap-3">
                <Toggle
                  checked={on}
                  label={`${title} on or off`}
                  onChange={(v) => set(`${key}_enabled`, v)}
                />
                <div>
                  <p className={`text-sm font-medium ${on ? "text-gray-900" : "text-gray-400"}`}>
                    {title}
                  </p>
                  <p className="mt-0.5 text-xs text-gray-500">{description}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 pl-14 sm:pl-0">
                <input
                  type="time"
                  value={form[`${key}_time`]}
                  disabled={!on}
                  onChange={(e) => set(`${key}_time`, e.target.value)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm text-gray-900 focus:border-emerald-500 focus:outline-none disabled:bg-slate-50 disabled:text-gray-400"
                />
                <span className="w-20 text-xs text-gray-500">
                  {on ? formatTime(form[`${key}_time`]) : "Off"}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      <p className="mt-3 text-xs text-gray-500">
        Messages go out within a few minutes of the time you set. A change
        applies from the next day if today's message has already been sent.
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={handleSave}
          disabled={!dirty || saving}
          className="inline-flex items-center gap-2 rounded-2xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? <RefreshCw className="h-4 w-4 animate-spin" /> : null}
          {saving ? "Saving..." : "Save times"}
        </button>
        {dirty && !saving ? (
          <button
            type="button"
            onClick={() => setForm(saved)}
            className="rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Undo changes
          </button>
        ) : null}
      </div>
    </article>
  );
};

export default TeamScheduleSettings;
