// src/components/TeamScheme.jsx
//
// Team (Operations Assistant), Phase 7: the "Scheme" tab on the Team page.
// Swarna Sanchay gold scheme: members and their instalments, and the daily
// gold rates. Adding a member or setting a rate always shows a preview first;
// nothing is saved until the owner presses Confirm.

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Coins,
  Loader2,
  Search,
  UserPlus,
  Users,
} from "lucide-react";
import {
  addSchemeMember,
  getSchemeMember,
  getSchemeRates,
  getSchemeStatus,
  installScheme,
  listSchemeMembers,
  setSchemeRates,
} from "../api/ops";
import { showError, showSuccess } from "../utils/toast";

const errMsg = (err, fallback) =>
  err?.response?.data?.error || err?.message || fallback;

const inr = (n) =>
  Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 });

const dateLabel = (d) =>
  d
    ? new Date(`${String(d).slice(0, 10)}T00:00:00`).toLocaleDateString(
        "en-IN",
        { day: "numeric", month: "short", year: "numeric" },
      )
    : "-";

const DUE_BADGE = {
  upcoming: "bg-slate-50 text-slate-600 border-slate-200",
  due: "bg-amber-50 text-amber-700 border-amber-100",
  partial: "bg-sky-50 text-sky-700 border-sky-100",
  paid: "bg-emerald-50 text-emerald-700 border-emerald-100",
  missed: "bg-rose-50 text-rose-700 border-rose-100",
  waived: "bg-slate-50 text-slate-500 border-slate-200",
};

const card = "rounded-2xl border border-gray-200 bg-white shadow-sm";
const input =
  "rounded-xl border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none";
const primaryBtn =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60";
const grayBtn =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-slate-100 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200 disabled:opacity-60";

/* ------------------------------ Member detail ----------------------------- */

