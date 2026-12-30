// src/components/team/TeamSettings.jsx
//
// Team page → Settings tab (Phase 6). Three sections:
//   1. Business profile   – business type and the team's language
//   2. Features           – switch the team assistant's features on or off
//   3. Schedules & limits – daily message times (TeamScheduleSettings) and
//                           the message limits: quiet hours and how many
//                           automatic messages one person gets in a day
//   + WhatsApp number    – (Phase 8, only when switched on for the account)
//                           the team on the business's own number
// One person's own limits are set on the People tab (moon button).
// The owner or a manager can also change these by chat on WhatsApp.

import { useEffect, useMemo, useState } from "react";
import {
  Building2,
  Loader2,
  MoonStar,
  RefreshCw,
  ToggleRight,
} from "lucide-react";
import {
  getOpsFeatures,
  getOpsLimits,
  setOpsFeature,
  updateOpsLimits,
} from "../../api/ops";
import { showError, showSuccess } from "../../utils/toast";
import TeamScheduleSettings from "./TeamScheduleSettings";
import TeamChannelSettings from "./TeamChannelSettings";

const errMsg = (err, fallback) =>
  err?.response?.data?.error || err?.message || fallback;

const INDUSTRY_LABELS = {
  jewellery: "Jewellery",
  retail: "Retail shop",
  restaurant: "Restaurant / cafe",
  salon: "Salon / spa",
  clinic: "Clinic",
  coaching: "Coaching / classes",
  gym: "Gym / fitness",
  services: "Services",
  manufacturing: "Manufacturing",
  distribution: "Distribution / wholesale",
  other: "Other",
};
const LANGUAGE_LABELS = {
  en: "English",
  hi: "Hindi",
  hinglish: "Hinglish",
};

const Toggle = ({ checked, onChange, label, disabled }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    onClick={() => onChange(!checked)}
    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition disabled:cursor-not-allowed disabled:opacity-60 ${
      checked ? "bg-blue-600" : "bg-slate-300"
    }`}
  >
    <span
      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
        checked ? "translate-x-5" : "translate-x-0.5"
      }`}
    />
  </button>
);

const Section = ({ icon: Icon, title, text, children }) => (
  <section className="rounded-xl border border-slate-200 bg-white p-5">
    <div className="flex items-center gap-4">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50">
        <Icon className="h-5 w-5 text-blue-600" />
      </div>
      <div>
        <h2 className="text-base font-semibold text-slate-900">{title}</h2>
        <p className="mb-0 mt-0.5 text-sm text-slate-600">{text}</p>
      </div>
    </div>
    <div className="mt-5">{children}</div>
  </section>
);

const SaveRow = ({ dirty, saving, onSave, onUndo, label }) => (
  <div className="mt-4 flex flex-wrap items-center gap-3">
    <button
      type="button"
      onClick={onSave}
      disabled={!dirty || saving}
      className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {saving ? <RefreshCw className="h-4 w-4 animate-spin" /> : null}
      {saving ? "Saving..." : label}
    </button>
    {dirty && !saving ? (
      <button
        type="button"
        onClick={onUndo}
        className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
      >
        Undo changes
      </button>
    ) : null}
  </div>
);

function useLimits() {
  const [saved, setSaved] = useState(null);
  const [form, setForm] = useState(null);
  const [lists, setLists] = useState({ industries: [], languages: [] });
  useEffect(() => {
    let alive = true;
    getOpsLimits()
      .then(({ data }) => {
        if (!alive) return;
        setSaved(data.limits);
        setForm(data.limits);
        setLists({
          industries: data.industries || [],
          languages: data.languages || [],
        });
      })
      .catch((err) => showError(errMsg(err, "Couldn't load the settings.")));
    return () => {
      alive = false;
    };
  }, []);
  return { saved, setSaved, form, setForm, lists };
}

