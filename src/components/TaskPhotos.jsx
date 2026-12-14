// src/components/TaskPhotos.jsx
//
// Photo proof for one task (Tasks tab on the Team page). Photos are kept
// privately for 30 days; the links from the server work for 10 minutes, so
// they are fetched each time this opens. The owner can delete a photo.

import { useCallback, useEffect, useState } from "react";
import { Camera, ImageOff, Loader2, Trash2, X } from "lucide-react";
import { getTaskPhotos, deleteTaskPhoto } from "../api/ops";
import { showError, showSuccess } from "../utils/toast";

function when(iso, tz) {
  if (!iso) return "";
  return new Date(iso).toLocaleString("en-IN", {
    timeZone: tz || "Asia/Kolkata",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function TaskPhotos({ task, timezone, onClose, onChanged }) {
  const [photos, setPhotos] = useState(null);
  const [error, setError] = useState(null);
  const [deleting, setDeleting] = useState(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const r = await getTaskPhotos(task.task_id);
      setPhotos(r.data.photos || []);
    } catch (err) {
      setError(
        err?.response?.data?.error ||
          "Couldn't load the photos. Please try again.",
      );
    }
  }, [task.task_id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const remove = async (photo) => {
    if (
      !window.confirm(
        "Delete this photo? It will be removed for good and can't be brought back.",
      )
    )
      return;
    setDeleting(photo.photo_id);
    try {
      await deleteTaskPhoto(photo.photo_id);
      showSuccess("Photo deleted");
      await load();
      onChanged?.();
    } catch (err) {
      showError(err?.response?.data?.error || "Couldn't delete the photo.");
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Task photos"
    >
      <div
        className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 flex items-start justify-between gap-3 border-b border-gray-100 bg-white px-5 py-4">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-indigo-600">
              <Camera className="h-3.5 w-3.5" /> Photo proof
            </p>
            <h3 className="mt-0.5 truncate text-base font-semibold text-slate-900">
              {task.title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          {error ? (
            <p className="text-sm text-rose-600">
              {error}{" "}
              <button
                type="button"
                onClick={load}
                className="font-medium underline"
              >
                Try again
              </button>
            </p>
          ) : !photos ? (
            <div className="flex justify-center p-8">
              <Loader2 className="h-6 w-6 animate-spin text-indigo-600" />
            </div>
          ) : !photos.length ? (
            <p className="py-6 text-center text-sm text-slate-500">
              {task.proof_required
                ? "No photo yet. The task will be finished when the photo is sent on WhatsApp."
                : "No photos for this task."}
            </p>
          ) : (
            photos.map((p) => (
              <figure
                key={p.photo_id}
                className="overflow-hidden rounded-xl border border-gray-200"
              >
                {p.url ? (
                  <a href={p.url} target="_blank" rel="noreferrer">
                    <img
                      src={p.url}
                      alt={p.caption || `Photo for ${task.title}`}
                      className="max-h-[55vh] w-full bg-slate-50 object-contain"
                    />
                  </a>
                ) : (
                  <div className="flex items-center justify-center gap-2 bg-slate-50 p-8 text-sm text-slate-500">
                    <ImageOff className="h-4 w-4" />
                    {p.status === "deleted"
                      ? "This photo was deleted."
                      : "This photo has expired (photos are kept for 30 days)."}
                  </div>
                )}
                <figcaption className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs text-slate-500">
                  <span>
                    {p.sent_by ? (
                      <b className="font-medium text-slate-700">{p.sent_by}</b>
                    ) : (
                      "Sent"
                    )}{" "}
                    · {when(p.created_at, timezone)}
                    {p.caption ? ` · "${p.caption}"` : ""}
                    {p.url
                      ? ` · kept until ${when(p.expires_at, timezone)}`
                      : ""}
                  </span>
                  {p.url && (
                    <button
                      type="button"
                      onClick={() => remove(p)}
                      disabled={deleting === p.photo_id}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-medium text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                    >
                      {deleting === p.photo_id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                      Delete
                    </button>
                  )}
                </figcaption>
              </figure>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
