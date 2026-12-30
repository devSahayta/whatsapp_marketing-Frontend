// src/components/team/TeamToday.jsx
//
// Team page: the blue "Today" banner at the top. One sentence about what
// needs attention (work due today, late work, invites not accepted yet), with
// buttons to act on it, and today's gold rate on the right when the gold
// scheme is on. Data comes from GET /api/ops/today (loaded by TeamPage).

const inr = (n) =>
  `₹${Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

const plural = (n, one, many) => (n === 1 ? one : many);

/** "2 hours", "1 day" … how long ago a due time passed. */
function lateBy(iso, now = Date.now()) {
  const ms = Math.max(0, now - new Date(iso).getTime());
  const mins = Math.round(ms / 60000);
  if (mins < 60)
    return `${Math.max(mins, 1)} ${plural(Math.max(mins, 1), "minute", "minutes")}`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} ${plural(hours, "hour", "hours")}`;
  const days = Math.round(hours / 24);
  return `${days} ${plural(days, "day", "days")}`;
}

function dayLine(today) {
  if (!today) return "";
  const d = new Date(`${today}T12:00:00Z`);
  return d.toLocaleDateString("en-IN", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

function timeOf(iso, tz) {
  return new Date(iso).toLocaleTimeString("en-IN", {
    timeZone: tz || "Asia/Kolkata",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** The banner's sentence, built from the counts. */
export function todaySentence(data) {
  if (!data) return "";
  const { counts = {}, late_tasks = [], waiting = [] } = data;
  const parts = [];
  if (counts.due_today > 0) {
    parts.push(
      `${counts.due_today} ${plural(counts.due_today, "task is", "tasks are")} due today.`,
    );
  }
  if (counts.late > 0 && late_tasks[0]) {
    const t = late_tasks[0];
    const who = t.staff_name ? `${t.staff_name}'s task` : "The task";
    let s = `${who} "${t.title}" is ${lateBy(t.due_at)} late`;
    if (counts.late > 1) {
      const more = counts.late - 1;
      s += `, and ${more} more ${plural(more, "task is", "tasks are")} late`;
    }
    parts.push(`${s}.`);
  }
  if (waiting.length === 1) {
    parts.push(`${waiting[0].name} hasn't accepted the invite yet.`);
  } else if (waiting.length > 1) {
    parts.push(`${waiting.length} people haven't accepted their invites yet.`);
  }
  if (!parts.length) {
    return counts.open > 0
      ? `Nothing is late. ${counts.open} open ${plural(counts.open, "task", "tasks")}, none due today.`
      : "All clear. No open tasks right now.";
  }
  return parts.join(" ");
}

const bannerBtn =
  "inline-flex h-9 items-center rounded-lg bg-blue-600 px-3 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-60";
const bannerBtnLight =
  "inline-flex h-9 items-center rounded-lg border border-blue-200 bg-white px-3 text-sm font-medium text-blue-700 transition hover:bg-blue-50 disabled:opacity-60";

export default function TeamToday({
  data,
  loading,
  onSeeLate,
  onResendInvite,
  onSeeInvites,
  onChangeRate,
  resending,
}) {
  if (!data) {
    return (
      <section
        aria-label="Today"
        aria-busy={loading ? "true" : "false"}
        className="h-[148px] animate-pulse rounded-xl bg-blue-100"
      />
    );
  }
  const rates = data.rates?.values?.length ? data.rates : null;
  const waiting = data.waiting || [];
  const setToday = rates?.values?.filter((v) => v.is_today) || [];
  const lastSet = setToday
    .map((v) => v.set_at)
    .filter(Boolean)
    .sort()
    .pop();

  return (
    <section
      aria-label="Today"
      className="flex flex-col overflow-hidden rounded-xl border border-blue-100 bg-blue-50 text-blue-900 lg:flex-row"
    >
      <div className="min-w-0 flex-[2] px-6 py-5">
        <p className="mb-0 text-sm text-[#3B5BA5]">{dayLine(data.today)}</p>
        <p className="mb-0 text-[inherit] mt-2 max-w-2xl text-lg font-semibold leading-snug sm:text-xl">
          {todaySentence(data)}
        </p>
        {(data.counts?.late > 0 || waiting.length > 0) && (
          <div className="mt-4 flex flex-wrap gap-2">
            {data.counts?.late > 0 && (
              <button type="button" onClick={onSeeLate} className={bannerBtn}>
                See late work
              </button>
            )}
            {waiting.length === 1 ? (
              <button
                type="button"
                onClick={() => onResendInvite(waiting[0].staff_id)}
                disabled={resending}
                className={data.counts?.late > 0 ? bannerBtnLight : bannerBtn}
              >
                Resend {waiting[0].name}'s invite
              </button>
            ) : waiting.length > 1 ? (
              <button
                type="button"
                onClick={onSeeInvites}
                className={data.counts?.late > 0 ? bannerBtnLight : bannerBtn}
              >
                See waiting invites
              </button>
            ) : null}
          </div>
        )}
      </div>

      {rates && (
        <div className="flex flex-1 flex-col justify-center gap-3 border-t border-amber-200 bg-amber-100 px-6 py-5 text-amber-900 lg:border-l lg:border-t-0">
          <div className="flex items-baseline justify-between gap-3">
            <p className="mb-0 text-[inherit] text-sm font-semibold">
              Gold rate today
            </p>
            <button
              type="button"
              onClick={onChangeRate}
              className="text-sm text-amber-800 underline underline-offset-4 hover:text-amber-900"
            >
              {setToday.length ? "Change" : "Set rate"}
            </button>
          </div>
          <div className="flex flex-wrap gap-x-8 gap-y-2">
            {rates.values.map((v) => (
              <div key={v.key}>
                <p className="mb-0 text-xs text-amber-800">
                  {v.label} per gram
                </p>
                <p className="mb-0 text-[inherit] text-2xl font-semibold tabular-nums tracking-tight">
                  {v.value == null ? "Not set" : inr(v.value)}
                </p>
                {v.change != null && v.change !== 0 && (
                  <p className="mb-0 text-xs tabular-nums text-amber-800">
                    {v.change > 0 ? "Up" : "Down"} {inr(Math.abs(v.change))}
                  </p>
                )}
              </div>
            ))}
          </div>
          <p className="mb-0 text-xs text-amber-800">
            {lastSet
              ? `Set today at ${timeOf(lastSet, data.timezone)}`
              : rates.values.some((v) => v.value != null)
                ? "Not set today yet. Showing the last rate."
                : "No rate set yet."}
          </p>
        </div>
      )}
    </section>
  );
}
