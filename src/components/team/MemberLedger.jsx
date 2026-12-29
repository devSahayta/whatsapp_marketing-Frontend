// src/components/team/MemberLedger.jsx
//
// Team (Operations Assistant), Phase 9: the gold ledger on a scheme member's
// page. Every line the member's grams ever went through, the running total,
// and payments waiting for a day's rate. Lines are never edited: a mistake is
// fixed by a correction, which adds a reversing line (and the right one).
//
// The owner can, from here:
//  - record a TEST payment (only while the scheme is in test mode)
//  - add an opening balance (only while the ledger has no lines)
//  - correct a line (a reason is required)
// Each one shows the server's preview first; nothing is saved until
// "Confirm and save". A request id made at preview time means a double click
// saves only once.
//
// onChanged: called after a save, so the member page can reload its
// instalments (a payment or opening balance marks instalments paid).

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, Clock, Loader2, Pencil, Plus, X } from "lucide-react";
import {
  addLedgerOpening,
  addLedgerTestPayment,
  correctLedgerLine,
  getMemberLedger,
} from "../../api/ops";
import { showSuccess } from "../../utils/toast";
import { errMsg, inputCls, primaryBtn, secondaryBtn } from "./teamUi";

const inr = (n) =>
  `${Number(n) < 0 ? "−" : ""}₹${Math.abs(Number(n || 0)).toLocaleString(
    "en-IN",
    {
      maximumFractionDigits: 2,
    },
  )}`;
const grams = (n, d = 3) => `${Number(n || 0).toFixed(d)} g`;
const signedGrams = (n, d = 3) =>
  `${Number(n) < 0 ? "−" : ""}${Math.abs(Number(n || 0)).toFixed(d)}`;
