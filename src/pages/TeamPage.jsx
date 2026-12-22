// src/pages/TeamPage.jsx
//
// Team (Operations Assistant), Phase 1: the owner adds team members, shares
// each person's invite link, and sees who has joined and agreed. Only shown to
// accounts on the beta list (see /api/ops/settings).
// Phase 5: a "Tasks" tab shows the team's tasks (read-only, TeamTasks).
// The open tab is kept in the URL (?tab=tasks) so it can be linked to.
// "How it works" (TeamGuide) explains the feature to the owner, and is also
// shown under the switch while the feature is still off.
// Phase 7: a "Scheme" tab (TeamScheme: gold scheme members, instalments and
// daily rates).
// Phase 6: a "Settings" tab (TeamSettings: business profile, features, daily
// message times, message limits). The daily message times moved there from
// this tab. Each member has a "Limits" button for their own quiet hours and
// daily message limit (empty = the business's limits).
import React, { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  BookOpen,
  Check,
  ClipboardCopy,
  ClipboardList,
  Coins,
  Loader2,
  MessageCircle,
  RefreshCw,
  Settings as SettingsIcon,
  SlidersHorizontal,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  addTeamMember,
  getOpsSettings,
  listTeam,
  removeTeamMember,
  resendTeamInvite,
  setOpsEnabled,
  updateTeamMember,
} from "../api/ops";
import { showError, showSuccess } from "../utils/toast";
import TeamSettings from "../components/TeamSettings";
import TeamTasks from "../components/TeamTasks";
import TeamGuide from "../components/TeamGuide";
import TeamScheme from "../components/TeamScheme";

const TABS = [
  { key: "members", label: "Team members", icon: Users },
  { key: "tasks", label: "Tasks", icon: ClipboardList },
  { key: "scheme", label: "Scheme", icon: Coins },
  { key: "settings", label: "Settings", icon: SettingsIcon },
  { key: "guide", label: "How it works", icon: BookOpen },
];

const errMsg = (err, fallback) =>
  err?.response?.data?.error || err?.message || fallback;

const STATUS = {
  invited: {
    label: "Waiting to join",
    cls: "bg-amber-50 text-amber-700 border-amber-100",
  },
  active: {
    label: "Joined",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-100",
  },
};

function CopyButton({ text, label = "Copy" }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      showError("Couldn't copy. Please select the text and copy it.");
    }
  };
  return (
    <button
      type="button"
      onClick={copy}
      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
        copied
          ? "bg-emerald-100 text-emerald-700"
          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
      }`}
    >
      {copied ? (
        <Check className="h-3.5 w-3.5" />
      ) : (
        <ClipboardCopy className="h-3.5 w-3.5" />
      )}
      {copied ? "Copied!" : label}
    </button>
  );
}

function InviteBox({ name, phone, invite, onClose }) {
  // Opens a WhatsApp chat with this person with the invite already typed,
  // so the owner only has to press Send.
  const sendUrl = `https://wa.me/${phone}?text=${encodeURIComponent(invite.share_text)}`;
  const steps = [
    `Press the green button and send the message to ${name}.`,
    `${name} taps the link in it. WhatsApp opens with a message already typed. They just press Send.`,
    `${name} gets a question and replies YES. This page then shows "Joined".`,
  ];
  return (
    <div className="rounded-2xl border border-indigo-200 bg-indigo-50 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-base font-semibold text-indigo-900">
            Invite {name} to join
          </p>
          <p className="mt-0.5 text-xs text-indigo-700">
            The link works only from +{phone} and lasts{" "}
            {invite.expires_in_hours} hours.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="rounded-lg p-1 text-indigo-500 hover:bg-indigo-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <ol className="mt-4 space-y-2">
        {steps.map((s, i) => (
          <li key={i} className="flex items-start gap-3 text-sm text-slate-700">
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-semibold text-white">
              {i + 1}
            </span>
            <span>{s}</span>
          </li>
        ))}
      </ol>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <a
          href={sendUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          <MessageCircle className="h-4 w-4" />
          Send invite on WhatsApp
        </a>
        <CopyButton text={invite.share_text} label="Copy message" />
        {invite.wa_me_link && (
          <CopyButton text={invite.wa_me_link} label="Copy link only" />
        )}
      </div>

      <details className="mt-3">
        <summary className="cursor-pointer text-xs font-medium text-indigo-700">
          See the message they will get
        </summary>
        <p className="mt-2 whitespace-pre-line break-words rounded-xl bg-white p-3 text-sm text-slate-700">
          {invite.share_text}
        </p>
      </details>
    </div>
  );
}

