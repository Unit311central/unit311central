"use client";

import { useCallback, useRef, useState } from "react";

import EmmaTranscriptSaveControl from "@/components/executive-assistant/EmmaTranscriptSaveControl";
import ExecutiveAssistantPanel, {
  type ExecutiveSpokenLine,
} from "@/components/executive-assistant/ExecutiveAssistantPanel";
import NuanceLivePersona, {
  type NuanceSpokenTranscriptUpdate,
} from "@/components/nuance/NuanceLivePersona";
import { useOperatorEntitlements } from "@/components/testflighthub/OperatorEntitlementsProvider";
import type { AssistantChatMessage } from "@/lib/ai-operating-assistant/types";
import type { AssistantFollowUpAction } from "@/lib/ai-operating-assistant/tool-result";

function resolveGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning.";
  if (hour < 18) return "Good afternoon.";
  return "Good evening.";
}

/**
 * Conversation-first Executive Assistant — chat workspace without the legacy brief sidebar.
 */
export default function ExecutiveOperatingCentre() {
  const [seedPrompt, setSeedPrompt] = useState<string | null>(null);
  const [seedAction, setSeedAction] = useState<AssistantFollowUpAction | null>(null);
  const [spokenLines, setSpokenLines] = useState<ExecutiveSpokenLine[]>([]);
  const [chatMessages, setChatMessages] = useState<AssistantChatMessage[]>([]);
  const liveLineIds = useRef<Record<"user" | "assistant", string | null>>({
    user: null,
    assistant: null,
  });
  const { roleView } = useOperatorEntitlements();

  const handleMessagesChange = useCallback((messages: AssistantChatMessage[]) => {
    setChatMessages(messages);
  }, []);

  const handleSpokenTranscript = useCallback((update: NuanceSpokenTranscriptUpdate) => {
    setSpokenLines((current) => {
      const liveId = liveLineIds.current[update.role];
      if (liveId && current.some((line) => line.id === liveId)) {
        liveLineIds.current[update.role] = update.done ? null : liveId;
        return current.map((line) =>
          line.id === liveId ? { ...line, text: update.text, live: !update.done } : line,
        );
      }
      const id = `nuance-${update.role}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      liveLineIds.current[update.role] = update.done ? null : id;
      return [
        ...current,
        {
          id,
          role: update.role,
          text: update.text,
          createdAt: new Date().toISOString(),
          live: !update.done,
        },
      ];
    });
  }, []);

  const greeting = resolveGreeting();

  return (
    <div className="flex h-[calc(100dvh-7.5rem)] min-h-[36rem] w-full min-w-0 flex-col">
      <header className="mb-1.5 shrink-0 px-0.5">
        <h2 className="text-lg font-semibold tracking-tight text-white sm:text-xl">{greeting}</h2>
      </header>

      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-[12px] border border-[color:var(--platform-card-border,#243347)]">
        <ExecutiveAssistantPanel
          variant="page"
          activeView="executive-assistant"
          mode="internal"
          roleView={roleView}
          hideSidebar
          embedded
          seedPrompt={seedPrompt}
          seedAction={seedAction}
          onSeedConsumed={() => {
            setSeedPrompt(null);
            setSeedAction(null);
          }}
          spokenLines={spokenLines}
          onMessagesChange={handleMessagesChange}
          className="h-full min-h-0 rounded-none border-0"
        />
        <NuanceLivePersona
          onSpokenTranscript={handleSpokenTranscript}
          saveControl={
            <EmmaTranscriptSaveControl messages={chatMessages} spokenLines={spokenLines} compact />
          }
        />
      </div>
    </div>
  );
}
