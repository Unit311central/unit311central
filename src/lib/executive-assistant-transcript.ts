import type { AssistantChatMessage } from "@/lib/ai-operating-assistant/types";

/** Default folder path in Internal Files for Emma / Executive Assistant transcripts. */
export const EMMA_TRANSCRIPT_FOLDER_PATH = "Executive Assistant/Emma Conversations";

/** Folder segments in Internal Files where Emma / Executive Assistant transcripts are saved. */
export const EMMA_TRANSCRIPT_FOLDER_SEGMENTS = ["Executive Assistant", "Emma Conversations"] as const;

export type ExecutiveSpokenLine = {
  id: string;
  role: "user" | "assistant";
  text: string;
  createdAt: string;
  live?: boolean;
};

export type ExecutiveTranscriptEntry = {
  role: "user" | "assistant";
  text: string;
  source: "chat" | "spoken";
  at: number;
};

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

/** Auto filename: Emma-conversation-YYYY-MM-DD-HHMM.txt */
export function defaultEmmaTranscriptFilename(now = new Date()): string {
  const date = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const time = `${pad(now.getHours())}${pad(now.getMinutes())}`;
  return `Emma-conversation-${date}-${time}.txt`;
}

/** Clean a user-typed filename and ensure a .txt extension. */
export function normalizeTranscriptFilename(input: string, now = new Date()): string {
  const cleaned = input
    .trim()
    .replace(/[\\/:*?"<>|]/g, "-")
    .replace(/\s+/g, " ")
    .slice(0, 120);
  if (!cleaned) return defaultEmmaTranscriptFilename(now);
  return /\.txt$/i.test(cleaned) ? cleaned : `${cleaned}.txt`;
}

/** Split a user-entered folder path into segments; falls back to the default Emma folder. */
export function transcriptFolderSegments(folderPath: string): string[] {
  const segments = folderPath
    .split("/")
    .map((segment) => segment.trim().replace(/[\\:*?"<>|]/g, "-"))
    .filter(Boolean)
    .slice(0, 8);
  return segments.length ? segments : [...EMMA_TRANSCRIPT_FOLDER_SEGMENTS];
}

/** Combine typed chat and spoken Emma lines into one chronological transcript. */
export function buildExecutiveTranscriptEntries(options: {
  messages: AssistantChatMessage[];
  spokenLines: ExecutiveSpokenLine[];
}): ExecutiveTranscriptEntry[] {
  const entries: ExecutiveTranscriptEntry[] = [];

  for (const message of options.messages) {
    if (message.id === "welcome" || !message.content.trim()) continue;
    const at = Date.parse(message.createdAt);
    entries.push({
      role: message.role === "user" ? "user" : "assistant",
      text: message.content,
      source: "chat",
      at: Number.isFinite(at) ? at : 0,
    });
  }

  for (const line of options.spokenLines) {
    if (!line.text.trim()) continue;
    const at = Date.parse(line.createdAt);
    entries.push({
      role: line.role,
      text: line.text,
      source: "spoken",
      at: Number.isFinite(at) ? at : 0,
    });
  }

  return entries.sort((a, b) => a.at - b.at);
}

export function formatExecutiveTranscript(
  entries: ExecutiveTranscriptEntry[],
  now = new Date(),
): string {
  const lines = [
    "Unit311 Executive Assistant — Conversation Transcript",
    `Generated: ${now.toISOString()}`,
    `Entries: ${entries.length}`,
    "",
  ];

  for (const entry of entries) {
    const speaker = entry.role === "user" ? "You" : "Emma";
    const channel = entry.source === "spoken" ? "spoken" : "chat";
    lines.push(`[${speaker} · ${channel}]`);
    lines.push(entry.text.trim());
    lines.push("");
  }

  return lines.join("\n");
}
