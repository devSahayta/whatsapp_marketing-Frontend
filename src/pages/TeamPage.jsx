// src/pages/TeamPage.jsx
//
// Team (Operations Assistant). Only shown to accounts on the beta list (see
// /api/ops/settings).
//   - Header: the assistant on/off switch and "Invite person".
//   - Today banner (TeamToday): what needs attention now, and today's gold rate.
//   - Tabs: People (TeamPeople), Tasks (TeamTasks), Gold scheme (TeamScheme),
//     Settings (TeamSettings), How it works (TeamGuide). The open tab is kept
//     in the URL (?tab=tasks) so it can be linked to.
// The parts live in src/components/team/. This file holds the page's data
// (team list, Today summary) and the actions (invite, role, remove).
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Loader2, Plus, Users } from "lucide-react";
import {
  addTeamMember,
  getOpsSettings,
  getOpsToday,
  listTeam,
  removeTeamMember,
  resendTeamInvite,
  setOpsEnabled,
  updateTeamMember,
} from "../api/ops";
import { showError, showSuccess } from "../utils/toast";
import {
  InviteDrawer,
  TeamGuide,
  TeamPeople,
  TeamScheme,
  TeamSettings,
  TeamTasks,
  TeamToday,
} from "../components/team";
import { errMsg, primaryBtn } from "../components/team/teamUi";

const TABS = [
  { key: "members", label: "People" },
  { key: "tasks", label: "Tasks" },
  { key: "scheme", label: "Gold scheme" },
  { key: "settings", label: "Settings" },
  { key: "guide", label: "How it works" },
];

function Switch({ checked, onChange, label, busy }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      disabled={busy}
      className="inline-flex h-10 items-center gap-3 rounded-lg border border-slate-200 bg-white pl-3.5 pr-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
    >
      {label}
      <span
        className={`relative inline-flex h-5 w-9 items-center rounded-full transition ${
          checked ? "bg-blue-600" : "bg-slate-300"
        }`}
      >
        <span
          className={`inline-block h-4 w-4 rounded-full bg-white transition ${
            checked ? "translate-x-[18px]" : "translate-x-0.5"
          }`}
        />
      </span>
    </button>
  );
}

