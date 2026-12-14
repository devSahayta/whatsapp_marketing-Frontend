// src/components/TeamGuide.jsx
//
// Team (Operations Assistant): the "How it works" tab on the Team page.
// A plain guide for the owner, plus a Hinglish cheat sheet the owner can copy
// and forward to the team on WhatsApp. Static content, no API calls.
//
// Keep this in step with what is live. VOICE_SOON = true marks voice notes
// as "coming soon" (they went live with Phase 4).

import { useState } from "react";
import {
  Bell,
  Check,
  ClipboardCopy,
  ClipboardList,
  Coins,
  MessageSquareText,
  Mic,
  ShieldCheck,
  UserPlus,
} from "lucide-react";
import { showError } from "../utils/toast";

const VOICE_SOON = false;

const Section = ({ icon: Icon, title, badge, children }) => (
  <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
    <div className="flex items-center gap-3">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50">
        <Icon className="h-5 w-5 text-indigo-600" />
      </div>
      <h2 className="text-base font-semibold text-slate-900">{title}</h2>
      {badge && (
        <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
          {badge}
        </span>
      )}
    </div>
    <div className="mt-3 space-y-3 text-sm text-slate-700">{children}</div>
  </section>
);

const Table = ({ head, rows }) => (
  <div className="overflow-x-auto rounded-xl border border-slate-100">
    <table className="w-full text-left text-sm">
      <thead className="bg-slate-50 text-xs text-slate-500">
        <tr>
          {head.map((h) => (
            <th key={h} className="px-3 py-2 font-medium">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100">
        {rows.map((r, i) => (
          <tr key={i}>
            {r.map((c, j) => (
              <td
                key={j}
                className={`px-3 py-2 align-top ${j === 0 ? "text-slate-900" : "text-slate-600"}`}
              >
                {c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const Code = ({ children }) => (
  <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[13px] font-medium text-slate-800">
    {children}
  </code>
);

// The cheat sheet as plain WhatsApp text (bold with *…*), for copying.
const STAFF_TEXT = [
  "*Samvaadik Assistant – kaise use karein*",
  "",
  "Apna kaam WhatsApp pe. Koi app nahi, koi login nahi. English, Hindi ya Hinglish – jaise aap normally likhte ho.",
  "",
  "*Roz ka kaam*",
  "• *tasks* – aapke saare open tasks, number ke saath",
  "• *done 2* ya *2 ho gaya* – list ka task no. 2 done",
  "• Task mein kuch maanga ho (jaise update ya time) to wo reply mein bhejo – kuch missing ho to assistant batayega, poora hone par jisne task diya usko message chala jaata hai",
  '• "Mehta ji ko call kar diya, size 14 chahiye" – aapka update save ho jaata hai',
  '• "Mujhe 4 baje yaad dilana stock list bhejna" – 4 baje reminder aayega',
  VOICE_SOON
    ? "• Voice note – jaldi aa raha hai: bol ke bhi kaam bata paayenge"
    : '• Voice note bhejo – assistant pehle dikhayega "Heard: …" (2 minute tak)',
  '• Task mein "photo needed" likha ho to kaam ki photo bhejo – photo aate hi task done ho jaata hai',
  "",
  "*Assistant khud kab message karega*",
  "• Subah: aaj ke aapke tasks",
  '• Shaam: "Aaj kya kaam hua?" – ek line mein update bhej dein',
  "• Reminder aur naya task aane par",
  "Message ke neeche buttons honge (Mark done, Show my tasks) – bas tap karein.",
  "",
  "Chat naye se shuru karni ho to *reset* bhejein.",
].join("\n");

function CopyStaffSheet() {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(STAFF_TEXT);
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
      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
        copied
          ? "bg-emerald-100 text-emerald-700"
          : "bg-indigo-600 text-white hover:bg-indigo-700"
      }`}
    >
      {copied ? (
        <Check className="h-3.5 w-3.5" />
      ) : (
        <ClipboardCopy className="h-3.5 w-3.5" />
      )}
      {copied ? "Copied!" : "Copy for staff"}
    </button>
  );
}

export default function TeamGuide() {
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-indigo-100 bg-indigo-50 p-5">
        <h2 className="text-base font-semibold text-indigo-900">
          Run your team's daily work on WhatsApp
        </h2>
        <p className="mt-1 text-sm text-indigo-800">
          Give tasks, get updates, send reminders and see who did what, all by
          chatting with the Samvaadik assistant. Your team needs no app and no
          login, just WhatsApp. They can write in English, Hindi or Hinglish.
        </p>
      </div>

      <Section icon={UserPlus} title="1. Add your team">
        <ol className="list-decimal space-y-1.5 pl-5">
          <li>
            Switch on <b>Team feature</b> at the top of this page.
          </li>
          <li>
            In <b>Team members</b>, add each person: name, WhatsApp number and
            role. A <b>Manager</b> can give work to the team. <b>Staff</b> see
            and update only their own work.
          </li>
          <li>
            Press <b>Send invite on WhatsApp</b> and send the message to that
            person.
          </li>
          <li>
            They tap the link, press Send and reply <b>YES</b>. The list then
            shows <b>Joined</b>.
          </li>
        </ol>
      </Section>

      <Section
        icon={MessageSquareText}
        title="2. Give work and check on your team"
      >
        <p>
          Message the Samvaadik assistant from your linked WhatsApp number, the
          same way you would message a person:
        </p>
        <ul className="list-disc space-y-1 pl-5 text-slate-600">
          <li>"Ravi ko bolo kal 11 baje tak invoice bhej de"</li>
          <li>"Imran: call Mehta ji today, he needs size 14"</li>
          <li>
            "Remind Ravi at 4 pm to send the stock list. If it's not done by 6,
            tell me."
          </li>
          <li>"What did Ravi do today?"</li>
        </ul>
        <p>
          The assistant creates the task and tells the person on WhatsApp. Quick
          words you can send:
        </p>
        <Table
          head={["You send", "You get"]}
          rows={[
            [<Code key="t">tasks</Code>, "All open tasks in the team"],
            [
              <Code key="s">summary</Code>,
              "Today's summary: done, overdue, stuck, and who hasn't sent an update",
            ],
          ]}
        />
        <p className="font-medium text-slate-800">When a task is finished</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            If the task asks for something specific (for example "send the
            project update with the time needed"), the assistant checks the
            person's reply against it. If something is missing, it tells them
            what is still needed and who asked for it. It does not mark the task
            done yet.
          </li>
          <li>
            When the reply covers everything, the task is marked done and the
            person who gave it (you or the manager) gets a WhatsApp message with
            the reply.
          </li>
          <li>
            If the person says they can't give the missing part, the task is
            still closed. The message then shows what is <b>still missing</b>.
          </li>
          <li>
            This message reaches you even if you haven't chatted with the
            assistant in the last 24 hours. Tap <b>Show team tasks</b> on it to
            see the team's open work.
          </li>
        </ul>
        <p className="font-medium text-slate-800">Photo proof</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Ask for a photo when you give the task, for example "Ravi ko bolo
            showcase saaf kare, photo bhejna".
          </li>
          <li>
            The person finishes the task by sending a photo of the work on
            WhatsApp. Saying "done" without the photo is not enough: the
            assistant asks for the photo first.
          </li>
          <li>
            You (or the manager who gave it) get the photo on WhatsApp, even if
            you haven't chatted with the assistant in the last 24 hours.
          </li>
          <li>
            A manager or you can still close the task without a photo if needed.
          </li>
          <li>
            Saving photos and closing the task costs no credits. A note written
            with the photo is read by the assistant, like a normal message.
          </li>
        </ul>
        <p className="text-xs text-slate-500">
          The <b>Tasks</b> tab on this page shows every task. You can filter it
          by person, date and status, and open the photos sent for a task.
        </p>
      </Section>

      <Section icon={Bell} title="3. Automatic daily messages">
        <Table
          head={["When (default)", "Who gets it", "What"]}
          rows={[
            [
              "9:30 am",
              "Each team member with open tasks",
              "Morning task list",
            ],
            [
              "6:30 pm",
              "Each team member with open tasks",
              "Evening check-in, asking for a work update",
            ],
            ["8:00 pm", "You", "Daily team summary"],
          ]}
        />
        <p className="text-xs text-slate-500">
          Change the times or switch any of them off under{" "}
          <b>Team members → Team daily messages</b>. People with no open tasks
          are not disturbed. Reminders arrive at the time they were set for.
        </p>
      </Section>

      <Section
        icon={Mic}
        title="4. Voice notes"
        badge={VOICE_SOON ? "Coming soon" : null}
      >
        <p>
          Your team can speak instead of typing, in Hindi, Hinglish or English.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Every reply starts with what the assistant heard ("Heard: …"), so
            any mistake is easy to spot.
          </li>
          <li>
            Before giving someone a task or a reminder from a voice note, it
            says what it understood and asks for a <b>yes</b> first.
          </li>
          <li>
            If the voice note is unclear or too noisy, it asks the person to say
            it again or type it. It never guesses a task.
          </li>
          <li>Voice notes can be up to 2 minutes long.</li>
          <li>
            A voice note costs a little more than a typed message, because the
            audio is first turned into text.
          </li>
        </ul>
      </Section>

      <Section icon={Coins} title="5. Credits">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            Team chats use <b>your</b> Samvaadik credits, the same way as the
            Samvaadik assistant.
          </li>
          <li>
            <b>Free:</b> daily messages, reminders, button taps, and short words
            like <Code>tasks</Code>, <Code>done 2</Code> and{" "}
            <Code>summary</Code>.
          </li>
          <li>
            When a task asks for something specific, the assistant checks the
            reply to it, so <Code>done 2</Code> for that task uses credits like
            a normal chat.
          </li>
          <li>
            If your credits run out, the team assistant pauses. You get an alert
            (bell icon), and a WhatsApp message if you have chatted with the
            assistant in the last 24 hours. Top up and it starts again.
          </li>
        </ul>
      </Section>

      <Section
        icon={ClipboardList}
        title="6. Cheat sheet for your team (Hinglish)"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-slate-600">
            Copy this and send it to your team on WhatsApp.
          </p>
          <CopyStaffSheet />
        </div>
        <Table
          head={["Aap bhejo", "Kya hota hai"]}
          rows={[
            [
              <Code key="a">tasks</Code>,
              "Aapke saare open tasks, number ke saath",
            ],
            [
              <span key="b">
                <Code>done 2</Code> ya <Code>2 ho gaya</Code>
              </span>,
              "List ka task no. 2 done ho jaata hai",
            ],
            [
              '"Project update: 3 kaam, 2 din lagenge"',
              "Task mein jo maanga tha wo bhejo. Kuch missing ho to assistant batayega kya chahiye. Poora hone par task done aur jisne task diya usko message chala jaata hai",
            ],
            [
              '"Mehta ji ko call kar diya, size 14 chahiye"',
              "Aapka update save ho jaata hai",
            ],
            [
              '"Mujhe 4 baje yaad dilana stock list bhejna"',
              "4 baje reminder aayega",
            ],
            [
              VOICE_SOON ? "Voice note (jaldi aa raha hai)" : "Voice note",
              'Bol ke bhi kaam bata sakte ho. Assistant pehle dikhayega "Heard: …"',
            ],
            [
              "Photo bhejo",
              'Task mein "photo needed" ho to kaam ki photo bhejo. Photo aate hi task done aur jisne task diya usko photo chali jaati hai',
            ],
            [<Code key="r">reset</Code>, "Chat naye se shuru"],
          ]}
        />
        <p className="text-xs text-slate-500">
          Subah aapke tasks ki list aur shaam ko "Aaj kya kaam hua?" message
          aayega. Message ke neeche buttons (Mark done, Show my tasks) bas tap
          karein.
        </p>
      </Section>

      <Section icon={ShieldCheck} title="7. Privacy and good to know">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            When they join, team members agree that you and their manager can
            see their tasks and updates.
          </li>
          <li>Removing a person on this page stops their messages at once.</li>
          <li>
            Photos sent as proof are stored privately and deleted automatically
            after 30 days. You can delete a photo sooner from the <b>Tasks</b>{" "}
            tab.
          </li>
          <li>One WhatsApp number can belong to only one business.</li>
          <li>
            The assistant only helps with your business's work. It politely
            declines other topics.
          </li>
        </ul>
      </Section>
    </div>
  );
}
