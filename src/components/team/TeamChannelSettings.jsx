// src/components/team/TeamChannelSettings.jsx
//
// Team page → Settings tab → "WhatsApp number" (Phase 8).
// Which number the team talks to: the Samvaadik number (default) or the
// business's own number from its connected WhatsApp account:
//   - a team-only number (a second number in the account), or
//   - the number customers already use (team members go to the team
//     assistant, customers keep reaching the chatbot).
// Steps: choose the number → send the team messages to WhatsApp for approval
// → move the team (each person replies YES on the new number) → switch back
// any time. Shown only when we have switched the feature on for the account.

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Phone,
  RefreshCw,
} from "lucide-react";
import {
  checkOpsChannelTemplates,
  chooseOpsChannelNumber,
  getOpsChannel,
  getOpsChannelNumbers,
  moveTeamToOwnNumber,
  moveTeamToSharedNumber,
  submitOpsChannelTemplates,
} from "../../api/ops";
import { showError, showSuccess } from "../../utils/toast";
import { errMsg, primaryBtn, secondaryBtn } from "./teamUi";

const primary = `${primaryBtn} h-10`;
const secondary = `${secondaryBtn} h-10`;

function NumberPicker({ onPicked, onCancel }) {
  const [numbers, setNumbers] = useState(null);
  const [picked, setPicked] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getOpsChannelNumbers()
      .then((res) => setNumbers(res.data.numbers || []))
      .catch((err) => {
        showError(errMsg(err, "Could not load your WhatsApp numbers."));
        onCancel();
      });
    // load once when the picker opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      const res = await chooseOpsChannelNumber(picked);
      onPicked(res.data);
      showSuccess("Number saved.");
    } catch (err) {
      showError(errMsg(err, "Could not save that number."));
    } finally {
      setSaving(false);
    }
  };

  if (!numbers) {
    return (
      <div className="mt-4 flex items-center gap-2 text-sm text-gray-500">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading your numbers…
      </div>
    );
  }
  return (
    <div className="mt-4 space-y-2">
      <p className="text-sm text-gray-700">
        Numbers in your connected WhatsApp account:
      </p>
      {numbers.length === 0 && (
        <p className="text-sm text-gray-500">No numbers found.</p>
      )}
      {numbers.map((n) => (
        <label
          key={n.phone_number_id}
          className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${
            picked === n.phone_number_id
              ? "border-blue-600 bg-blue-50"
              : "border-gray-200"
          } ${!n.usable ? "cursor-not-allowed opacity-50" : ""}`}
        >
          <input
            type="radio"
            name="team-number"
            className="mt-1"
            disabled={!n.usable}
            checked={picked === n.phone_number_id}
            onChange={() => setPicked(n.phone_number_id)}
          />
          <div>
            <p className="text-sm font-medium text-gray-900">
              {n.number}
              {n.name ? ` · ${n.name}` : ""}
            </p>
            <p className="mt-0.5 text-xs text-gray-500">
              {n.same_as_customers
                ? "The number your customers use. Your team members reach the team assistant; customers keep reaching your chatbot."
                : "A team-only number. Everyone who writes to it reaches the team assistant."}
              {!n.connected && " This number is not fully set up on WhatsApp yet."}
              {n.is_samvaadik
                ? " This is the Samvaadik number your team already uses."
                : !n.usable && " Already used by another account."}
            </p>
          </div>
        </label>
      ))}
      <div className="flex gap-2 pt-2">
        <button
          type="button"
          className={primary}
          disabled={!picked || saving}
          onClick={save}
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />} Use this number
        </button>
        <button type="button" className={secondary} onClick={onCancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}

function Progress({ templates }) {
  if (!templates) return null;
  const pct = Math.round((templates.approved / templates.total) * 100) || 0;
  return (
    <div className="mt-3">
      <div className="flex justify-between text-xs text-gray-600">
        <span>Team messages approved by WhatsApp</span>
        <span>
          {templates.approved} of {templates.total}
        </span>
      </div>
      <div className="mt-1 h-2 rounded-full bg-gray-100">
        <div
          className="h-2 rounded-full bg-blue-600"
          style={{ width: `${pct}%` }}
        />
      </div>
      {templates.problems?.length > 0 && (
        <ul className="mt-2 space-y-1 text-xs text-red-600">
          {templates.problems.map((p) => (
            <li key={p.key}>
              {p.key}: {p.status}
              {p.reason ? ` (${p.reason})` : ""}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function TeamChannelSettings({ onAvailable }) {
  const [view, setView] = useState(null);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState("");

  const load = () =>
    getOpsChannel()
      .then((res) => setView(res.data))
      .catch(() => setView({ available: false }));

  useEffect(() => {
    load();
  }, []);

  // the Settings menu lists this section only when it is switched on
  useEffect(() => {
    if (view && onAvailable) onAvailable(!!view.available);
  }, [view, onAvailable]);

  const run = async (key, fn, ok, confirmText) => {
    if (confirmText && !window.confirm(confirmText)) return;
    setBusy(key);
    try {
      const res = await fn();
      setView(res.data);
      if (res.data?.errors?.length) {
        showError(
          `${res.data.errors.length} message(s) could not be sent to WhatsApp. See the list below.`,
        );
      } else if (ok) showSuccess(ok);
    } catch (err) {
      showError(errMsg(err, "Something went wrong."));
    } finally {
      setBusy("");
    }
  };

  if (!view?.available) return null;
  const c = view.channel;
  const live = view.using === "own";
  const approved = view.templates?.templates_status === "approved" ||
    (view.templates && view.templates.approved === view.templates.total);
  const waitingCount = Object.values(view.waiting || {}).reduce((a, b) => a + b, 0);

  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="flex items-center gap-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50">
          <Phone className="h-5 w-5 text-blue-600" />
        </div>
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            WhatsApp number
          </h2>
          <p className="mt-0.5 text-sm text-slate-600">
            The number your team talks to the assistant on.
          </p>
        </div>
      </div>

      <div className="mt-4 rounded-xl bg-gray-50 p-3 text-sm text-gray-800">
        {live ? (
          <>
            Your team uses <b>your own number {c.number}</b>
            {c.layout === "same_as_customers"
              ? " (the same number as your customers)."
              : " (team only)."}{" "}
            WhatsApp bills its messages to your own WhatsApp account.
          </>
        ) : (
          <>
            Your team uses the <b>Samvaadik number {view.shared_number}</b>.
            Team members see it as "Sahayta".
          </>
        )}
      </div>

      {c?.token_ends_soon && (
        <p className="mt-3 flex items-start gap-2 text-sm text-amber-700">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          Your WhatsApp connection to Meta ends soon. Reconnect WhatsApp in
          Integrations, otherwise your team moves back to the Samvaadik number.
        </p>
      )}
      {c?.status === "error" && c.last_error && !c.last_error.startsWith("token_warned") && (
        <p className="mt-3 flex items-start gap-2 text-sm text-red-600">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          {c.last_error} Your team was moved back to the Samvaadik number.
        </p>
      )}

      {live && (
        <div className="mt-3 text-sm text-gray-700">
          <p>
            {view.moved?.active || 0} connected on this number
            {view.moved?.pending
              ? `, ${view.moved.pending} not replied YES yet (they still get their messages on the Samvaadik number)`
              : ""}
            .
          </p>
          {waitingCount > 0 && (
            <p className="mt-1 text-amber-700">
              {waitingCount} message(s) waiting for WhatsApp to approve a team
              message.
            </p>
          )}
          <button
            type="button"
            className={`${secondary} mt-3`}
            disabled={!!busy}
            onClick={() =>
              run(
                "back",
                moveTeamToSharedNumber,
                "Your team is back on the Samvaadik number.",
                "Move your team back to the Samvaadik number? They are told on WhatsApp. People who joined on your number after the move will need a new invite.",
              )
            }
          >
            {busy === "back" && <Loader2 className="h-4 w-4 animate-spin" />}
            Switch back to the Samvaadik number
          </button>
        </div>
      )}

      {!live && !picking && (
        <div className="mt-3">
          {c ? (
            <div className="text-sm text-gray-700">
              <p>
                Your number: <b>{c.number}</b>
                {c.layout === "same_as_customers"
                  ? " (same as your customers)"
                  : " (team only)"}
              </p>
              <Progress templates={view.templates} />
              {(c.status === "draft" ||
                (view.templates && view.templates.missing > 0) ||
                view.templates?.problems?.length > 0) && (
                <>
                  <p className="mt-3 text-xs text-gray-500">
                    The team's messages (new task, reminder, daily list…) must be
                    approved by WhatsApp for your number. This takes a few hours
                    to 2 days. Your team keeps using the Samvaadik number until
                    then.
                  </p>
                  <button
                    type="button"
                    className={`${primary} mt-3`}
                    disabled={!!busy}
                    onClick={() =>
                      run(
                        "submit",
                        submitOpsChannelTemplates,
                        "Sent to WhatsApp for approval.",
                      )
                    }
                  >
                    {busy === "submit" && <Loader2 className="h-4 w-4 animate-spin" />}
                    Send team messages for approval
                  </button>
                </>
              )}
              {c.status === "templates_pending" && !approved && (
                <button
                  type="button"
                  className={`${secondary} mt-3`}
                  disabled={!!busy}
                  onClick={() => run("check", checkOpsChannelTemplates)}
                >
                  {busy === "check" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4" />
                  )}
                  Check now
                </button>
              )}
              {approved && (
                <div className="mt-3">
                  <p className="flex items-center gap-2 text-sm text-green-700">
                    <CheckCircle2 className="h-4 w-4" /> All team messages are
                    approved.
                  </p>
                  <button
                    type="button"
                    className={`${primary} mt-3`}
                    disabled={!!busy}
                    onClick={() =>
                      run(
                        "live",
                        moveTeamToOwnNumber,
                        "Your team is moving. Each person gets a message on your number to reply YES.",
                        `Move your team to ${c.number}? Each person gets a WhatsApp message from this number asking them to reply YES. Until they do, they keep getting their messages on the Samvaadik number.`,
                      )
                    }
                  >
                    {busy === "live" && <Loader2 className="h-4 w-4 animate-spin" />}
                    Move my team to this number
                  </button>
                </div>
              )}
              <button
                type="button"
                className="mt-3 block text-xs font-medium text-blue-600 hover:underline"
                onClick={() => setPicking(true)}
              >
                Use a different number
              </button>
            </div>
          ) : (
            <button
              type="button"
              className={primary}
              onClick={() => setPicking(true)}
            >
              Use my own number
            </button>
          )}
        </div>
      )}

      {picking && (
        <NumberPicker
          onPicked={(data) => {
            setView(data);
            setPicking(false);
          }}
          onCancel={() => setPicking(false)}
        />
      )}

      <p className="mt-4 text-xs text-slate-500">
        Your own Samvaadik assistant (campaigns, templates) stays on the
        Samvaadik number. Messages to customers always go from your own
        WhatsApp account, as before.
      </p>
    </section>
  );
}
