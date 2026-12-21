"use client";

import { Download, Share, X } from "lucide-react";
import { useEffect, useState } from "react";

/**
 * Chromium's install event is not part of the DOM typings, so describe the
 * bits this component uses.
 */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

declare global {
  interface Window {
    /** Stored by the inline capture script in app/layout.tsx. */
    __deferredInstallPrompt?: BeforeInstallPromptEvent | null;
  }
}

/**
 * Fired by the capture script once it stored a prompt. Keep the name in sync
 * with the inline script in app/layout.tsx.
 */
export const INSTALL_PROMPT_EVENT = "stepfree:installprompt";

/** True when the page already runs as an installed app. */
function isStandalone() {
  return (
    (typeof window.matchMedia === "function" &&
      window.matchMedia("(display-mode: standalone)").matches) ||
    // iOS Safari exposes this on navigator instead of via display-mode.
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** True on iPhone, iPad and iPod touch (including iPadOS's desktop user agent). */
function isIos() {
  const ua = window.navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  return /Macintosh/i.test(ua) && window.navigator.maxTouchPoints > 1;
}

/**
 * Compact "Install app" button. It only appears once the browser says the
 * app is installable (beforeinstallprompt) and disappears after the install
 * prompt is accepted or dismissed. iOS never fires that event, so there it
 * shows a short "Add to Home Screen" hint instead.
 */
export function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [iosHint, setIosHint] = useState(false);
  const [iosHintDismissed, setIosHintDismissed] = useState(false);

  useEffect(() => {
    if (isStandalone()) return;

    if (isIos()) setIosHint(true);

    const consumePrompt = (event?: BeforeInstallPromptEvent | null) => {
      const promptEvent = event ?? window.__deferredInstallPrompt;
      if (!promptEvent) return;
      window.__deferredInstallPrompt = null;
      // A fresh prompt re-opens the button even if the last one was dismissed.
      setDismissed(false);
      setDeferredPrompt(promptEvent);
    };

    const onBeforeInstallPrompt = (event: Event) => {
      // Keep the browser's own mini-infobar away; the app offers this button.
      event.preventDefault();
      consumePrompt(event as BeforeInstallPromptEvent);
    };
    const onCapturedPrompt = () => consumePrompt();
    const onInstalled = () => {
      window.__deferredInstallPrompt = null;
      setDeferredPrompt(null);
    };

    // The capture script may have stored a prompt before this component mounted.
    consumePrompt();

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener(INSTALL_PROMPT_EVENT, onCapturedPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener(INSTALL_PROMPT_EVENT, onCapturedPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    if (!deferredPrompt) return;
    try {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === "dismissed") setDismissed(true);
    } catch {
      // The browser rejects when the prompt was already used or revoked;
      // there is nothing left to install, so just drop it.
    } finally {
      // A prompt can only be used once; hide until a fresh event arrives.
      setDeferredPrompt(null);
    }
  }

  if (deferredPrompt && !dismissed) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center gap-1.5 rounded-full border border-line bg-card px-3 py-1.5 text-xs font-medium text-ink transition hover:border-route hover:text-route focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-route"
      >
        <Download className="h-3.5 w-3.5" aria-hidden />
        Install app
      </button>
    );
  }

  if (iosHint && !iosHintDismissed) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-card px-3 py-1.5 text-xs text-muted">
        <Share className="h-3.5 w-3.5 shrink-0" aria-hidden />
        <span>Add to Home Screen: tap Share, then Add to Home Screen</span>
        <button
          type="button"
          onClick={() => setIosHintDismissed(true)}
          aria-label="Dismiss install hint"
          className="rounded-full p-0.5 text-muted transition hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-route"
        >
          <X className="h-3 w-3" aria-hidden />
        </button>
      </span>
    );
  }

  return null;
}