const dayLabel = (d) =>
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
const todayLocal = () => {
  const t = new Date();
  const p = (n) => String(n).padStart(2, "0");
  return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`;
};
const newRequestId = () =>
  globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID()
    : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
        (Number(c) ^ ((Math.random() * 16) >> (Number(c) / 4))).toString(16),
      );

const card = "rounded-xl border border-slate-200 bg-white";
const btn = "h-10";
const label = "mb-1 block text-sm font-medium text-slate-700";

const KIND_CLS = {
  payment: "text-slate-900",
  opening: "text-slate-900",
  adjustment: "text-slate-900",
  reversal: "text-rose-700",
};

/* ---------------------------- preview + confirm ---------------------------- */

/**
 * The panel under the ledger for one action. values = the form inputs.
 * send(values) asks for the preview; send(values, { confirm, request_id })
 * saves, so each form must pass that second argument on to the API.
 */
function ActionPanel({
  title,
  children,
  values,
  valid,
  send,
  onDone,
  onClose,
}) {
  const [preview, setPreview] = useState(null); // { text, requestId }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Changing a field after "Check" means the preview is no longer true.
  const key = JSON.stringify(values);
  useEffect(() => {
    setPreview(null);
    setError("");
  }, [key]);

  const check = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const { data } = await send(values);
      setPreview({ text: data.text, requestId: newRequestId() });
    } catch (err) {
      setError(errMsg(err, "Couldn't check this."));
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    setBusy(true);
    setError("");
    try {
      const { data } = await send(values, {
        confirm: true,
        request_id: preview.requestId,
      });
      showSuccess(data.text || "Saved.");
      onDone();
    } catch (err) {
      setError(errMsg(err, "Couldn't save this."));
      setPreview(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={check}
      className="border-t border-slate-200 bg-slate-50 px-5 py-4"
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <h4 className="mb-0 text-sm font-semibold text-slate-900">{title}</h4>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200 hover:text-slate-700"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">{children}</div>
      {error && (
        <p
          role="alert"
          className="mb-0 mt-3 flex items-start gap-2 text-sm text-rose-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {error}
        </p>
      )}
      {preview ? (
        <div className="mt-4 rounded-lg border border-blue-100 bg-blue-50 p-4">
          <p className="mb-0 text-sm text-blue-900">{preview.text}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={save}
              disabled={busy}
              className={`${primaryBtn} ${btn}`}
            >
              {busy && <Loader2 className="h-4 w-4 animate-spin" />} Confirm and
              save
            </button>
            <button
              type="button"
              onClick={() => setPreview(null)}
              disabled={busy}
              className={`${secondaryBtn} ${btn}`}
            >
              Change
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-4">
          <button
            type="submit"
            disabled={busy || !valid}
            className={`${primaryBtn} ${btn}`}
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />} Check
          </button>
          <span className="ml-3 text-xs text-slate-500">
            Nothing is saved until you confirm.
          </span>
        </div>
      )}
    </form>
  );
}

function TestPaymentForm({ recordId, onDone, onClose }) {
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayLocal());
  return (
    <ActionPanel
      title="Record a test payment"
      values={{ amount, date }}
      valid={Number(amount) > 0 && !!date}
      send={(b, save = {}) =>
        addLedgerTestPayment(recordId, {
          ...b,
          amount: Number(b.amount),
          ...save,
        })
      }
      onDone={onDone}
      onClose={onClose}
    >
      <label className="block">
        <span className={label}>Amount (₹)</span>
        <input
          className={inputCls}
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))}
          placeholder="5000"
          autoFocus
        />
      </label>
      <label className="block">
        <span className={label}>Paid on</span>
        <input
          type="date"
          className={inputCls}
          value={date}
          max={todayLocal()}
          onChange={(e) => setDate(e.target.value)}
        />
      </label>
      <p className="mb-0 self-end text-xs text-slate-500 sm:pb-2">
        Grams use that day's rate. If it isn't set yet, the payment waits.
      </p>
    </ActionPanel>
  );
}

function OpeningForm({ recordId, totalDues, onDone, onClose }) {
  const [g, setG] = useState("");
  const [amount, setAmount] = useState("");
  const [paid, setPaid] = useState("");
  const [note, setNote] = useState("");
  return (
    <ActionPanel
      title="Add an opening balance"
      values={{ grams: g, amount, paid_instalments: paid, note }}
      valid={Number(g) > 0}
      send={(b, save = {}) =>
        addLedgerOpening(recordId, {
          grams: Number(b.grams),
          amount: b.amount === "" ? 0 : Number(b.amount),
          paid_instalments:
            b.paid_instalments === "" ? 0 : Number(b.paid_instalments),
          note: b.note,
          ...save,
        })
      }
      onDone={onDone}
      onClose={onClose}
    >
      <label className="block">
        <span className={label}>Grams already saved</span>
        <input
          className={inputCls}
          inputMode="decimal"
          value={g}
          onChange={(e) => setG(e.target.value.replace(/[^\d.]/g, ""))}
          placeholder="2.067"
          autoFocus
        />
      </label>
      <label className="block">
        <span className={label}>Rupees already paid</span>
        <input
          className={inputCls}
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))}
          placeholder="15000"
        />
      </label>
      <label className="block">
        <span className={label}>Instalments already paid</span>
        <input
          className={inputCls}
          inputMode="numeric"
          value={paid}
          onChange={(e) => setPaid(e.target.value.replace(/\D/g, ""))}
          placeholder={`0 to ${totalDues}`}
        />
      </label>
      <label className="block sm:col-span-3">
        <span className={label}>Note (optional)</span>
        <input
          className={inputCls}
          value={note}
          maxLength={200}
          onChange={(e) => setNote(e.target.value)}
          placeholder="From the paper card"
        />
      </label>
    </ActionPanel>
  );
}

function CorrectionForm({ recordId, entry, decimals, onDone, onClose }) {
  const isPayment = entry.kind === "payment";
  const [amount, setAmount] = useState("");
  const [g, setG] = useState("");
  const [reason, setReason] = useState("");
  const values = isPayment
    ? { line: entry.seq, new_amount: amount, reason }
    : { line: entry.seq, new_grams: g, new_amount: amount, reason };
  return (
    <ActionPanel
      title={`Correct line ${entry.seq} (${dayLabel(entry.entry_date)}, ${
        isPayment ? inr(entry.money_amount) : grams(entry.units, decimals)
      })`}
      values={values}
      valid={reason.trim().length > 0}
      send={(b, save = {}) =>
        correctLedgerLine(recordId, {
          ...save,
          line: b.line,
          reason: b.reason,
          ...(b.new_amount !== "" ? { new_amount: Number(b.new_amount) } : {}),
          ...(b.new_grams !== undefined && b.new_grams !== ""
            ? { new_grams: Number(b.new_grams) }
            : {}),
        })
      }
      onDone={onDone}
      onClose={onClose}
    >
      {isPayment ? (
        <label className="block">
          <span className={label}>Right amount (₹)</span>
          <input
            className={inputCls}
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))}
            placeholder="Leave empty to only reverse"
            autoFocus
          />
        </label>
      ) : (
        <>
          <label className="block">
            <span className={label}>Right grams</span>
            <input
              className={inputCls}
              inputMode="decimal"
              value={g}
              onChange={(e) => setG(e.target.value.replace(/[^\d.]/g, ""))}
              placeholder="Leave empty to only reverse"
              autoFocus
            />
          </label>
          <label className="block">
            <span className={label}>Rupees</span>
            <input
              className={inputCls}
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))}
              placeholder="0"
            />
          </label>
        </>
      )}
      <label className={`block ${isPayment ? "sm:col-span-2" : ""}`}>
        <span className={label}>Reason</span>
        <input
          className={inputCls}
          value={reason}
          maxLength={200}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Amount was 4000"
          required
        />
      </label>
      <p className="mb-0 text-xs text-slate-500 sm:col-span-3">
        The wrong line stays in the ledger. A reversing line is added
        {isPayment
          ? ", then the right amount at the same day's rate."
          : ", then the right grams."}
      </p>
    </ActionPanel>
  );
}

/* --------------------------------- ledger --------------------------------- */

export default function MemberLedger({ recordId, totalDues = 0, onChanged }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [panel, setPanel] = useState(null); // "payment" | "opening" | entry

  const load = useCallback(async () => {
    try {
      const { data: d } = await getMemberLedger(recordId);
      setData(d);
      setLoadError("");
    } catch (err) {
      setLoadError(errMsg(err, "Couldn't load the ledger."));
    } finally {
      setLoading(false);
    }
  }, [recordId]);

  useEffect(() => {
    load();
  }, [load]);

  const done = () => {
    setPanel(null);
    load();
    onChanged?.();
  };

  if (loading)
    return (
      <div className={`${card} flex justify-center p-8`}>
        <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
      </div>
    );
  if (loadError || !data)
    return (
      <div className={`${card} p-5`}>
        <p className="mb-0 flex items-start gap-2 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{" "}
          {loadError || "Couldn't load the ledger."}
        </p>
      </div>
    );

  const L = data.ledger;
  const dec = Number(L.decimals ?? 3);
  const entries = data.entries || [];
  const waiting = data.waiting || [];
  const purity = String(L.rate_key || "")
    .replace(/^gold_/, "")
    .toUpperCase();
  const canOpen = entries.length === 0 && waiting.length === 0;
  const canFix = (e) => !e.reversed && e.kind !== "reversal";

  return (
    <div className={`${card} overflow-hidden`}>
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 px-5 py-4">
        <div>
          <h3 className="mb-0 text-sm font-semibold text-slate-900">
            Gold ledger
          </h3>
          <p className="mb-0 mt-0.5 text-xs text-slate-500">
            {purity ? `${purity} gold, ` : ""}
            {dec} decimals, rounded{" "}
            {L.rounding === "half_up" ? "to nearest" : L.rounding}
          </p>
        </div>
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-right">
          <p className="mb-0 text-xl font-semibold tabular-nums text-amber-900">
            {grams(L.balance_units, dec)}
          </p>
          <p className="mb-0 text-xs tabular-nums text-amber-800">
            {inr(L.balance_money)} paid
          </p>
        </div>
      </div>

      {waiting.length > 0 && (
        <div className="border-b border-amber-200 bg-amber-50 px-5 py-3">
          {waiting.map((p) => (
            <p
              key={p.pending_id}
              className="mb-0 flex items-start gap-2 text-sm text-amber-900"
            >
              <Clock className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                {inr(p.money_amount)} paid on {dayLabel(p.entry_date)} is
                waiting for that day's {purity} rate. It is booked as soon as
                the rate is set.
                {p.error ? ` (Last try failed: ${p.error})` : ""}
              </span>
            </p>
          ))}
        </div>
      )}

      {entries.length === 0 ? (
        <p className="mb-0 px-5 py-6 text-sm text-slate-600">
          No lines yet. Grams are added here when this member pays.
          {canOpen &&
            " If they already saved on a paper card, add an opening balance."}
        </p>
      ) : (
        <>
          {/* Phones: one block per line */}
          <ul className="divide-y divide-slate-100 md:hidden">
            {entries.map((e) => {
              const struck = e.reversed ? "text-slate-400 line-through" : "";
              const selected = panel?.entry_id === e.entry_id;
              return (
                <li
                  key={e.entry_id}
                  className={`flex items-start gap-3 px-5 py-3 text-sm ${selected ? "bg-blue-50" : ""}`}
                >
                  <span className="w-5 pt-0.5 tabular-nums text-slate-500">
                    {e.seq}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`mb-0 ${KIND_CLS[e.kind] || "text-slate-900"} ${struck}`}
                    >
                      {e.kind_label}
                      {e.instalment ? `, instalment ${e.instalment}` : ""}
                    </p>
                    <p
                      className={`mb-0 text-xs tabular-nums text-slate-500 ${struck}`}
                    >
                      {dayLabel(e.entry_date)}
                      {Number(e.money_amount) ? `, ${inr(e.money_amount)}` : ""}
                      {e.rate
                        ? ` @ ${Number(e.rate).toLocaleString("en-IN")}`
                        : ""}
                    </p>
                    {e.reversed && (
                      <span className="mt-1 inline-block rounded-md bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">
                        Corrected
                      </span>
                    )}
                    {e.note && (
                      <p className="mb-0 text-xs text-slate-500">{e.note}</p>
                    )}
                  </div>
                  <div className="text-right">
                    <p
                      className={`mb-0 font-medium tabular-nums ${
                        e.reversed
                          ? struck
                          : Number(e.units) < 0
                            ? "text-rose-700"
                            : "text-slate-900"
                      }`}
                    >
                      {signedGrams(e.units, dec)} g
                    </p>
                    <p className="mb-0 text-xs tabular-nums text-slate-500">
                      Total {Number(e.balance_units_after).toFixed(dec)}
                    </p>
                  </div>
                  {canFix(e) ? (
                    <button
                      type="button"
                      onClick={() => setPanel(selected ? null : e)}
                      aria-label={`Correct line ${e.seq}`}
                      className="-mr-2 flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-blue-700"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                  ) : (
                    <span className="-mr-2 w-9" aria-hidden="true" />
                  )}
                </li>
              );
            })}
          </ul>
          {/* Larger screens: a table */}
          <div className="overflow-x-auto max-md:hidden">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs font-medium text-slate-500">
                  <th className="px-5 py-2 font-medium">Line</th>
                  <th className="px-3 py-2 font-medium">Date</th>
                  <th className="px-3 py-2 font-medium">Entry</th>
                  <th className="px-3 py-2 text-right font-medium">Rupees</th>
                  <th className="px-3 py-2 text-right font-medium">Rate</th>
                  <th className="px-3 py-2 text-right font-medium">Grams</th>
                  <th className="px-3 py-2 text-right font-medium">Total</th>
                  <th className="w-12 px-3 py-2" aria-label="Actions" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {entries.map((e) => {
                  const struck = e.reversed
                    ? "text-slate-400 line-through"
                    : "";
                  const selected = panel?.entry_id === e.entry_id;
                  return (
                    <tr
                      key={e.entry_id}
                      className={selected ? "bg-blue-50" : ""}
                    >
                      <td className="px-5 py-2.5 tabular-nums text-slate-500">
                        {e.seq}
                      </td>
                      <td
                        className={`whitespace-nowrap px-3 py-2.5 text-slate-700 ${struck}`}
                      >
                        {dayLabel(e.entry_date)}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`${KIND_CLS[e.kind] || "text-slate-900"} ${struck}`}
                        >
                          {e.kind_label}
                          {e.instalment ? `, instalment ${e.instalment}` : ""}
                        </span>
                        {e.reversed && (
                          <span className="ml-2 rounded-md bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">
                            Corrected
                          </span>
                        )}
                        {e.note && (
                          <span className="block text-xs text-slate-500">
                            {e.note}
                          </span>
                        )}
                      </td>
                      <td
                        className={`px-3 py-2.5 text-right tabular-nums text-slate-700 ${struck}`}
                      >
                        {Number(e.money_amount) ? inr(e.money_amount) : "-"}
                      </td>
                      <td
                        className={`px-3 py-2.5 text-right tabular-nums text-slate-500 ${struck}`}
                      >
                        {e.rate ? Number(e.rate).toLocaleString("en-IN") : "-"}
                      </td>
                      <td
                        className={`px-3 py-2.5 text-right font-medium tabular-nums ${
                          e.reversed
                            ? struck
                            : Number(e.units) < 0
                              ? "text-rose-700"
                              : "text-slate-900"
                        }`}
                      >
                        {signedGrams(e.units, dec)}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-slate-900">
                        {Number(e.balance_units_after).toFixed(dec)}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {canFix(e) && (
                          <button
                            type="button"
                            onClick={() => setPanel(selected ? null : e)}
                            aria-label={`Correct line ${e.seq}`}
                            title="Correct this line"
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-blue-700"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {panel === "payment" ? (
        <TestPaymentForm
          recordId={recordId}
          onDone={done}
          onClose={() => setPanel(null)}
        />
      ) : panel === "opening" ? (
        <OpeningForm
          recordId={recordId}
          totalDues={totalDues}
          onDone={done}
          onClose={() => setPanel(null)}
        />
      ) : panel ? (
        <CorrectionForm
          key={panel.entry_id}
          recordId={recordId}
          entry={panel}
          decimals={dec}
          onDone={done}
          onClose={() => setPanel(null)}
        />
      ) : (
        (data.test_mode || canOpen) && (
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 px-5 py-3">
            {data.test_mode && (
              <button
                type="button"
                onClick={() => setPanel("payment")}
                className={`${secondaryBtn} ${btn}`}
              >
                <Plus className="h-4 w-4" /> Record a test payment
              </button>
            )}
            {canOpen && (
              <button
                type="button"
                onClick={() => setPanel("opening")}
                className={`${secondaryBtn} ${btn}`}
              >
                <Plus className="h-4 w-4" /> Add an opening balance
              </button>
            )}
            {data.test_mode && (
              <span className="text-xs text-slate-500">
                Test payments work only while the scheme is in test mode.
              </span>
            )}
          </div>
        )
      )}
    </div>
  );
}