// A member's own limits. Empty = the business's limits (Settings tab).
const hhmm = (t) => (t ? String(t).slice(0, 5) : "");
function quietModeOf(m) {
  if (!m.quiet_start && !m.quiet_end) return "default";
  if (hhmm(m.quiet_start) === hhmm(m.quiet_end)) return "off";
  return "custom";
}

function MemberLimits({ member, onSaved, onClose }) {
  const [form, setForm] = useState(() => ({
    cap: member.daily_msg_cap ?? "",
    quiet_mode: quietModeOf(member),
    quiet_start:
      quietModeOf(member) === "custom" ? hhmm(member.quiet_start) : "21:00",
    quiet_end:
      quietModeOf(member) === "custom" ? hhmm(member.quiet_end) : "08:00",
  }));
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const patch = {
        daily_msg_cap: form.cap === "" ? null : Number(form.cap),
        quiet_mode: form.quiet_mode,
      };
      if (form.quiet_mode === "custom") {
        patch.quiet_start = form.quiet_start;
        patch.quiet_end = form.quiet_end;
      }
      await updateTeamMember(member.staff_id, patch);
      showSuccess(`Limits saved for ${member.name}.`);
      await onSaved();
      onClose();
    } catch (err) {
      showError(errMsg(err, "Couldn't save the limits."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full rounded-xl border border-slate-200 bg-slate-50 p-4">
      <p className="text-sm font-semibold text-slate-800">
        Message limits for {member.name}
      </p>
      <p className="mt-0.5 text-xs text-slate-500">
        Leave as "Same as business" to use the limits on the Settings tab.
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-medium text-slate-700">
          Quiet hours
          <select
            value={form.quiet_mode}
            onChange={(e) => setForm({ ...form, quiet_mode: e.target.value })}
            className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-sm font-normal"
          >
            <option value="default">Same as business</option>
            <option value="custom">Own quiet hours</option>
            <option value="off">No quiet hours</option>
          </select>
          {form.quiet_mode === "custom" && (
            <span className="mt-2 flex items-center gap-2">
              <input
                type="time"
                value={form.quiet_start}
                onChange={(e) =>
                  setForm({ ...form, quiet_start: e.target.value })
                }
                className="rounded-lg border border-gray-300 bg-white px-2 py-1 text-sm font-normal"
              />
              <span className="font-normal text-slate-500">to</span>
              <input
                type="time"
                value={form.quiet_end}
                onChange={(e) =>
                  setForm({ ...form, quiet_end: e.target.value })
                }
                className="rounded-lg border border-gray-300 bg-white px-2 py-1 text-sm font-normal"
              />
            </span>
          )}
        </label>
        <label className="text-xs font-medium text-slate-700">
          Daily message limit
          <input
            type="number"
            min={1}
            max={100}
            value={form.cap}
            placeholder="Same as business"
            onChange={(e) => setForm({ ...form, cap: e.target.value })}
            className="mt-1 w-full rounded-lg border border-gray-300 bg-white px-2 py-1.5 text-sm font-normal"
          />
        </label>
      </div>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          Save
        </button>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

const limitsLabel = (m) => {
  const parts = [];
  if (m.daily_msg_cap) parts.push(`${m.daily_msg_cap}/day`);
  const q = quietModeOf(m);
  if (q === "off") parts.push("no quiet hours");
  if (q === "custom")
    parts.push(`quiet ${hhmm(m.quiet_start)}-${hhmm(m.quiet_end)}`);
  return parts.join(", ");
};

export default function TeamPage() {
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState(null); // { available, enabled }
  const [staff, setStaff] = useState([]);
  const [form, setForm] = useState({ name: "", phone: "", role: "staff" });
  const [saving, setSaving] = useState(false);
  const [invite, setInvite] = useState(null); // { name, invite }
  const [busyId, setBusyId] = useState(null);
  const [limitsFor, setLimitsFor] = useState(null); // staff_id being edited
  const [searchParams, setSearchParams] = useSearchParams();
  const tab = TABS.some((t) => t.key === searchParams.get("tab"))
    ? searchParams.get("tab")
    : "members";
  const openTab = (key) =>
    setSearchParams(key === "members" ? {} : { tab: key }, { replace: true });

  const loadTeam = useCallback(async () => {
    try {
      const { data } = await listTeam();
      setStaff(data.staff || []);
    } catch (err) {
      showError(errMsg(err, "Couldn't load your team."));
    }
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { data } = await getOpsSettings();
        if (!alive) return;
        setSettings(data);
        if (data.available && data.enabled) await loadTeam();
      } catch (err) {
        if (alive) setSettings({ available: false, enabled: false });
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [loadTeam]);

  // While someone hasn't joined yet, check again every 8 seconds so the page
  // flips to "Joined" by itself once they reply YES.
  const waiting = staff.some((m) => m.status === "invited");
  useEffect(() => {
    if (!waiting || !settings?.enabled) return undefined;
    const id = setInterval(() => {
      if (document.visibilityState === "visible") loadTeam();
    }, 8000);
    return () => clearInterval(id);
  }, [waiting, settings?.enabled, loadTeam]);

  const toggleEnabled = async (enabled) => {
    try {
      await setOpsEnabled(enabled);
      setSettings((s) => ({ ...s, enabled }));
      if (enabled) await loadTeam();
      showSuccess(enabled ? "Team feature is on." : "Team feature is off.");
    } catch (err) {
      showError(errMsg(err, "Couldn't change this setting."));
    }
  };

  const onAdd = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const { data } = await addTeamMember(form);
      setInvite({
        name: data.staff.name,
        phone: data.staff.phone,
        invite: data.invite,
      });
      setForm({ name: "", phone: "", role: "staff" });
      await loadTeam();
    } catch (err) {
      showError(errMsg(err, "Couldn't add this person."));
    } finally {
      setSaving(false);
    }
  };

  const onResend = async (member) => {
    setBusyId(member.staff_id);
    try {
      const { data } = await resendTeamInvite(member.staff_id);
      setInvite({
        name: member.name,
        phone: member.phone,
        invite: data.invite,
      });
    } catch (err) {
      showError(errMsg(err, "Couldn't create a new invite."));
    } finally {
      setBusyId(null);
    }
  };

  const onRole = async (member, role) => {
    setBusyId(member.staff_id);
    try {
      await updateTeamMember(member.staff_id, { role });
      await loadTeam();
    } catch (err) {
      showError(errMsg(err, "Couldn't change the role."));
    } finally {
      setBusyId(null);
    }
  };

  const onRemove = async (member) => {
    if (
      !window.confirm(
        `Remove ${member.name} from your team? They will stop getting messages.`,
      )
    )
      return;
    setBusyId(member.staff_id);
    try {
      await removeTeamMember(member.staff_id);
      if (invite?.name === member.name) setInvite(null);
      await loadTeam();
      showSuccess(`${member.name} was removed.`);
    } catch (err) {
      showError(errMsg(err, "Couldn't remove this person."));
    } finally {
      setBusyId(null);
    }
  };

  const shell = (children) => (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50 px-4 py-8">
      <div className="mx-auto max-w-4xl space-y-6">{children}</div>
    </div>
  );

  if (loading) {
    return shell(
      <div className="flex items-center justify-center rounded-3xl border border-gray-200 bg-white p-12 shadow-sm">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
      </div>,
    );
  }

  if (!settings?.available) {
    return shell(
      <div className="rounded-3xl border border-gray-200 bg-white p-8 text-center shadow-sm">
        <Users className="mx-auto h-8 w-8 text-slate-400" />
        <h1 className="mt-3 text-lg font-semibold text-slate-900">Team</h1>
        <p className="mt-1 text-sm text-slate-600">
          This feature isn't available for your account yet.
        </p>
      </div>,
    );
  }

  return shell(
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
            <Users className="h-6 w-6 text-indigo-600" /> Team
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Add your team members. They join from their own WhatsApp number.
          </p>
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
          <input
            type="checkbox"
            checked={!!settings.enabled}
            onChange={(e) => toggleEnabled(e.target.checked)}
            className="h-4 w-4 accent-indigo-600"
          />
          Team feature on
        </label>
      </div>

      {!settings.enabled ? (
        <>
          <div className="rounded-2xl border border-gray-200 bg-white p-6 text-sm text-slate-600 shadow-sm">
            Switch on the Team feature above to add people. Here is how it
            works:
          </div>
          <TeamGuide />
        </>
      ) : (
        <>
          <div
            role="tablist"
            className="flex gap-1 rounded-2xl border border-gray-200 bg-white p-1 shadow-sm"
          >
            {TABS.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                onClick={() => openTab(key)}
                className={`flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-2 py-2 text-xs font-medium transition sm:gap-2 sm:px-4 sm:text-sm ${
                  tab === key
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            ))}
          </div>

          {tab === "tasks" ? (
            <TeamTasks />
          ) : tab === "scheme" ? (
            <TeamScheme />
          ) : tab === "settings" ? (
            <TeamSettings />
          ) : tab === "guide" ? (
            <TeamGuide />
          ) : (
            <>
              {invite && (
                <InviteBox
                  name={invite.name}
                  phone={invite.phone}
                  invite={invite.invite}
                  onClose={() => setInvite(null)}
                />
              )}

              <form
                onSubmit={onAdd}
                className="grid gap-3 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:grid-cols-[1fr_1fr_auto_auto]"
              >
                <input
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Name"
                  maxLength={80}
                  required
                  className="rounded-xl border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
                <input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="WhatsApp number (10 digits)"
                  inputMode="tel"
                  required
                  className="rounded-xl border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                />
                <select
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                  className="rounded-xl border border-gray-300 px-3 py-2 text-sm"
                >
                  <option value="staff">Staff</option>
                  <option value="manager">Manager</option>
                </select>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                >
                  {saving ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <UserPlus className="h-4 w-4" />
                  )}
                  Add
                </button>
              </form>

              <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
                {staff.length === 0 ? (
                  <p className="p-6 text-sm text-slate-600">
                    No team members yet. Add the first one above.
                  </p>
                ) : (
                  <ul className="divide-y divide-gray-100">
                    {staff.map((m) => {
                      const st = STATUS[m.status] || STATUS.invited;
                      const busy = busyId === m.staff_id;
                      return (
                        <li
                          key={m.staff_id}
                          className="flex flex-wrap items-center gap-3 px-5 py-4"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-slate-900">
                              {m.name}
                            </p>
                            <p className="text-xs text-slate-500">
                              +{m.phone}
                              {limitsLabel(m) ? (
                                <span className="ml-2 text-indigo-600">
                                  {limitsLabel(m)}
                                </span>
                              ) : null}
                            </p>
                          </div>
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${st.cls}`}
                          >
                            {st.label}
                          </span>
                          <select
                            value={m.role}
                            disabled={busy}
                            onChange={(e) => onRole(m, e.target.value)}
                            className="rounded-lg border border-gray-300 px-2 py-1 text-xs"
                          >
                            <option value="staff">Staff</option>
                            <option value="manager">Manager</option>
                          </select>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              setLimitsFor(
                                limitsFor === m.staff_id ? null : m.staff_id,
                              )
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200 disabled:opacity-60"
                          >
                            <SlidersHorizontal className="h-3.5 w-3.5" /> Limits
                          </button>
                          {m.status === "invited" && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => onResend(m)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200 disabled:opacity-60"
                            >
                              <RefreshCw className="h-3.5 w-3.5" /> New invite
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => onRemove(m)}
                            aria-label={`Remove ${m.name}`}
                            className="rounded-lg p-2 text-rose-600 hover:bg-rose-50 disabled:opacity-60"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                          {limitsFor === m.staff_id && (
                            <MemberLimits
                              member={m}
                              onSaved={loadTeam}
                              onClose={() => setLimitsFor(null)}
                            />
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </>
          )}
        </>
      )}
    </>,
  );
}
