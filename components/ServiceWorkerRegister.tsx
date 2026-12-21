"use client";

import { useEffect } from "react";

const trimmedBasePath = (process.env.NEXT_PUBLIC_BASE_PATH ?? "").replace(/\/+$/, "");
const swUrl = `${trimmedBasePath}/sw.js`;
const scope = `${trimmedBasePath}/`;

const isProduction = process.env.NODE_ENV === "production";

/** Surface failures while developing; production stays quiet. */
function warnInDev(message: string, error: unknown) {
  if (!isProduction) console.warn(message, error);
}

/**
 * Registers the offline service worker in production builds only.
 * In development it removes any worker already registered for this scope so
 * dev chunks are never pinned by an old cache. Renders nothing.
 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    const scopeUrl = new URL(scope, window.location.origin).href;

    if (!isProduction) {
      // A worker from a previous local session would serve stale dev chunks.
      navigator.serviceWorker
        .getRegistrations()
        .then((registrations) =>
          Promise.all(
            registrations
              .filter((registration) => registration.scope.startsWith(scopeUrl))
              .map((registration) => registration.unregister()),
          ),
        )
        .catch((error) => warnInDev("[stepfree] failed to unregister service worker", error));
      return;
    }

    // Service workers need a secure context (HTTPS, or localhost during dev).
    if (!window.isSecureContext) return;

    let refreshing = false;
    // Only reload for an update; the first install also fires controllerchange
    // when the worker claims the page, and reloading there would be pointless.
    const hadController = Boolean(navigator.serviceWorker.controller);

    const onControllerChange = () => {
      if (refreshing) return;
      refreshing = true;
      if (hadController) window.location.reload();
    };
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);

    const activateWaitingWorker = (registration: ServiceWorkerRegistration) => {
      // The worker waits for this message (see public/sw.js); activating it
      // immediately would leave this page running old code against new caches.
      if (registration.waiting) registration.waiting.postMessage("SKIP_WAITING");
    };

    const register = () => {
      navigator.serviceWorker
        .register(swUrl, { scope })
        .then((registration) => {
          activateWaitingWorker(registration);

          registration.addEventListener("updatefound", () => {
            const installing = registration.installing;
            if (!installing) return;
            installing.addEventListener("statechange", () => {
              if (installing.state === "installed") activateWaitingWorker(registration);
            });
          });
        })
        .catch((error) => warnInDev("[stepfree] service worker registration failed", error));
    };

    // The browser checks for updates on its own schedule; do it again whenever
    // the app comes back to the foreground so a long-lived tab picks up deploys.
    const updateOnVisible = () => {
      if (document.visibilityState !== "visible") return;
      navigator.serviceWorker
        .getRegistration(scope)
        .then((registration) => registration?.update())
        .catch((error) => warnInDev("[stepfree] service worker update failed", error));
    };
    document.addEventListener("visibilitychange", updateOnVisible);

    if (document.readyState === "complete") {
      register();
    } else {
      window.addEventListener("load", register, { once: true });
    }

    return () => {
      window.removeEventListener("load", register);
      document.removeEventListener("visibilitychange", updateOnVisible);
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
    };
  }, []);

  return null;
}
