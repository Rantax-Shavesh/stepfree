"use client";

import { Square, Volume2 } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { RouteStep } from "@/lib/types";

interface PlayRouteProps {
  steps: RouteStep[];
  /** When true (a dialog is open) speech stops rather than talking over it. */
  blocked?: boolean;
}

function speechSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof window.SpeechSynthesisUtterance !== "undefined"
  );
}

const buttonClass =
  "flex items-center gap-1 rounded-full border border-line px-2.5 py-1 text-xs font-medium text-muted transition hover:border-ink/30 hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-route";

/**
 * Reads the route steps aloud with the Web Speech API, in order, on demand.
 * The button is only rendered when the browser supports speech synthesis, and
 * the speech is cancelled when the route changes, a dialog opens, or the
 * component unmounts.
 */
export function PlayRoute({ steps, blocked = false }: PlayRouteProps) {
  const [supported, setSupported] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  // Bumped to invalidate callbacks from an older run (stop, route change, ...).
  const runRef = useRef(0);
  // Chrome can garbage-collect utterances that are not referenced and then
  // never fires their onend, so the current run keeps them alive.
  const pendingRef = useRef<SpeechSynthesisUtterance[]>([]);

  // Feature detection after mount keeps server and client markup identical.
  useEffect(() => setSupported(speechSupported()), []);

  const signature = useMemo(() => steps.map((step) => step.text).join("\n"), [steps]);

  const stop = useCallback(() => {
    runRef.current += 1;
    pendingRef.current = [];
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }, []);

  // A new route (or unmounting) silences the previous one.
  useEffect(() => stop, [signature, stop]);

  useEffect(() => {
    if (blocked) stop();
  }, [blocked, stop]);

  const play = useCallback(() => {
    if (!speechSupported() || steps.length === 0) return;
    const synth = window.speechSynthesis;
    synth.cancel();

    const run = runRef.current + 1;
    runRef.current = run;
    const utterances = steps.map((step) => {
      const utterance = new SpeechSynthesisUtterance(step.text);
      utterance.lang = document.documentElement.lang || "en";
      return utterance;
    });
    pendingRef.current = utterances;

    const speakAt = (index: number) => {
      if (runRef.current !== run) return;
      const utterance = utterances[index];
      if (!utterance) {
        pendingRef.current = [];
        setSpeaking(false);
        return;
      }
      utterance.onend = () => speakAt(index + 1);
      utterance.onerror = () => {
        if (runRef.current !== run) return;
        runRef.current += 1;
        synth.cancel();
        pendingRef.current = [];
        setSpeaking(false);
      };
      synth.speak(utterance);
    };

    setSpeaking(true);
    speakAt(0);
  }, [steps]);

  if (!supported || steps.length === 0) return null;

  return speaking ? (
    <button type="button" onClick={stop} className={buttonClass}>
      <Square className="h-3 w-3" aria-hidden />
      Stop
    </button>
  ) : (
    <button type="button" onClick={play} className={buttonClass}>
      <Volume2 className="h-3 w-3" aria-hidden />
      Play route
    </button>
  );
}
