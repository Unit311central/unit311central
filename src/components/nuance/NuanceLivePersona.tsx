"use client";

import { useEffect, useRef, useState } from "react";

import { isDemoDomainHost } from "@/lib/app-domains";

type NuanceConversation = {
  onChange?: (handler: (event: any) => void) => () => void;
  onInterfaceEvent?: (handler: (event: Record<string, unknown>) => void) => () => void;
  onToolCall?: (handler: (call: any) => void) => () => void;
  sendToolResult: (callId: string, output: unknown) => Promise<void>;
  connect?: () => Promise<void>;
  disconnect?: () => Promise<void>;
  sendInterfaceEvent?: (event: Record<string, unknown>) => void;
  user?: {
    enableVideo: () => Promise<void>;
    disableVideo: () => Promise<void>;
    isVideoEnabled: boolean;
    muteAudio?: () => Promise<void>;
    unmuteAudio?: () => Promise<void>;
    isMuted?: boolean;
  };
  avatar?: {
    videoTrack?: { attach: (el: HTMLVideoElement) => void } | null;
    audioTrack?: { attach: (el: HTMLAudioElement) => void } | null;
  };
};

export default function NuanceLivePersona() {
  const [isDemo, setIsDemo] = useState<boolean | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [status, setStatus] = useState<"idle" | "starting" | "live" | "error" | "off">("idle");
  const [error, setError] = useState<string | null>(null);
  const [cameraOn, setCameraOn] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const conversationRef = useRef<NuanceConversation | null>(null);
  const startedRef = useRef(false);

  useEffect(() => {
    const demo = isDemoDomainHost(window.location.hostname);
    setIsDemo(demo);
    if (!demo) return;

    if (startedRef.current) return;
    startedRef.current = true;

    let cancelled = false;
    async function start() {
      setStatus("starting");
      setError(null);
      try {
        const sdk = await import("@nuancelabs/js-sdk");
        const createNuanceConversation = (sdk as { createNuanceConversation?: (...args: unknown[]) => NuanceConversation })
          .createNuanceConversation;
        if (typeof createNuanceConversation !== "function") {
          throw new Error("Nuance SDK is not available.");
        }

        const conversation = createNuanceConversation({
          token: async () => {
            const response = await fetch("/api/nuance-token", {
              method: "POST",
              credentials: "include",
            });
            if (!response.ok) throw new Error(await response.text());
            return (await response.json()).token;
          },
        });

        if (cancelled) return;
        conversationRef.current = conversation;

        const attachTracks = () => {
          try {
            const videoTrack = conversation.avatar?.videoTrack ?? null;
            const audioTrack = conversation.avatar?.audioTrack ?? null;
            if (videoTrack && videoRef.current) {
              videoTrack.attach(videoRef.current);
            }
            if (audioTrack && audioRef.current) {
              audioTrack.attach(audioRef.current);
            }
            if (conversation.user) {
              setCameraOn(Boolean(conversation.user.isVideoEnabled));
            }
          } catch {
            // Not connected yet; will retry after connect().
          }
        };

        if (typeof conversation.onChange === "function") {
          conversation.onChange((event: any) => {
            if (event?.type === "tracks-changed") {
              attachTracks();
            }
            if (event?.type === "avatar-presented") {
              try {
                conversation.sendInterfaceEvent?.({ type: "response.create" });
              } catch {
                // ignore
              }
            }
          });
        }

        if (typeof conversation.onToolCall === "function") {
          conversation.onToolCall(async (call: any) => {
            if (
              call?.name !== "query_unit311_business" &&
              call?.name !== "get_employee_count"
            ) {
              await conversation.sendToolResult(call.callId, {
                error: { message: "Unsupported Unit311 business tool." },
              });
              return;
            }
            try {
              const res = await fetch("/api/executive-assistant/nuance/tool", {
                method: "POST",
                credentials: "include",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  name: call.name,
                  arguments: call.arguments,
                  delegationId: call.delegationId,
                }),
              });
              if (!res.ok) {
                const text = await res.text();
                await conversation.sendToolResult(call.callId, { error: { message: text } });
                return;
              }
              const data = await res.json();
              await conversation.sendToolResult(call.callId, data);
            } catch (err) {
              await conversation.sendToolResult(call.callId, {
                error: { message: err instanceof Error ? err.message : "Business data request failed." },
              });
            }
          });
        }

        // Register listeners before connecting, then let the SDK create/join
        // the Nuance session and populate the remote avatar tracks.
        await conversation.connect?.();
        if (cancelled) return;
        attachTracks();
        setStatus("live");
      } catch (err) {
        if (cancelled) return;
        setStatus("error");
        setError(err instanceof Error ? err.message : "Failed to start Nuance Live.");
      }
    }

    start();
    return () => {
      cancelled = true;
    };
  }, []);

  async function turnOff() {
    setEnabled(false);
    setStatus("off");
    const conv = conversationRef.current;
    conversationRef.current = null;
    try {
      if (conv?.disconnect) await conv.disconnect();
    } catch {
      // ignore
    }
  }

  function turnOn() {
    setEnabled(true);
    setStatus("idle");
    startedRef.current = false;
  }

  async function toggleCamera() {
    const conv = conversationRef.current;
    if (!conv?.user) return;
    try {
      if (conv.user.isVideoEnabled) {
        await conv.user.disableVideo();
      } else {
        await conv.user.enableVideo();
      }
      setCameraOn(Boolean(conv.user.isVideoEnabled));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to toggle camera.");
    }
  }

  async function toggleMic() {
    const conv = conversationRef.current;
    if (!conv?.user) return;
    try {
      if (conv.user.isMuted) {
        await conv.user.unmuteAudio?.();
      } else {
        await conv.user.muteAudio?.();
      }
    } catch {
      // ignore
    }
  }

  if (isDemo === null) return null;
  if (!isDemo) return null;
  if (!enabled || status === "off") {
    return (
      <div className="absolute bottom-4 right-4 z-20">
        <button
          type="button"
          onClick={turnOn}
          className="rounded-xl bg-cyan-200 px-4 py-2 text-sm font-extrabold text-[#07313b] hover:bg-cyan-100"
        >
          Turn On Emma
        </button>
      </div>
    );
  }

  return (
    <div className="absolute right-0 top-0 bottom-0 z-20 w-1/3 min-w-[260px] p-3">
      <div className="flex h-full flex-col rounded-2xl border border-white/10 bg-[#0b202b]/95 shadow-2xl backdrop-blur">
        <div className="flex items-center justify-between border-b border-white/10 px-3 py-2">
          <div>
            <div className="text-sm font-semibold text-white">Emma</div>
            <div className="text-[11px] text-white/50">Your Executive Assistant</div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMinimized((v) => !v)}
              className="rounded-lg border border-white/10 px-2 py-1 text-xs text-white/70 hover:bg-white/10"
            >
              {minimized ? "Expand" : "Minimise"}
            </button>
            <button
              type="button"
              onClick={turnOff}
              className="rounded-lg bg-red-500 px-3 py-1 text-xs font-bold text-white hover:bg-red-400"
            >
              Turn Off
            </button>
          </div>
        </div>

        {!minimized && (
          <div className="flex min-h-0 flex-1 flex-col gap-2 p-3">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              className="w-full flex-1 rounded-xl border border-white/10 bg-black object-cover"
            />
            <audio ref={audioRef} autoPlay />
            <div className="text-[11px] text-slate-400">Status: {status}</div>
            {error && <div className="text-xs text-rose-300">{error}</div>}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleCamera}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                  cameraOn
                    ? "bg-emerald-300 text-[#0b3b2b] hover:bg-emerald-200"
                    : "bg-slate-200 text-[#0b202b] hover:bg-slate-100"
                }`}
              >
                {cameraOn ? "Camera On" : "Camera Off"}
              </button>
              <button
                type="button"
                onClick={toggleMic}
                className="rounded-lg border border-white/10 px-3 py-1.5 text-xs font-semibold text-white/70 hover:bg-white/10"
              >
                Mic
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
