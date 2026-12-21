"use client";

import { useEffect, useState } from "react";

interface QrCodeProps {
  /** Text encoded in the code, normally a share URL. */
  url: string;
  /** Rendered edge length in px. */
  size?: number;
  /** Accessible label for the code. */
  title: string;
  className?: string;
}

/**
 * Encoded SVG markup keyed by edge length and URL: qrcode is imported on first
 * use (it never ships in the initial bundle) and each URL is encoded once no
 * matter how many codes render it.
 */
const markupCache = new Map<string, Promise<string>>();

function encode(url: string, width: number): Promise<string> {
  const key = `${width}:${url}`;
  let pending = markupCache.get(key);
  if (!pending) {
    pending = import("qrcode").then(({ default: QRCode }) =>
      // The width gives the SVG an intrinsic size, so a downloaded file is
      // not letterboxed by whatever box it is opened in.
      QRCode.toString(url, { type: "svg", margin: 1, width }),
    );
    // A failed encode is retried next time instead of cached forever.
    pending.catch(() => markupCache.delete(key));
    markupCache.set(key, pending);
  }
  return pending;
}

/**
 * SVG markup for `url`, or "" while it is still encoding (or if encoding
 * failed). The result remembers its URL, so a URL change never paints the
 * previous code.
 */
export function useQrMarkup(url: string, width: number): string {
  const [encoded, setEncoded] = useState<{ url: string; markup: string }>({
    url: "",
    markup: "",
  });

  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    encode(url, width).then(
      (svg) => {
        // The wrapper carries the accessible name, so the SVG is decoration.
        if (!cancelled) {
          setEncoded({
            url,
            markup: svg.replace("<svg", '<svg aria-hidden="true" focusable="false"'),
          });
        }
      },
      () => {
        if (!cancelled) setEncoded({ url, markup: "" });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [url, width]);

  return encoded.url === url ? encoded.markup : "";
}

interface QrSvgProps {
  /** Markup already produced by useQrMarkup. */
  markup: string;
  /** Rendered edge length in px. */
  size: number;
  /** Accessible label for the code. */
  title: string;
  className?: string;
}

/** Presentational half of QrCode, for reusing one encoding in several places. */
export function QrSvg({ markup, size, title, className }: QrSvgProps) {
  return (
    <div
      role="img"
      aria-label={title}
      className={`qr-code shrink-0 ${className ?? ""}`}
      style={{ width: size, height: size }}
      dangerouslySetInnerHTML={markup ? { __html: markup } : undefined}
    />
  );
}

/**
 * QR code as inline SVG (never a canvas): it stays crisp when printed, works
 * in jsdom tests, and needs no image round-trip.
 */
export function QrCode({ url, size = 160, title, className }: QrCodeProps) {
  const markup = useQrMarkup(url, size);
  return <QrSvg markup={markup} size={size} title={title} className={className} />;
}
