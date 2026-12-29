// src/components/team/TeamInvite.jsx
//
// Team page: inviting a person.
//   InviteDrawer  the side panel with name, WhatsApp number and role.
//   InviteBox     shown after an invite is made: steps, "Send invite on
//                 WhatsApp" (opens WhatsApp with the message typed) and copy
//                 buttons.

import { useEffect, useRef, useState } from "react";
import { Check, ClipboardCopy, Loader2, MessageCircle, X } from "lucide-react";
import { showError } from "../../utils/toast";
import { iconBtn, inputCls, primaryBtn, secondaryBtn } from "./teamUi";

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
      className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium transition ${
        copied
          ? "bg-blue-100 text-blue-700"
          : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
      }`}
    >
      {copied ? (
        <Check className="h-4 w-4" />
      ) : (
        <ClipboardCopy className="h-4 w-4" />
      )}
      {copied ? "Copied" : label}
    </button>
  );
}

export function InviteBox({ name, phone, invite, onClose }) {
  // Opens a WhatsApp chat with this person with the invite already typed,
  // so the owner only has to press Send.
  const sendUrl = `https://wa.me/${phone}?text=${encodeURIComponent(invite.share_text)}`;
  const steps = [
    `Press "Send invite on WhatsApp" and send the message to ${name}.`,
    `${name} taps the link in it. WhatsApp opens with a message already typed. They just press Send.`,
    `${name} gets a question and replies YES. This page then shows them as joined.`,
  ];
  return (
    <div className="rounded-xl border border-blue-200 bg-blue-50 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="mb-0 text-base font-semibold text-slate-900">
            Invite {name} to join
          </p>
          <p className="mb-0 mt-0.5 text-sm text-slate-600">
            The link works only from +{phone} and lasts{" "}
            {invite.expires_in_hours} hours.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className={iconBtn}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <ol className="mt-4 space-y-2">
        {steps.map((s, i) => (
          <li key={i} className="flex items-start gap-3 text-sm text-slate-700">
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-blue-600 text-xs font-semibold text-blue-700">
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
          className={`${primaryBtn} h-9`}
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
        <summary className="cursor-pointer text-sm font-medium text-blue-700">
          See the message they will get
        </summary>
        <p className="mb-0 mt-2 whitespace-pre-line break-words rounded-lg bg-white p-3 text-sm text-slate-700">
          {invite.share_text}
        </p>
      </details>
    </div>
  );
}

export function InviteDrawer({
  open,
  saving,
  onSubmit,
  onClose,
  className = "",
}) {
  const [form, setForm] = useState({ name: "", phone: "", role: "staff" });
  const nameRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    setForm({ name: "", phone: "", role: "staff" });
    const t = setTimeout(() => nameRef.current?.focus(), 50);
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;
  const roles = [
    {
      key: "staff",
      label: "Staff",
      text: "Gets tasks, sends updates and adds scheme members.",
    },
    {
      key: "manager",
      label: "Manager",
      text: "Can also give tasks and see team reports.",
    },
  ];
  return (
    <div
      className={`fixed inset-0 z-50 flex justify-end bg-slate-900/40 ${className}`}
    >
      <button
        type="button"
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 cursor-default"
      />
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="invite-title"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit(form);
        }}
        className="relative flex h-full w-full max-w-md flex-col gap-5 overflow-y-auto bg-white p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="invite-title"
              className="text-lg font-semibold text-slate-900"
            >
              Invite a person
            </h2>
            <p className="mb-0 mt-1 text-sm text-slate-600">
              You'll get a link to send them on WhatsApp. They join when they
              reply YES.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className={iconBtn}
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <label className="text-sm font-medium text-slate-700">
          Name
          <input
            ref={nameRef}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Ravi Kumar"
            maxLength={80}
            required
            className={`${inputCls} mt-1.5 font-normal`}
          />
        </label>
        <label className="text-sm font-medium text-slate-700">
          WhatsApp number
          <input
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            placeholder="10-digit mobile number"
            inputMode="tel"
            required
            className={`${inputCls} mt-1.5 font-normal`}
          />
        </label>
        <fieldset className="space-y-2">
          <legend className="mb-2 text-sm font-medium text-slate-700">
            Role
          </legend>
          {roles.map((r) => (
            <label
              key={r.key}
              className={`flex cursor-pointer gap-3 rounded-lg border p-3 transition ${
                form.role === r.key
                  ? "border-blue-600 bg-blue-50 ring-1 ring-blue-600"
                  : "border-slate-300 hover:bg-slate-50"
              }`}
            >
              <input
                type="radio"
                name="invite-role"
                value={r.key}
                checked={form.role === r.key}
                onChange={() => setForm({ ...form, role: r.key })}
                className="mt-1 accent-blue-600"
              />
              <span>
                <span className="block text-sm font-semibold text-slate-900">
                  {r.label}
                </span>
                <span className="text-sm text-slate-600">{r.text}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <div className="mt-auto flex gap-2 pt-2">
          <button
            type="submit"
            disabled={saving}
            className={`${primaryBtn} h-11 flex-1`}
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            Create invite link
          </button>
          <button
            type="button"
            onClick={onClose}
            className={`${secondaryBtn} h-11`}
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