function ProfileSection({ limits }) {
  const { saved, setSaved, form, setForm, lists } = limits;
  const [saving, setSaving] = useState(false);
  const dirty =
    !!form &&
    !!saved &&
    (form.industry !== saved.industry ||
      form.default_language !== saved.default_language);

  const save = async () => {
    setSaving(true);
    try {
      const { data } = await updateOpsLimits({
        industry: form.industry || null,
        default_language: form.default_language,
      });
      setSaved(data.limits);
      setForm((f) => ({
        ...f,
        industry: data.limits.industry,
        default_language: data.limits.default_language,
      }));
      showSuccess("Business profile saved.");
    } catch (err) {
      showError(errMsg(err, "Couldn't save. Please try again."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Section
      icon={Building2}
      title="Business profile"
      text="Helps the team assistant talk the way your business works."
    >
      {!form ? (
        <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm">
              <span className="font-medium text-slate-700">
                Type of business
              </span>
              <select
                value={form.industry || ""}
                onChange={(e) =>
                  setForm({ ...form, industry: e.target.value || null })
                }
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="">Choose...</option>
                {lists.industries.map((k) => (
                  <option key={k} value={k}>
                    {INDUSTRY_LABELS[k] || k}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              <span className="font-medium text-slate-700">
                Team's language
              </span>
              <select
                value={form.default_language || "en"}
                onChange={(e) =>
                  setForm({ ...form, default_language: e.target.value })
                }
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              >
                {lists.languages.map((k) => (
                  <option key={k} value={k}>
                    {LANGUAGE_LABELS[k] || k}
                  </option>
                ))}
              </select>
              <span className="mt-1 block text-xs text-gray-500">
                The assistant still answers each person in the language they
                write in.
              </span>
            </label>
          </div>
          <SaveRow
            dirty={dirty}
            saving={saving}
            onSave={save}
            onUndo={() =>
              setForm({
                ...form,
                industry: saved.industry,
                default_language: saved.default_language,
              })
            }
            label="Save profile"
          />
        </>
      )}
    </Section>
  );
}

function FeaturesSection() {
  const [features, setFeatures] = useState(null);
  const [busy, setBusy] = useState(null);

  useEffect(() => {
    let alive = true;
    getOpsFeatures()
      .then(({ data }) => alive && setFeatures(data.features || []))
      .catch((err) => showError(errMsg(err, "Couldn't load the features.")));
    return () => {
      alive = false;
    };
  }, []);

  const flip = async (f, enabled) => {
    setBusy(f.key);
    try {
      const { data } = await setOpsFeature(f.key, enabled);
      setFeatures(data.features || []);
      showSuccess(`${f.label} is ${enabled ? "on" : "off"}.`);
    } catch (err) {
      showError(errMsg(err, "Couldn't change this feature."));
    } finally {
      setBusy(null);
    }
  };

  const byKey = useMemo(
    () => new Map((features || []).map((f) => [f.key, f])),
    [features],
  );

  return (
    <Section
      icon={ToggleRight}
      title="Features"
      text="Switch off what your business doesn't use. The assistant stops offering it to everyone, and its messages stop."
    >
      {!features ? (
        <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
      ) : (
        <div className="divide-y divide-slate-100 rounded-xl border border-slate-100">
          {features.map((f) => {
            const blockedBy = (f.needs || []).find(
              (k) => byKey.get(k) && !byKey.get(k).enabled,
            );
            return (
              <div key={f.key} className="flex items-start gap-3 px-4 py-4">
                <Toggle
                  checked={!!f.enabled}
                  disabled={f.locked || busy === f.key || !!blockedBy}
                  label={`${f.label} on or off`}
                  onChange={(v) => flip(f, v)}
                />
                <div>
                  <p
                    className={`mb-0 text-sm font-medium ${f.enabled ? "text-gray-900" : "text-gray-400"}`}
                  >
                    {f.label}
                    {f.locked ? (
                      <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-normal text-slate-500">
                        Always on
                      </span>
                    ) : null}
                  </p>
                  <p className="mb-0 mt-0.5 text-xs text-gray-500">{f.help}</p>
                  {blockedBy ? (
                    <p className="mb-0 mt-0.5 text-xs text-amber-600">
                      Needs {byKey.get(blockedBy).label} to be on.
                    </p>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Section>
  );
}

function LimitsSection({ limits }) {
  const { saved, setSaved, form, setForm } = limits;
  const [saving, setSaving] = useState(false);
  const fields = ["daily_msg_cap", "quiet_enabled", "quiet_start", "quiet_end"];
  const dirty =
    !!form &&
    !!saved &&
    fields.some((k) => String(form[k]) !== String(saved[k]));

  const save = async () => {
    setSaving(true);
    try {
      const body = { daily_msg_cap: Number(form.daily_msg_cap) };
      if (form.quiet_enabled) {
        body.quiet_enabled = true;
        body.quiet_start = form.quiet_start;
        body.quiet_end = form.quiet_end;
      } else {
        body.quiet_enabled = false;
      }
      const { data } = await updateOpsLimits(body);
      setSaved(data.limits);
      setForm((f) => ({ ...f, ...pickLimits(data.limits) }));
      showSuccess("Message limits saved.");
    } catch (err) {
      showError(errMsg(err, "Couldn't save the limits."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Section
      icon={MoonStar}
      title="Message limits"
      text="Keep your team from getting too many automatic messages. Replies to their own messages are never held back."
    >
      {!form ? (
        <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
      ) : (
        <>
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-100">
            <div className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <Toggle
                  checked={!!form.quiet_enabled}
                  label="Quiet hours on or off"
                  onChange={(v) =>
                    setForm({
                      ...form,
                      quiet_enabled: v,
                      quiet_start: form.quiet_start || "21:00",
                      quiet_end: form.quiet_end || "08:00",
                    })
                  }
                />
                <div>
                  <p
                    className={`mb-0 text-sm font-medium ${form.quiet_enabled ? "text-gray-900" : "text-gray-400"}`}
                  >
                    Quiet hours
                  </p>
                  <p className="mb-0 mt-0.5 text-xs text-gray-500">
                    No reminders or task messages in this time. They wait and go
                    out when quiet hours end. Urgent ones (overdue alerts to you
                    or a manager) still go.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 pl-14 sm:pl-0">
                <input
                  type="time"
                  value={form.quiet_start || ""}
                  disabled={!form.quiet_enabled}
                  onChange={(e) =>
                    setForm({ ...form, quiet_start: e.target.value })
                  }
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50 disabled:text-gray-400"
                />
                <span className="text-xs text-gray-500">to</span>
                <input
                  type="time"
                  value={form.quiet_end || ""}
                  disabled={!form.quiet_enabled}
                  onChange={(e) =>
                    setForm({ ...form, quiet_end: e.target.value })
                  }
                  className="rounded-xl border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-50 disabled:text-gray-400"
                />
              </div>
            </div>
            <div className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="mb-0 text-sm font-medium text-gray-900">
                  Daily limit per person
                </p>
                <p className="mb-0 mt-0.5 text-xs text-gray-500">
                  Most automatic messages one team member gets in a day. Extra
                  ones wait until the next morning, and your daily summary says
                  how many waited. Not used for you.
                </p>
              </div>
              <input
                type="number"
                min={1}
                max={100}
                value={form.daily_msg_cap ?? ""}
                onChange={(e) =>
                  setForm({ ...form, daily_msg_cap: e.target.value })
                }
                className="w-24 rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <p className="mb-0 mt-3 text-xs text-gray-500">
            You can give one person different limits from the People tab (moon
            button). Times are India time (IST).
          </p>
          <SaveRow
            dirty={dirty}
            saving={saving}
            onSave={save}
            onUndo={() => setForm({ ...form, ...pickLimits(saved) })}
            label="Save limits"
          />
        </>
      )}
    </Section>
  );
}

const pickLimits = (l) => ({
  daily_msg_cap: l.daily_msg_cap,
  quiet_enabled: l.quiet_enabled,
  quiet_start: l.quiet_start,
  quiet_end: l.quiet_end,
});

const SECTIONS = [
  { id: "team-settings-features", label: "Features" },
  { id: "team-settings-profile", label: "Business" },
  { id: "team-settings-times", label: "Daily messages" },
  { id: "team-settings-limits", label: "Quiet hours and limits" },
  // Phase 8: listed only when the feature is on for the account
  { id: "team-settings-number", label: "WhatsApp number", channel: true },
];

export default function TeamSettings() {
  const limits = useLimits();
  const [active, setActive] = useState(SECTIONS[0].id);
  const [channelOn, setChannelOn] = useState(false);
  const sections = SECTIONS.filter((s) => !s.channel || channelOn);
  const jump = (id) => {
    setActive(id);
    document
      .getElementById(id)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
      <nav
        aria-label="Settings sections"
        className="flex gap-1 overflow-x-auto lg:sticky lg:top-4 lg:w-56 lg:shrink-0 lg:flex-col"
      >
        {sections.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => jump(s.id)}
            className={`whitespace-nowrap rounded-lg px-3 py-2 text-left text-sm transition ${
              active === s.id
                ? "bg-blue-50 font-semibold text-blue-700"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            {s.label}
          </button>
        ))}
      </nav>
      <div className="min-w-0 flex-1 space-y-4">
        <div id="team-settings-features" className="scroll-mt-4">
          <FeaturesSection />
        </div>
        <div id="team-settings-profile" className="scroll-mt-4">
          <ProfileSection limits={limits} />
        </div>
        <div id="team-settings-times" className="scroll-mt-4">
          <TeamScheduleSettings />
        </div>
        <div id="team-settings-limits" className="scroll-mt-4">
          <LimitsSection limits={limits} />
        </div>
        <div id="team-settings-number" className="scroll-mt-4">
          <TeamChannelSettings onAvailable={setChannelOn} />
        </div>
        <p className="mb-0 px-1 text-xs text-slate-500">
          Tip: you or a manager can also change these on WhatsApp, e.g. "don't
          message the team after 9 pm". The assistant asks you to confirm first,
          and you are told when a manager changes something.
        </p>
      </div>
    </div>
  );
}
