// src/components/team/TeamScheme.jsx
//
// Team (Operations Assistant), Phase 7: the "Gold scheme" tab on the Team
// page. Swarna Sanchay: members and their instalments (one dot per
// instalment, gold when paid), and the daily gold rates with their history.
// Adding a member or setting a rate always shows a preview first; nothing is
// saved until the owner presses the confirm button.
// initialView: "members" (default) or "rates" (the Today banner's "Change").
// onRatesChanged: called after a rate is saved, so the banner can refresh.
// Phase 9: a member's page also shows their gold ledger (MemberLedger.jsx).

import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Loader2,
  Search,
  UserPlus,
} from "lucide-react";
import {
  addSchemeMember,
  getSchemeMember,
  getSchemeRates,
  getSchemeStatus,
  installScheme,
  listSchemeMembers,
  setSchemeRates,
} from "../../api/ops";
import { showError, showSuccess } from "../../utils/toast";
import { errMsg } from "./teamUi";
import MemberLedger from "./MemberLedger";

const inr = (n) =>
  `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const dateLabel = (d) =>
  d
    ? new Date(`${String(d).slice(0, 10)}T00:00:00`).toLocaleDateString(
        "en-IN",
        {
          day: "numeric",
          month: "short",
          year: "numeric",
        },
      )
    : "-";
const shortDate = (d) =>
  d
    ? new Date(`${String(d).slice(0, 10)}T00:00:00`).toLocaleDateString(
        "en-IN",
        {
          day: "numeric",
          month: "short",
        },
      )
    : "-";

const ordinal = (n) => {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
};

const DUE_BADGE = {
  upcoming: { label: "Upcoming", cls: "bg-slate-100 text-slate-700" },
  due: { label: "Due", cls: "bg-amber-100 text-amber-800" },
  partial: { label: "Part paid", cls: "bg-blue-100 text-blue-800" },
  paid: { label: "Paid", cls: "bg-blue-600 text-white" },
  missed: { label: "Missed", cls: "bg-rose-100 text-rose-800" },
  waived: { label: "Waived", cls: "bg-slate-100 text-slate-600" },
};

const card = "rounded-xl border border-slate-200 bg-white";
const input =
  "h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100";
const primaryBtn =
  "inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60";
const secondaryBtn =
  "inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60";

const Spinner = () => (
  <div className="flex justify-center p-8">
    <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
  </div>
);

/** One dot per instalment: gold when paid, outlined when not. */
function Dots({ paid = 0, total = 0 }) {
  const n = Math.min(total, 36);
  return (
    <span
      role="img"
      aria-label={`${paid} of ${total} instalments paid`}
      className="flex flex-wrap gap-1"
    >
      {Array.from({ length: n }, (_, i) => (
        <span
          key={i}
          className={`h-2.5 w-2.5 rounded-full border ${
            i < paid
              ? "border-amber-600 bg-amber-500"
              : "border-slate-300 bg-white"
          }`}
        />
      ))}
    </span>
  );
}

/* ------------------------------ Member detail ----------------------------- */

function MemberDetail({ recordId, onBack }) {
  const [member, setMember] = useState(null);
  const [loading, setLoading] = useState(true);
  // Bumped after a ledger save: payments mark instalments paid.
  const [reload, setReload] = useState(0);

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
  }, [recordId, reload]);

  return (
    <div className="space-y-4">
      <button type="button" onClick={onBack} className={secondaryBtn}>
        <ArrowLeft className="h-4 w-4" /> All members
      </button>
      {loading ? (
        <Spinner />
      ) : !member ? (
        <p className={`mb-0 ${card} p-6 text-sm text-slate-600`}>
          Member not found.
        </p>
      ) : (
        <>
          <div className={`${card} p-5`}>
            <p className="mb-0 text-sm font-semibold text-amber-800">
              {member.record_no}
            </p>
            <p className="mb-0 mt-0.5 text-lg font-semibold text-slate-900">
              {member.contact?.name || "Member"}
            </p>
            <p className="mb-0 text-sm tabular-nums text-slate-600">
              +{member.contact?.phone}
            </p>
            <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-4">
              <div>
                <dt className="text-slate-500">Monthly</dt>
                <dd className="font-medium tabular-nums text-slate-900">
                  {inr(member.fields?.monthly_amount)}{" "}
                  {member.fields?.purity || ""}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Due on</dt>
                <dd className="font-medium text-slate-900">
                  The {ordinal(Number(member.fields?.due_day))} of each month
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Started</dt>
                <dd className="font-medium text-slate-900">
                  {dateLabel(member.fields?.start_date)},{" "}
                  {member.fields?.tenure_months} months
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Still to pay</dt>
                <dd className="font-medium tabular-nums text-slate-900">
                  {inr(member.dues_summary?.remaining_amount || 0)}
                </dd>
              </div>
            </dl>
            <div className="mt-4 flex items-center gap-3">
              <Dots
                paid={member.dues_summary?.paid}
                total={member.dues_summary?.total}
              />
              <span className="text-sm text-slate-600">
                {member.dues_summary?.paid} of {member.dues_summary?.total} paid
              </span>
            </div>
          </div>
          <div className={`${card} overflow-hidden`}>
            <h3 className="border-b border-slate-200 px-5 py-3 text-sm font-semibold text-slate-900">
              Instalments
            </h3>
            <ul className="divide-y divide-slate-100">
              {(member.dues || []).map((d) => {
                const b = DUE_BADGE[d.status] || DUE_BADGE.upcoming;
                return (
                  <li
                    key={d.seq}
                    className="flex items-center gap-4 px-5 py-3 text-sm"
                  >
                    <span className="w-8 tabular-nums text-slate-500">
                      {d.seq}
                    </span>
                    <span className="flex-1 text-slate-900">
                      {dateLabel(d.due_date)}
                    </span>
                    <span className="tabular-nums text-slate-700">
                      {inr(d.amount_due)}
                    </span>
                    <span
                      className={`w-20 rounded-md px-2 py-0.5 text-center text-xs font-medium ${b.cls}`}
                    >
                      {b.label}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
          <MemberLedger
            recordId={recordId}
            totalDues={member.dues_summary?.total || (member.dues || []).length}
            onChanged={() => setReload((n) => n + 1)}
          />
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
  const label = "flex flex-col gap-1.5 text-sm font-medium text-slate-700";
  return (
    <form onSubmit={check} className={`${card} space-y-4 p-5`}>
      <h3 className="text-base font-semibold text-slate-900">
        New scheme member
      </h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={label}>
          Name
          <input
            className={`${input} font-normal`}
            maxLength={80}
            required
            value={f.name}
            onChange={(e) => set("name", e.target.value)}
          />
        </label>
        <label className={label}>
          WhatsApp number
          <input
            className={`${input} font-normal`}
            placeholder="10-digit mobile number"
            inputMode="tel"
            required
            value={f.phone}
            onChange={(e) => set("phone", e.target.value)}
          />
        </label>
        <label className={label}>
          Monthly amount, ₹
          <input
            className={`${input} font-normal`}
            placeholder={min ? `At least ${inr(min)}` : ""}
            inputMode="numeric"
            required
            value={f.monthly_amount}
            onChange={(e) => set("monthly_amount", e.target.value)}
          />
        </label>
        <label className={label}>
          Gold
          <select
            className={`${input} font-normal`}
            value={f.purity}
            onChange={(e) => set("purity", e.target.value)}
          >
            {(rules.purities || []).map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </label>
        <label className={label}>
          Due day of the month
          <input
            className={`${input} font-normal`}
            type="number"
            placeholder={`${rules.due_day?.min} to ${rules.due_day?.max}`}
            min={rules.due_day?.min}
            max={rules.due_day?.max}
            required
            value={f.due_day}
            onChange={(e) => set("due_day", e.target.value)}
          />
        </label>
        <label className={label}>
          Start date
          <input
            className={`${input} font-normal`}
            type="date"
            required
            value={f.start_date}
            onChange={(e) => set("start_date", e.target.value)}
          />
        </label>
        <label className={label}>
          Number of months
          <input
            className={`${input} font-normal`}
            type="number"
            min={rules.tenure?.min}
            max={rules.tenure?.max}
            value={f.tenure_months}
            onChange={(e) => set("tenure_months", e.target.value)}
          />
        </label>
      </div>
      <label className="flex items-start gap-3 rounded-lg border border-slate-200 p-3 text-sm text-slate-700">
        <input
          type="checkbox"
          className="mt-0.5 h-4 w-4 accent-blue-600"
          checked={f.whatsapp_consent}
          onChange={(e) => set("whatsapp_consent", e.target.checked)}
        />
        The member agreed to get WhatsApp messages from us.
      </label>

      {preview ? (
        <div className="space-y-3 rounded-lg border border-blue-200 bg-blue-50 p-4">
          <p className="mb-0 text-sm text-slate-800">{preview.text}</p>
          <p className="mb-0 text-sm text-slate-600">
            {preview.dues?.length} instalments, from{" "}
            {dateLabel(preview.dues?.[0]?.due_date)} to{" "}
            {dateLabel(preview.dues?.[preview.dues.length - 1]?.due_date)}.
          </p>
          <div className="flex flex-wrap gap-2">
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
              Save member
            </button>
            <button type="button" onClick={onClose} className={secondaryBtn}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={busy} className={primaryBtn}>
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <UserPlus className="h-4 w-4" />
            )}
            Check details
          </button>
          <button type="button" onClick={onClose} className={secondaryBtn}>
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
      <div className="flex flex-wrap items-center gap-3">
        <form
          className="relative w-full max-w-sm"
          onSubmit={(e) => {
            e.preventDefault();
            load(query.trim());
          }}
        >
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            className={`${input} pl-9`}
            placeholder="Name, phone or SS-0001"
            aria-label="Find a scheme member"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </form>
        <button
          type="button"
          onClick={() => setAdding((v) => !v)}
          className={`${primaryBtn} sm:ml-auto`}
        >
          <UserPlus className="h-4 w-4" /> Add scheme member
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

      <div className={card}>
        {loading ? (
          <Spinner />
        ) : rows.length === 0 ? (
          <div className="p-10 text-center">
            <p className="mb-0 text-sm font-medium text-slate-900">
              {query.trim()
                ? `No member matches "${query.trim()}".`
                : "No members yet"}
            </p>
            {!query.trim() && (
              <p className="mb-0 mt-1 text-sm text-slate-600">
                Press "Add scheme member", or tell the assistant on WhatsApp.
              </p>
            )}
          </div>
        ) : (
          <>
            <div className="hidden gap-4 border-b border-slate-200 px-5 py-2.5 text-sm font-medium text-slate-500 md:flex">
              <span className="w-20">No.</span>
              <span className="flex-[2]">Member</span>
              <span className="flex-1">Monthly</span>
              <span className="flex-[1.6]">Instalments paid</span>
              <span className="w-24 text-right">Next due</span>
            </div>
            <ul className="divide-y divide-slate-100">
              {rows.map((m) => (
                <li key={m.record_id}>
                  <button
                    type="button"
                    onClick={() => setOpenId(m.record_id)}
                    className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3.5 text-left transition hover:bg-slate-50"
                  >
                    <span className="w-20 text-sm font-semibold text-amber-800">
                      {m.record_no}
                    </span>
                    <span className="min-w-0 flex-1 md:flex-[2]">
                      <span className="block truncate text-sm font-semibold text-slate-900">
                        {m.contact?.name || "Member"}
                      </span>
                      <span className="text-sm tabular-nums text-slate-500">
                        +{m.contact?.phone}
                      </span>
                    </span>
                    <span className="text-sm tabular-nums text-slate-900 md:flex-1">
                      {inr(m.fields?.monthly_amount)}{" "}
                      <span className="text-slate-500">
                        {m.fields?.purity || ""}
                      </span>
                    </span>
                    <span className="flex items-center gap-2.5 md:flex-[1.6]">
                      <Dots
                        paid={m.dues_summary?.paid}
                        total={m.dues_summary?.total}
                      />
                      <span className="whitespace-nowrap text-sm text-slate-600">
                        {m.dues_summary?.paid} of {m.dues_summary?.total}
                      </span>
                    </span>
                    <span className="w-24 text-right text-sm text-slate-700">
                      {m.dues_summary?.next_due_date
                        ? shortDate(m.dues_summary.next_due_date)
                        : "Finished"}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      {!loading && total > rows.length && (
        <p className="mb-0 text-sm text-slate-600">
          Showing {rows.length} of {total}. Use the search to find others.
        </p>
      )}
    </div>
  );
}

/* ---------------------------------- Rates --------------------------------- */

/** A likely typing slip: one digit too few or too many. */
function suggestionFor(item) {
  if (!item?.big || !item.previous) return null;
  for (const factor of [10, 0.1]) {
    const v = Math.round(item.value * factor * 100) / 100;
    if (Math.abs(v - item.previous) / item.previous <= 0.05) return v;
  }
  return null;
}

/** History rows with the change from the next older row of the same key. */
function withChanges(history) {
  const out = history.map((h) => ({ ...h, change: null }));
  for (let i = 0; i < out.length; i++) {
    const older = out
      .slice(i + 1)
      .find((x) => x.key === out[i].key && x.value_date < out[i].value_date);
    if (older)
      out[i].change =
        Math.round((Number(out[i].value) - Number(older.value)) * 100) / 100;
  }
  return out;
}

function Rates({ rules, onRatesChanged }) {
  const [data, setData] = useState(null);
  const [vals, setVals] = useState({});
  const [date, setDate] = useState("");
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data: d } = await getSchemeRates({ limit: 40 });
      setData(d);
    } catch (err) {
      showError(errMsg(err, "Couldn't load rates."));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const entered = (over = {}) =>
    (rules.daily_values || [])
      .map((dv) => ({ key: dv.key, value: over[dv.key] ?? vals[dv.key] }))
      .filter((v) => String(v.value ?? "").trim());

  const check = async (over = {}) => {
    const values = entered(over);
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
      onRatesChanged?.();
    } catch (err) {
      showError(errMsg(err, "Couldn't save the rate."));
    } finally {
      setBusy(false);
    }
  };

  const applySuggestion = (key, value) => {
    const next = { ...vals, [key]: String(value) };
    setVals(next);
    check({ [key]: String(value) });
  };

  const labelOf = (key) =>
    (rules.daily_values || []).find((d) => d.key === key)?.label || key;
  const big = (preview?.items || []).filter((i) => i.big);
  const history = withChanges(data?.history || []);

  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          check();
        }}
        className={`${card} space-y-4 p-5 lg:w-[380px] lg:shrink-0`}
      >
        <h3 className="text-base font-semibold text-slate-900">
          Set today's rate
        </h3>
        <div className="grid grid-cols-2 gap-3">
          {(rules.daily_values || []).map((dv) => {
            const current = data?.values?.find((v) => v.key === dv.key);
            const flagged = big.some((i) => i.key === dv.key);
            return (
              <label
                key={dv.key}
                className="flex flex-col gap-1.5 text-sm font-medium text-slate-700"
              >
                {dv.label}, ₹ per gram
                <input
                  className={`${input} font-normal tabular-nums ${
                    flagged ? "border-amber-600 ring-2 ring-amber-100" : ""
                  }`}
                  inputMode="decimal"
                  aria-invalid={flagged ? "true" : undefined}
                  placeholder={
                    current?.value != null ? String(current.value) : ""
                  }
                  value={vals[dv.key] ?? ""}
                  onChange={(e) => {
                    setVals({ ...vals, [dv.key]: e.target.value });
                    setPreview(null);
                  }}
                />
              </label>
            );
          })}
        </div>
        <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
          Date
          <input
            className={`${input} font-normal`}
            type="date"
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setPreview(null);
            }}
          />
          <span className="text-xs font-normal text-slate-500">
            Leave empty for today.
          </span>
        </label>

        {preview ? (
          <div className="space-y-3">
            {big.map((i) => {
              const s = suggestionFor(i);
              return (
                <div
                  key={i.key}
                  role="alert"
                  className="flex gap-2.5 rounded-lg bg-amber-50 p-3 text-sm text-amber-900"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    {i.label} {inr(i.value)} is {Math.abs(i.change_percent)}%{" "}
                    {i.change_percent > 0 ? "above" : "below"} the last rate of{" "}
                    {inr(i.previous)}.
                    {s ? ` Did you mean ${inr(s)}?` : " Please check it."}
                  </span>
                </div>
              );
            })}
            {!big.length && (
              <p className="mb-0 rounded-lg bg-blue-50 p-3 text-sm text-slate-800">
                {preview.text}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              {big.length === 1 && suggestionFor(big[0]) ? (
                <>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      applySuggestion(big[0].key, suggestionFor(big[0]))
                    }
                    className={primaryBtn}
                  >
                    Use {inr(suggestionFor(big[0]))}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={save}
                    className={secondaryBtn}
                  >
                    Keep {inr(big[0].value)}
                  </button>
                </>
              ) : (
                <>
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
                    {big.length ? "It's correct, save" : "Save rate"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreview(null)}
                    className={secondaryBtn}
                  >
                    Change
                  </button>
                </>
              )}
            </div>
          </div>
        ) : (
          <button type="submit" disabled={busy} className={primaryBtn}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            Check and save
          </button>
        )}
      </form>

      <div className={`${card} min-w-0 flex-1 overflow-hidden`}>
        <h3 className="px-5 pb-2 pt-4 text-base font-semibold text-slate-900">
          Rate history
        </h3>
        {!data ? (
          <Spinner />
        ) : history.length === 0 ? (
          <p className="mb-0 px-5 pb-5 text-sm text-slate-600">
            No rates set yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-slate-500">
                  <th className="px-5 py-2 font-medium">Date</th>
                  <th className="px-3 py-2 font-medium">Gold</th>
                  <th className="px-3 py-2 text-right font-medium">Rate</th>
                  <th className="px-3 py-2 text-right font-medium">Change</th>
                  <th className="px-5 py-2 text-right font-medium">Set from</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((h) => (
                  <tr key={h.value_id}>
                    <td className="whitespace-nowrap px-5 py-2.5 text-slate-900">
                      {dateLabel(h.value_date)}
                    </td>
                    <td className="px-3 py-2.5 text-slate-700">
                      {labelOf(h.key)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-medium tabular-nums text-slate-900">
                      {inr(h.value)}
                    </td>
                    <td
                      className={`px-3 py-2.5 text-right tabular-nums ${
                        h.change > 0
                          ? "text-blue-700"
                          : h.change < 0
                            ? "text-rose-700"
                            : "text-slate-500"
                      }`}
                    >
                      {h.change == null
                        ? "-"
                        : `${h.change > 0 ? "+" : h.change < 0 ? "−" : ""}${inr(Math.abs(h.change))}`}
                    </td>
                    <td className="px-5 py-2.5 text-right text-slate-600">
                      {h.source === "dashboard"
                        ? "This page"
                        : h.source === "chat"
                          ? "WhatsApp"
                          : h.source || "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------- Scheme tab ------------------------------- */

export default function TeamScheme({
  initialView = "members",
  onRatesChanged,
}) {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [installing, setInstalling] = useState(false);
  const [view, setView] = useState(
    initialView === "rates" ? "rates" : "members",
  );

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
      onRatesChanged?.();
    } catch (err) {
      showError(errMsg(err, "Couldn't set up the scheme."));
    } finally {
      setInstalling(false);
    }
  };

  if (loading) return <Spinner />;

  if (!status?.enabled)
    return (
      <div className={`${card} p-6`}>
        <p className="mb-0 text-sm font-medium text-slate-900">
          The gold scheme is switched off.
        </p>
        <p className="mb-0 mt-1 text-sm text-slate-600">
          Turn on "Gold scheme (Swarna Sanchay)" in the Settings tab, under
          Features.
        </p>
      </div>
    );

  if (!status.installed)
    return (
      <div className={`${card} space-y-3 p-6`}>
        <p className="mb-0 text-sm font-medium text-slate-900">
          Swarna Sanchay isn't set up yet.
        </p>
        <p className="mb-0 text-sm text-slate-600">
          Setting it up starts it in test mode: members are saved, but no
          messages go to them and no money is taken.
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
  const seg = (on) =>
    `h-9 px-4 text-sm transition ${
      on
        ? "bg-blue-600 font-semibold text-white"
        : "font-medium text-slate-700 hover:bg-slate-50"
    }`;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-lg font-semibold text-slate-900">
          {rules.name || "Swarna Sanchay"}
        </h2>
        {rules.mode === "test" && (
          <span className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
            Test mode
          </span>
        )}
        <div
          role="tablist"
          aria-label="Gold scheme"
          className="flex overflow-hidden rounded-lg border border-slate-300 bg-white sm:ml-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={view === "members"}
            onClick={() => setView("members")}
            className={seg(view === "members")}
          >
            Members
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={view === "rates"}
            onClick={() => setView("rates")}
            className={seg(view === "rates")}
          >
            Gold rates
          </button>
        </div>
      </div>
      {rules.mode === "test" && (
        <p className="mb-0 text-sm text-slate-600">
          Test mode: members are saved, but no reminders or payment links go out
          yet.
        </p>
      )}
      {view === "members" ? (
        <Members rules={rules} />
      ) : (
        <Rates rules={rules} onRatesChanged={onRatesChanged} />
      )}
    </div>
  );
}