function MemberDetail({ recordId, onBack }) {
  const [member, setMember] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { data } = await getSchemeMember(recordId);
        if (alive) setMember(data.member);
      } catch (err) {
        showError(errMsg(err, "Couldn't load this member."));
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [recordId]);

  return (
    <div className="space-y-4">
      <button type="button" onClick={onBack} className={grayBtn}>
        <ArrowLeft className="h-4 w-4" /> All members
      </button>
      {loading ? (
        <div className="flex justify-center p-8">
          <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
        </div>
      ) : !member ? (
        <p className={`${card} p-6 text-sm text-slate-600`}>
          Member not found.
        </p>
      ) : (
        <>
          <div className={`${card} p-5`}>
            <p className="text-xs font-medium text-indigo-600">
              {member.record_no}
            </p>
            <p className="text-lg font-semibold text-slate-900">
              {member.contact?.name || "Member"}
            </p>
            <p className="text-sm text-slate-500">
              +{member.contact?.phone} · Rs {inr(member.fields?.monthly_amount)}{" "}
              a month · {member.fields?.purity || "-"} · due on the{" "}
              {member.fields?.due_day}th · {member.fields?.tenure_months} months
              from {dateLabel(member.fields?.start_date)}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Paid {member.dues_summary?.paid} of {member.dues_summary?.total} ·
              Remaining Rs {inr(member.dues_summary?.remaining_amount || 0)}
            </p>
          </div>
          <div className={`${card} overflow-hidden`}>
            <ul className="divide-y divide-gray-100">
              {(member.dues || []).map((d) => (
                <li
                  key={d.seq}
                  className="flex items-center gap-3 px-5 py-3 text-sm"
                >
                  <span className="w-8 text-xs text-slate-400">#{d.seq}</span>
                  <span className="flex-1 text-slate-800">
                    {dateLabel(d.due_date)}
                  </span>
                  <span className="text-slate-700">Rs {inr(d.amount_due)}</span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                      DUE_BADGE[d.status] || DUE_BADGE.upcoming
                    }`}
                  >
                    {d.status}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
  );
}

/* ------------------------------- Join form -------------------------------- */

function JoinForm({ rules, onSaved, onClose }) {
  const [f, setF] = useState({
    name: "",
    phone: "",
    monthly_amount: "",
    purity: rules.purities?.[0] || "",
    due_day: "",
    start_date: "",
    tenure_months: String(rules.tenure?.default ?? 10),
    whatsapp_consent: false,
  });
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const set = (k, v) => {
    setF((p) => ({ ...p, [k]: v }));
    setPreview(null); // any change needs a fresh preview
  };

  const body = () => ({
    name: f.name,
    phone: f.phone,
    monthly_amount: f.monthly_amount,
    purity: f.purity || undefined,
    due_day: f.due_day ? Number(f.due_day) : undefined,
    start_date: f.start_date || undefined,
    tenure_months: f.tenure_months ? Number(f.tenure_months) : undefined,
    whatsapp_consent: f.whatsapp_consent,
  });

  const check = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await addSchemeMember(body());
      setPreview(data);
    } catch (err) {
      showError(errMsg(err, "Couldn't check the details."));
    } finally {
      setBusy(false);
    }
  };

  const confirm = async () => {
    setBusy(true);
    try {
      const { data } = await addSchemeMember({ ...body(), confirm: true });
      showSuccess(`Saved as ${data.saved?.record_no}.`);
      onSaved();
    } catch (err) {
      showError(errMsg(err, "Couldn't save the member."));
    } finally {
      setBusy(false);
    }
  };

  const min = rules.allowed_amounts?.min;
  return (
    <form onSubmit={check} className={`${card} space-y-3 p-5`}>
      <p className="text-sm font-semibold text-slate-900">New member</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <input
          className={input}
          placeholder="Name"
          maxLength={80}
          required
          value={f.name}
          onChange={(e) => set("name", e.target.value)}
        />
        <input
          className={input}
          placeholder="WhatsApp number (10 digits)"
          inputMode="tel"
          required
          value={f.phone}
          onChange={(e) => set("phone", e.target.value)}
        />
        <input
          className={input}
          placeholder={`Monthly amount in Rs${min ? ` (min ${inr(min)})` : ""}`}
          inputMode="numeric"
          required
          value={f.monthly_amount}
          onChange={(e) => set("monthly_amount", e.target.value)}
        />
        <select
          className={input}
          value={f.purity}
          onChange={(e) => set("purity", e.target.value)}
        >
          {(rules.purities || []).map((p) => (
            <option key={p} value={p}>
              {p}
            </option>
          ))}
        </select>
        <input
          className={input}
          type="number"
          placeholder={`Due day of month (${rules.due_day?.min}-${rules.due_day?.max})`}
          min={rules.due_day?.min}
          max={rules.due_day?.max}
          required
          value={f.due_day}
          onChange={(e) => set("due_day", e.target.value)}
        />
        <label className="text-xs text-slate-500">
          Start date
          <input
            className={`${input} mt-1 block w-full`}
            type="date"
            required
            value={f.start_date}
            onChange={(e) => set("start_date", e.target.value)}
          />
        </label>
        <label className="text-xs text-slate-500">
          Months
          <input
            className={`${input} mt-1 block w-full`}
            type="number"
            min={rules.tenure?.min}
            max={rules.tenure?.max}
            value={f.tenure_months}
            onChange={(e) => set("tenure_months", e.target.value)}
          />
        </label>
      </div>
      <label className="flex items-start gap-2 text-sm text-slate-700">
        <input
          type="checkbox"
          className="mt-1"
          checked={f.whatsapp_consent}
          onChange={(e) => set("whatsapp_consent", e.target.checked)}
        />
        The member agreed to receive WhatsApp messages from us.
      </label>

      {preview ? (
        <div className="space-y-3 rounded-xl border border-indigo-100 bg-indigo-50 p-4">
          <p className="text-sm text-slate-800">{preview.text}</p>
          <p className="text-xs text-slate-500">
            {preview.dues?.length} instalments, from{" "}
            {dateLabel(preview.dues?.[0]?.due_date)} to{" "}
            {dateLabel(preview.dues?.[preview.dues.length - 1]?.due_date)}.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={confirm}
              className={primaryBtn}
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Check className="h-4 w-4" />
              )}
              Confirm and save
            </button>
            <button type="button" onClick={onClose} className={grayBtn}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="flex gap-2">
          <button type="submit" disabled={busy} className={primaryBtn}>
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <UserPlus className="h-4 w-4" />
            )}
            Check details
          </button>
          <button type="button" onClick={onClose} className={grayBtn}>
            Cancel
          </button>
        </div>
      )}
    </form>
  );
}

/* --------------------------------- Members -------------------------------- */

function Members({ rules }) {
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState(null);

  const load = useCallback(async (q = "") => {
    setLoading(true);
    try {
      const { data } = await listSchemeMembers({ query: q, limit: 50 });
      setRows(data.members || []);
      setTotal(data.total || 0);
    } catch (err) {
      showError(errMsg(err, "Couldn't load members."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (openId)
    return <MemberDetail recordId={openId} onBack={() => setOpenId(null)} />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <form
          className="flex flex-1 gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            load(query.trim());
          }}
        >
          <input
            className={`${input} flex-1`}
            placeholder="Find by name, phone or number (SS-0001)"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button type="submit" className={grayBtn} aria-label="Search">
            <Search className="h-4 w-4" />
          </button>
        </form>
        <button
          type="button"
          onClick={() => setAdding((v) => !v)}
          className={primaryBtn}
        >
          <UserPlus className="h-4 w-4" /> New member
        </button>
      </div>

      {adding && (
        <JoinForm
          rules={rules}
          onClose={() => setAdding(false)}
          onSaved={() => {
            setAdding(false);
            load(query.trim());
          }}
        />
      )}

      <div className={`${card} overflow-hidden`}>
        {loading ? (
          <div className="flex justify-center p-8">
            <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
          </div>
        ) : rows.length === 0 ? (
          <p className="p-6 text-sm text-slate-600">
            No members yet. Add the first one above, or tell the assistant on
            WhatsApp.
          </p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {rows.map((m) => (
              <li key={m.record_id}>
                <button
                  type="button"
                  onClick={() => setOpenId(m.record_id)}
                  className="flex w-full flex-wrap items-center gap-3 px-5 py-4 text-left hover:bg-slate-50"
                >
                  <span className="w-20 text-xs font-medium text-indigo-600">
                    {m.record_no}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-slate-900">
                      {m.contact?.name || "Member"}
                    </span>
                    <span className="text-xs text-slate-500">
                      +{m.contact?.phone} · Rs {inr(m.fields?.monthly_amount)} ·{" "}
                      {m.fields?.purity || "-"}
                    </span>
                  </span>
                  <span className="text-xs text-slate-500">
                    {m.dues_summary?.paid}/{m.dues_summary?.total} paid
                    {m.dues_summary?.next_due_date
                      ? ` · next ${dateLabel(m.dues_summary.next_due_date)}`
                      : ""}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {!loading && total > rows.length && (
        <p className="text-xs text-slate-500">
          Showing {rows.length} of {total}. Use the search to find others.
        </p>
      )}
    </div>
  );
}

/* ---------------------------------- Rates --------------------------------- */

function Rates({ rules }) {
  const [data, setData] = useState(null);
  const [vals, setVals] = useState({});
  const [date, setDate] = useState("");
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data: d } = await getSchemeRates({ limit: 30 });
      setData(d);
    } catch (err) {
      showError(errMsg(err, "Couldn't load rates."));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const entered = () =>
    (rules.daily_values || [])
      .filter((dv) => String(vals[dv.key] ?? "").trim())
      .map((dv) => ({ key: dv.key, value: vals[dv.key] }));

  const check = async (e) => {
    e.preventDefault();
    const values = entered();
    if (!values.length) return showError("Enter at least one rate.");
    setBusy(true);
    try {
      const { data: d } = await setSchemeRates({
        values,
        date: date || undefined,
      });
      setPreview(d);
    } catch (err) {
      showError(errMsg(err, "Couldn't check the rate."));
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    setBusy(true);
    try {
      await setSchemeRates({
        values: entered(),
        date: date || undefined,
        confirm: true,
        acknowledge_big_change: preview?.big_change === true,
      });
      showSuccess("Rate saved.");
      setPreview(null);
      setVals({});
      setDate("");
      load();
    } catch (err) {
      showError(errMsg(err, "Couldn't save the rate."));
    } finally {
      setBusy(false);
    }
  };

  const labelOf = (key) =>
    (rules.daily_values || []).find((d) => d.key === key)?.label || key;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {(data?.values || []).map((v) => (
          <div key={v.key} className={`${card} p-5`}>
            <p className="text-xs text-slate-500">
              {v.label} ({v.unit})
            </p>
            <p className="text-2xl font-semibold text-slate-900">
              {v.value == null ? "Not set" : `Rs ${inr(v.value)}`}
            </p>
            <p className="text-xs text-slate-500">
              {v.value == null
                ? "No rate yet"
                : v.is_today
                  ? "Set for today"
                  : `Last set for ${dateLabel(v.value_date)}`}
            </p>
          </div>
        ))}
      </div>

      <form onSubmit={check} className={`${card} space-y-3 p-5`}>
        <p className="text-sm font-semibold text-slate-900">Set the rate</p>
        <div className="grid gap-3 sm:grid-cols-3">
          {(rules.daily_values || []).map((dv) => (
            <input
              key={dv.key}
              className={input}
              inputMode="decimal"
              placeholder={`${dv.label} (${dv.unit})`}
              value={vals[dv.key] ?? ""}
              onChange={(e) => {
                setVals({ ...vals, [dv.key]: e.target.value });
                setPreview(null);
              }}
            />
          ))}
          <label className="text-xs text-slate-500">
            Date (empty = today)
            <input
              className={`${input} mt-1 block w-full`}
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setPreview(null);
              }}
            />
          </label>
        </div>

        {preview ? (
          <div
            className={`space-y-3 rounded-xl border p-4 ${
              preview.big_change
                ? "border-amber-200 bg-amber-50"
                : "border-indigo-100 bg-indigo-50"
            }`}
          >
            {preview.big_change && (
              <p className="flex items-center gap-2 text-sm font-semibold text-amber-800">
                <AlertTriangle className="h-4 w-4" /> This is far from the last
                rate. Please check it is not a typing mistake.
              </p>
            )}
            <p className="whitespace-pre-line text-sm text-slate-800">
              {preview.text}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={save}
                className={primaryBtn}
              >
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Check className="h-4 w-4" />
                )}
                {preview.big_change
                  ? "Yes, it is correct. Save"
                  : "Confirm and save"}
              </button>
              <button
                type="button"
                onClick={() => setPreview(null)}
                className={grayBtn}
              >
                Change
              </button>
            </div>
          </div>
        ) : (
          <button type="submit" disabled={busy} className={primaryBtn}>
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Coins className="h-4 w-4" />
            )}
            Check rate
          </button>
        )}
      </form>

      <div className={`${card} overflow-hidden`}>
        <p className="border-b border-gray-100 px-5 py-3 text-sm font-semibold text-slate-900">
          History
        </p>
        {!data ? (
          <div className="flex justify-center p-6">
            <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
          </div>
        ) : (data.history || []).length === 0 ? (
          <p className="p-5 text-sm text-slate-600">No rates set yet.</p>
        ) : (
          <ul className="divide-y divide-gray-100">
            {data.history.map((h) => (
              <li
                key={h.value_id}
                className="flex items-center gap-3 px-5 py-3 text-sm"
              >
                <span className="flex-1 text-slate-800">
                  {dateLabel(h.value_date)}
                </span>
                <span className="text-slate-500">{labelOf(h.key)}</span>
                <span className="font-medium text-slate-900">
                  Rs {inr(h.value)}
                </span>
                <span className="text-xs text-slate-400">{h.source}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/* ------------------------------- Scheme tab ------------------------------- */

export default function TeamScheme() {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [installing, setInstalling] = useState(false);
  const [view, setView] = useState("members");

  const load = useCallback(async () => {
    try {
      const { data } = await getSchemeStatus();
      setStatus(data);
    } catch (err) {
      showError(errMsg(err, "Couldn't load the scheme."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const install = async () => {
    setInstalling(true);
    try {
      const { data } = await installScheme();
      setStatus({
        success: true,
        enabled: true,
        installed: true,
        rules: data.rules,
      });
      showSuccess("Swarna Sanchay is set up.");
    } catch (err) {
      showError(errMsg(err, "Couldn't set up the scheme."));
    } finally {
      setInstalling(false);
    }
  };

  if (loading)
    return (
      <div className="flex justify-center p-8">
        <Loader2 className="h-5 w-5 animate-spin text-slate-400" />
      </div>
    );

  if (!status?.enabled)
    return (
      <p className={`${card} p-6 text-sm text-slate-600`}>
        The gold scheme is switched off. Switch on "Gold scheme (Swarna
        Sanchay)" under Settings, then Features.
      </p>
    );

  if (!status.installed)
    return (
      <div className={`${card} space-y-3 p-6`}>
        <p className="text-sm text-slate-700">
          The Swarna Sanchay scheme is not set up yet. Setting it up starts it
          in test mode: no messages go to members and no money is taken.
        </p>
        <button
          type="button"
          disabled={installing}
          onClick={install}
          className={primaryBtn}
        >
          {installing && <Loader2 className="h-4 w-4 animate-spin" />}
          Set up Swarna Sanchay
        </button>
      </div>
    );

  const rules = status.rules;
  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {[
          { key: "members", label: "Members", icon: Users },
          { key: "rates", label: "Rates", icon: Coins },
        ].map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setView(key)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium ${
              view === key
                ? "bg-indigo-600 text-white"
                : "bg-white text-slate-600 border border-gray-200 hover:bg-slate-50"
            }`}
          >
            <Icon className="h-4 w-4" /> {label}
          </button>
        ))}
        {rules.mode === "test" && (
          <span className="ml-auto self-center rounded-full border border-amber-100 bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700">
            Test mode
          </span>
        )}
      </div>
      {view === "members" ? <Members rules={rules} /> : <Rates rules={rules} />}
    </div>
  );
}
