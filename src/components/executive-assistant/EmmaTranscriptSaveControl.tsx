"use client";

import { useEffect, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";

import { FolderDown, Save, X } from "lucide-react";

import { cn } from "@/lib/utils";
import type { AssistantChatMessage } from "@/lib/ai-operating-assistant/types";
import {
  buildExecutiveTranscriptEntries,
  defaultEmmaTranscriptFilename,
  EMMA_TRANSCRIPT_FOLDER_PATH,
  formatExecutiveTranscript,
  normalizeTranscriptFilename,
  transcriptFolderSegments,
  type ExecutiveSpokenLine,
} from "@/lib/executive-assistant-transcript";
import { saveFileToFolderPath } from "@/lib/pdf-file-storage";

export type EmmaTranscriptSaveControlProps = {
  messages: AssistantChatMessage[];
  spokenLines: ExecutiveSpokenLine[];
  /** Compact full-width button for the Emma RHS pane. */
  compact?: boolean;
  className?: string;
};

export default function EmmaTranscriptSaveControl({
  messages,
  spokenLines,
  compact = false,
  className,
}: EmmaTranscriptSaveControlProps) {
  const [open, setOpen] = useState(false);
  const [filenameMode, setFilenameMode] = useState<"auto" | "custom">("auto");
  const [customFilename, setCustomFilename] = useState("");
  const [folderPath, setFolderPath] = useState(EMMA_TRANSCRIPT_FOLDER_PATH);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedName, setSavedName] = useState<string | null>(null);
  const [autoPreview, setAutoPreview] = useState(defaultEmmaTranscriptFilename);

  const entries = buildExecutiveTranscriptEntries({ messages, spokenLines });
  const chatCount = entries.filter((entry) => entry.source === "chat").length;
  const spokenCount = entries.filter((entry) => entry.source === "spoken").length;

  function openSave() {
    setAutoPreview(defaultEmmaTranscriptFilename());
    setError(null);
    setSavedName(null);
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !saving) setOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, saving]);

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (entries.length === 0 || saving) {
      setError("Send a message or speak with Emma before saving.");
      return;
    }

    const now = new Date();
    const filename =
      filenameMode === "auto"
        ? defaultEmmaTranscriptFilename(now)
        : normalizeTranscriptFilename(customFilename, now);
    const folderSegments = transcriptFolderSegments(folderPath);
    const blob = new Blob([formatExecutiveTranscript(entries, now)], { type: "text/plain" });

    setSaving(true);
    setError(null);
    setSavedName(null);
    try {
      const upload = await saveFileToFolderPath({
        blob,
        filename,
        folderSegments,
        mimeType: "text/plain",
      });
      if (!upload.ok) {
        throw new Error(upload.error ?? "Could not save transcript to Internal Files.");
      }
      setSavedName(`${folderSegments.join(" / ")} / ${filename}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save transcript to Internal Files.");
    } finally {
      setSaving(false);
    }
  }

  const button = compact ? (
    <button
      type="button"
      onClick={openSave}
      className={cn(
        "inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-sky-400/30 bg-sky-500/10 px-2.5 py-1.5 text-xs font-semibold text-sky-100 hover:bg-sky-500/20",
        className,
      )}
    >
      <FolderDown className="h-3.5 w-3.5" />
      Save transcript to files
    </button>
  ) : (
    <button
      type="button"
      onClick={openSave}
      className={cn(
        "inline-flex h-9 items-center gap-1.5 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-2.5 text-[11px] font-semibold text-emerald-100 hover:bg-emerald-500/20",
        className,
      )}
    >
      <FolderDown className="h-3.5 w-3.5" />
      Save to Files
    </button>
  );

  if (!open || typeof document === "undefined") return button;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) setOpen(false);
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Save conversation to Internal Files"
        className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0b1826] p-5 text-white shadow-2xl"
      >
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold tracking-tight">Save conversation to Internal Files</h3>
            <p className="mt-1 text-[11px] text-white/50">
              {chatCount} chat {chatCount === 1 ? "line" : "lines"} · {spokenCount} spoken{" "}
              {spokenCount === 1 ? "line" : "lines"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            disabled={saving}
            aria-label="Close"
            className="rounded-lg p-1 text-white/50 hover:bg-white/10 hover:text-white disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(event) => void handleSave(event)} className="space-y-4">
          <div>
            <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-white/60">
              Filename
            </span>
            <div className="mb-2 flex gap-1.5">
              <button
                type="button"
                onClick={() => setFilenameMode("auto")}
                className={cn(
                  "rounded-lg border px-2.5 py-1 text-[11px] font-semibold",
                  filenameMode === "auto"
                    ? "border-sky-400/40 bg-sky-500/15 text-sky-100"
                    : "border-white/10 bg-white/[0.03] text-white/60 hover:bg-white/[0.08]",
                )}
              >
                Auto (date &amp; time)
              </button>
              <button
                type="button"
                onClick={() => setFilenameMode("custom")}
                className={cn(
                  "rounded-lg border px-2.5 py-1 text-[11px] font-semibold",
                  filenameMode === "custom"
                    ? "border-sky-400/40 bg-sky-500/15 text-sky-100"
                    : "border-white/10 bg-white/[0.03] text-white/60 hover:bg-white/[0.08]",
                )}
              >
                Type your own
              </button>
            </div>
            {filenameMode === "auto" ? (
              <div className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2 font-mono text-[11px] text-white/75">
                {autoPreview}
              </div>
            ) : (
              <div>
                <input
                  type="text"
                  value={customFilename}
                  onChange={(event) => setCustomFilename(event.target.value)}
                  placeholder="e.g. Board payroll discussion"
                  autoFocus
                  className="w-full rounded-lg border border-white/15 bg-white/[0.04] px-3 py-2 text-xs text-white placeholder:text-white/30 focus:border-sky-400/50 focus:outline-none"
                />
                <p className="mt-1 text-[10px] text-white/40">
                  .txt is added automatically if omitted.
                </p>
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="emma-transcript-folder"
              className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wide text-white/60"
            >
              Folder in Internal Files
            </label>
            <input
              id="emma-transcript-folder"
              type="text"
              value={folderPath}
              onChange={(event) => setFolderPath(event.target.value)}
              className="w-full rounded-lg border border-white/15 bg-white/[0.04] px-3 py-2 text-xs text-white focus:border-sky-400/50 focus:outline-none"
            />
            <p className="mt-1 text-[10px] text-white/40">
              Use / for subfolders. Missing folders are created automatically.
            </p>
          </div>

          {error ? (
            <p className="rounded-lg border border-rose-400/30 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-200">
              {error}
            </p>
          ) : null}
          {savedName ? (
            <p className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-[11px] text-emerald-200">
              Saved to Internal Files: {savedName}
            </p>
          ) : null}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setOpen(false)}
              disabled={saving}
              className="rounded-lg border border-white/10 px-3 py-1.5 text-xs font-semibold text-white/70 hover:bg-white/10 disabled:opacity-40"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={saving || entries.length === 0}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-sky-400 disabled:opacity-45"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? "Saving…" : "Save to Internal Files"}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