export default function TeamPage() {
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState(null); // { available, enabled }
  const [switching, setSwitching] = useState(false);
  const [staff, setStaff] = useState([]);
  const [today, setToday] = useState(null);
  const [todayLoading, setTodayLoading] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [invite, setInvite] = useState(null); // { name, phone, invite }
  const [busyId, setBusyId] = useState(null);
  const [tasksStatus, setTasksStatus] = useState("open");
  const [schemeView, setSchemeView] = useState("members");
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

  const loadToday = useCallback(async () => {
    setTodayLoading(true);
    try {
      const { data } = await getOpsToday();
      setToday(data);
    } catch {
      // The banner is extra information; the rest of the page still works.
      setToday(null);
    } finally {
      setTodayLoading(false);
    }
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { data } = await getOpsSettings();
        if (!alive) return;
        setSettings(data);
        if (data.available && data.enabled)
          await Promise.all([loadTeam(), loadToday()]);
      } catch {
        if (alive) setSettings({ available: false, enabled: false });
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [loadTeam, loadToday]);

  // While someone hasn't joined yet, check again every 8 seconds so the page
  // shows them as joined by itself once they reply YES.
  const waiting = staff.some((m) => m.status === "invited");
  useEffect(() => {
    if (!waiting || !settings?.enabled) return undefined;
    const id = setInterval(() => {
      if (document.visibilityState === "visible") loadTeam();
    }, 8000);
    return () => clearInterval(id);
  }, [waiting, settings?.enabled, loadTeam]);

  // The banner when the waiting list changes (someone joined or was removed).
  const waitingIds = staff
    .filter((m) => m.status === "invited")
    .map((m) => m.staff_id)
    .join(",");
  const firstLoad = useRef(true);
  useEffect(() => {
    if (firstLoad.current) {
      firstLoad.current = false;
      return;
    }
    if (settings?.enabled) loadToday();
  }, [waitingIds, settings?.enabled, loadToday]);

  const toggleEnabled = async (enabled) => {
    setSwitching(true);
    try {
      await setOpsEnabled(enabled);
      setSettings((s) => ({ ...s, enabled }));
      if (enabled) await Promise.all([loadTeam(), loadToday()]);
      showSuccess(enabled ? "Team assistant is on." : "Team assistant is off.");
    } catch (err) {
      showError(errMsg(err, "Couldn't change this setting."));
    } finally {
      setSwitching(false);
    }
  };

  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  const onAdd = async (form) => {
    if (saving) return;
    setSaving(true);
    try {
      const { data } = await addTeamMember(form);
      setInvite({
        name: data.staff.name,
        phone: data.staff.phone,
        invite: data.invite,
      });
      setDrawerOpen(false);
      openTab("members");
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
      openTab("members");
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
      showSuccess(
        `${member.name} is now ${role === "manager" ? "a manager" : "staff"}.`,
      );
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
      await Promise.all([loadTeam(), loadToday()]);
      showSuccess(`${member.name} was removed.`);
    } catch (err) {
      showError(errMsg(err, "Couldn't remove this person."));
    } finally {
      setBusyId(null);
    }
  };

  const shell = (children) => (
    <div className="min-h-screen bg-slate-50 px-[1rem] py-6 sm:px-6 sm:py-8">
      <div className="mx-auto max-w-6xl space-y-5">{children}</div>
    </div>
  );

  if (loading) {
    return shell(
      <div className="flex items-center justify-center rounded-xl border border-slate-200 bg-white p-12">
        <Loader2 className="h-6 w-6 animate-spin text-blue-600" />
      </div>,
    );
  }

  if (!settings?.available) {
    return shell(
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <Users className="mx-auto h-8 w-8 text-slate-400" />
        <h1 className="mt-3 text-lg font-semibold text-slate-900">Team</h1>
        <p className="mb-0 mt-1 text-sm text-slate-600">
          This feature isn't available for your account yet.
        </p>
      </div>,
    );
  }

  const counts = {
    members: staff.length || null,
    tasks: today?.counts?.open || null,
  };

  return shell(
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Team
        </h1>
        <div className="flex flex-wrap items-center gap-2">
          <Switch
            checked={!!settings.enabled}
            onChange={toggleEnabled}
            busy={switching}
            label={settings.enabled ? "Assistant on" : "Assistant off"}
          />
          {settings.enabled && (
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className={`${primaryBtn} h-10`}
            >
              <Plus className="h-4 w-4" />
              Invite person
            </button>
          )}
        </div>
      </div>

      {!settings.enabled ? (
        <>
          <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-700">
            The team assistant is off. Switch it on above to invite people. Here
            is how it works:
          </div>
          <TeamGuide />
        </>
      ) : (
        <>
          <TeamToday
            data={today}
            loading={todayLoading}
            resending={!!busyId}
            onSeeLate={() => {
              setTasksStatus("overdue");
              openTab("tasks");
            }}
            onResendInvite={(staffId) => {
              const m = staff.find((s) => s.staff_id === staffId);
              if (m) onResend(m);
            }}
            onSeeInvites={() => openTab("members")}
            onChangeRate={() => {
              setSchemeView("rates");
              openTab("scheme");
            }}
          />

          <div className="overflow-x-auto border-b border-slate-200 [scrollbar-width:none]">
            <div role="tablist" className="flex min-w-max gap-6">
              {TABS.map(({ key, label }) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={tab === key}
                  onClick={() => {
                    if (key === "tasks") setTasksStatus("open");
                    if (key === "scheme") setSchemeView("members");
                    openTab(key);
                  }}
                  className={`-mb-px flex h-11 items-center gap-1.5 whitespace-nowrap border-b-2 text-sm transition ${
                    tab === key
                      ? "border-blue-600 font-semibold text-slate-900"
                      : "border-transparent font-medium text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {label}
                  {counts[key] ? (
                    <span className="font-normal tabular-nums text-slate-500">
                      {counts[key]}
                    </span>
                  ) : null}
                </button>
              ))}
            </div>
          </div>

          {tab === "tasks" ? (
            <TeamTasks key={tasksStatus} initialStatus={tasksStatus} />
          ) : tab === "scheme" ? (
            <TeamScheme
              key={schemeView}
              initialView={schemeView}
              onRatesChanged={loadToday}
            />
          ) : tab === "settings" ? (
            <TeamSettings />
          ) : tab === "guide" ? (
            <TeamGuide />
          ) : (
            <TeamPeople
              staff={staff}
              today={today}
              invite={invite}
              setInvite={setInvite}
              busyId={busyId}
              onRole={onRole}
              onResend={onResend}
              onRemove={onRemove}
              loadTeam={loadTeam}
            />
          )}
        </>
      )}

      <InviteDrawer
        className="!mt-0"
        open={drawerOpen}
        saving={saving}
        onSubmit={onAdd}
        onClose={closeDrawer}
      />
    </>,
  );
}
