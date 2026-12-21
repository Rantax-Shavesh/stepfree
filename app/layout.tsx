import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Public_Sans } from "next/font/google";
import Script from "next/script";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import "./globals.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display" });
const body = Public_Sans({ subsets: ["latin"], variable: "--font-body" });

const TITLE = "StepFree - accessible routes inside your school";
const DESCRIPTION =
  "StepFree maps the step-free routes inside a school: pick a start and a destination and get a route that avoids stairs, with elevator outages taken into account.";

export const metadata: Metadata = {
  metadataBase: new URL("https://rantax-shavesh.github.io/stepfree/"),
  title: TITLE,
  description: DESCRIPTION,
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: "/",
    siteName: "StepFree",
    type: "website",
    images: [
      {
        url: "og.png",
        width: 1200,
        height: 630,
        alt: "StepFree route planner: a step-free route drawn on the Cedar Grove High School floor plan next to the route steps.",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["og.png"],
  },
  // iOS ignores most of the web manifest; these tags cover "Add to Home Screen".
  appleWebApp: {
    capable: true,
    title: "StepFree",
    statusBarStyle: "default",
  },
  // Next emits the non-prefixed variant; iOS still reads the apple-prefixed one.
  other: {
    "apple-mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  themeColor: "#13251E",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${display.variable} ${body.variable} font-body bg-paper text-ink antialiased`}>
        {/* Runs before hydration so the browser's early install event is kept
            instead of lost. Consumed by components/InstallPrompt.tsx. */}
        <Script id="install-prompt-capture" strategy="beforeInteractive">
          {`window.__deferredInstallPrompt = null;
window.addEventListener("beforeinstallprompt", function (event) {
  event.preventDefault();
  window.__deferredInstallPrompt = event;
  window.dispatchEvent(new Event("stepfree:installprompt"));
});`}
        </Script>
        {children}
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
