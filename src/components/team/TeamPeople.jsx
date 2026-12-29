// src/components/team/TeamPeople.jsx
//
// Team page: the "People" tab. Each person's role, whether they joined,
// and their open and late work (from the Today summary). The moon button
// sets that person's quiet hours and daily message limit; the ••• menu
// changes the role, makes a new invite link or removes them. A new invite
// is shown at the top (InviteBox).

import { useState } from "react";
import {
  Check,
  Clock,
  Loader2,
  Moon,
  MoreHorizontal,
  Search,
  Users,
} from "lucide-react";
import { updateTeamMember } from "../../api/ops";
import { showError, showSuccess } from "../../utils/toast";
import { InviteBox } from "./TeamInvite";
import {
  errMsg,
  iconBtn,
  initials,
  inputCls,
  primaryBtn,
  secondaryBtn,
} from "./teamUi";

const shortDate = (iso) =>
  iso
    ? new Date(iso).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
      })
    : "";

function ago(iso) {
  if (!iso) return "";
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  return `${days} days ago`;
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
    <div className="w-full rounded-lg border border-slate-200 bg-slate-50 p-4">
      <p className="mb-0 text-sm font-semibold text-slate-900">
        Quiet hours and message limit for {member.name}
      </p>
      <p className="mb-0 mt-0.5 text-sm text-slate-600">
        Leave as "Same as business" to use the limits on the Settings tab.
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium text-slate-700">
          Quiet hours
          <select
            value={form.quiet_mode}
            onChange={(e) => setForm({ ...form, quiet_mode: e.target.value })}
            className={`${inputCls} mt-1 font-normal`}
          >
            <option value="default">Same as business</option>
            <option value="custom">Own quiet hours</option>
            <option value="off">No quiet hours</option>
          </select>
          {form.quiet_mode === "custom" && (
            <span className="mt-2 flex items-center gap-2">
              <input
                type="time"
                aria-label="Quiet hours start"
                value={form.quiet_start}
                onChange={(e) =>
                  setForm({ ...form, quiet_start: e.target.value })
                }
                className={`${inputCls} font-normal`}
              />
              <span className="font-normal text-slate-500">to</span>
              <input
                type="time"
                aria-label="Quiet hours end"
                value={form.quiet_end}
                onChange={(e) =>
                  setForm({ ...form, quiet_end: e.target.value })
                }
                className={`${inputCls} font-normal`}
              />
            </span>
          )}
        </label>
        <label className="text-sm font-medium text-slate-700">
          Daily message limit
          <input
            type="number"
            min={1}
            max={100}
            value={form.cap}
            placeholder="Same as business"
            onChange={(e) => setForm({ ...form, cap: e.target.value })}
            className={`${inputCls} mt-1 font-normal`}
          />
        </label>
      </div>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className={`${primaryBtn} h-9`}
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          Save
        </button>
        <button
          type="button"
          onClick={onClose}
          className={`${secondaryBtn} h-9`}
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

const limitsLabel = (m) => {
  const parts = [];
  if (m.daily_msg_cap) parts.push(`limit ${m.daily_msg_cap} messages a day`);
  const q = quietModeOf(m);
  if (q === "off") parts.push("no quiet hours");
  if (q === "custom")
    parts.push(`quiet ${hhmm(m.quiet_start)}-${hhmm(m.quiet_end)}`);
  const text = parts.join(", ");
  return text ? text[0].toUpperCase() + text.slice(1) : "";
};

function PersonMenu({ member, busy, onRole, onResend, onRemove, onClose }) {
  const other = member.role === "manager" ? "staff" : "manager";
  const base = "block w-full px-4 py-2.5 text-left text-sm disabled:opacity-50";
  const item = `${base} text-slate-700 hover:bg-slate-50`;
  return (
    <>
      <button
        type="button"
        aria-label="Close menu"
        onClick={onClose}
        className="fixed inset-0 z-10 cursor-default"
      />
      <div
        role="menu"
        className="absolute right-0 top-11 z-20 w-56 overflow-hidden rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
      >
        <button
          type="button"
          role="menuitem"
          disabled={busy}
          onClick={() => onRole(member, other)}
          className={item}
        >
          Make {other === "manager" ? "manager" : "staff"}
        </button>
        {member.status === "invited" && (
          <button
            type="button"
            role="menuitem"
            disabled={busy}
            onClick={() => onResend(member)}
            className={item}
          >
            Make a new invite link
          </button>
        )}
        <button
          type="button"
          role="menuitem"
          disabled={busy}
          onClick={() => onRemove(member)}
          className={`${base} text-rose-700 hover:bg-rose-50`}
        >
          Remove from team
        </button>
      </div>
    </>
  );
}

function workText(work) {
  if (!work) return { text: "-", tone: "text-slate-500" };
  if (work.late > 0)
    return {
      text: `${work.open} open, ${work.late} late`,
      tone: "text-rose-700",
    };
  if (work.open > 0)
    return {
      text: `${work.open} open ${work.open === 1 ? "task" : "tasks"}`,
      tone: "text-slate-700",
    };
  return { text: "No open tasks", tone: "text-slate-500" };
}

export default function TeamPeople({
  staff,
  today,
  invite,
  setInvite,
  busyId,
  onRole,
  onResend,
  onRemove,
  loadTeam,
}) {
  const [query, setQuery] = useState("");
  const [limitsFor, setLimitsFor] = useState(null);
  const [menuFor, setMenuFor] = useState(null);
  const q = query.trim().toLowerCase();
  const digits = q.replace(/\D/g, "");
  const shown = q
    ? staff.filter(
        (m) =>
          m.name.toLowerCase().includes(q) ||
          (digits && String(m.phone).includes(digits)),
      )
    : staff;
  const joined = staff.filter((m) => m.status === "active").length;
  const waiting = staff.length - joined;

  return (
    <div className="space-y-4">
      {invite && (
        <InviteBox
          name={invite.name}
          phone={invite.phone}
          invite={invite.invite}
          onClose={() => setInvite(null)}
        />
      )}

      <div className="flex flex-wrap items-center gap-3">
        <label className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find a person"
            aria-label="Find a person"
            className={`${inputCls} pl-9`}
          />
        </label>
        {staff.length > 0 && (
          <p className="mb-0 ml-auto text-sm text-slate-600">
            {joined} joined
            {waiting > 0
              ? `, ${waiting} ${waiting === 1 ? "invite" : "invites"} waiting`
              : ""}
          </p>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white">
        {staff.length === 0 ? (
          <div className="p-10 text-center">
            <Users className="mx-auto h-8 w-8 text-slate-300" />
            <p className="mb-0 mt-2 text-sm font-medium text-slate-900">
              No one on your team yet
            </p>
            <p className="mb-0 mt-1 text-sm text-slate-600">
              Press "Invite person" to add the first one.
            </p>
          </div>
        ) : shown.length === 0 ? (
          <p className="mb-0 p-6 text-sm text-slate-600">
            No one matches "{query}".
          </p>
        ) : (
          <>
            <div className="hidden gap-4 border-b border-slate-200 px-5 py-2.5 text-sm font-medium text-slate-500 md:flex">
              <span className="flex-[2]">Name</span>
              <span className="flex-1">Role</span>
              <span className="flex-[1.4]">Status</span>
              <span className="flex-[1.2]">Work</span>
              <span className="w-[84px]" />
            </div>
            <ul className="divide-y divide-slate-100">
              {shown.map((m) => {
                const busy = busyId === m.staff_id;
                const work = workText(today?.people?.[m.staff_id]);
                const limits = limitsLabel(m);
                return (
                  <li
                    key={m.staff_id}
                    className="px-5 py-3.5 transition hover:bg-slate-50/60"
                  >
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                      <div className="flex min-w-0 flex-1 items-center gap-3 md:flex-[2]">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-50 text-sm font-semibold text-blue-700">
                          {initials(m.name)}
                        </span>
                        <div className="min-w-0">
                          <p className="mb-0 truncate text-sm font-semibold text-slate-900">
                            {m.name}
                          </p>
                          <p className="mb-0 text-sm tabular-nums text-slate-500">
                            +{m.phone}
                          </p>
                        </div>
                      </div>
                      <div className="order-last w-full flex-wrap items-center gap-x-4 gap-y-1 pl-12 text-sm max-md:flex md:order-none md:contents md:pl-0">
                        <span className="text-slate-700 md:flex-1">
                          {m.role === "manager" ? "Manager" : "Staff"}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 md:flex-[1.4] ${
                            m.status === "active"
                              ? "text-blue-700"
                              : "text-amber-700"
                          }`}
                        >
                          {m.status === "active" ? (
                            <Check className="h-4 w-4" />
                          ) : (
                            <Clock className="h-4 w-4" />
                          )}
                          {m.status === "active"
                            ? `Joined${m.consent_at ? ` ${shortDate(m.consent_at)}` : ""}`
                            : `Invite sent ${ago(m.created_at)}`}
                        </span>
                        <span className={`md:flex-[1.2] ${work.tone}`}>
                          {work.text}
                          {limits && (
                            <span className="block text-xs text-slate-500">
                              {limits}
                            </span>
                          )}
                        </span>
                      </div>
                      <div className="relative flex w-[84px] justify-end gap-1">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            setLimitsFor(
                              limitsFor === m.staff_id ? null : m.staff_id,
                            )
                          }
                          aria-label={`Quiet hours and message limit for ${m.name}`}
                          aria-expanded={limitsFor === m.staff_id}
                          title="Quiet hours and message limit"
                          className={iconBtn}
                        >
                          <Moon className="h-[18px] w-[18px]" />
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            setMenuFor(
                              menuFor === m.staff_id ? null : m.staff_id,
                            )
                          }
                          aria-label={`More for ${m.name}`}
                          aria-haspopup="menu"
                          aria-expanded={menuFor === m.staff_id}
                          className={iconBtn}
                        >
                          {busy ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <MoreHorizontal className="h-5 w-5" />
                          )}
                        </button>
                        {menuFor === m.staff_id && (
                          <PersonMenu
                            member={m}
                            busy={busy}
                            onClose={() => setMenuFor(null)}
                            onRole={(mm, role) => {
                              setMenuFor(null);
                              onRole(mm, role);
                            }}
                            onResend={(mm) => {
                              setMenuFor(null);
                              onResend(mm);
                            }}
                            onRemove={(mm) => {
                              setMenuFor(null);
                              onRemove(mm);
                            }}
                          />
                        )}
                      </div>
                    </div>
                    {limitsFor === m.staff_id && (
                      <div className="mt-3">
                        <MemberLimits
                          member={m}
                          onSaved={loadTeam}
                          onClose={() => setLimitsFor(null)}
                        />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
      <p className="mb-0 text-sm text-slate-600">
        The moon button sets quiet hours and a daily message limit for that
        person. Removing someone stops their messages straight away.
      </p>
    </div>
  );
}
