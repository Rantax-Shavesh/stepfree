import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Public_Sans } from "next/font/google";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import "./globals.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-display" });
const body = Public_Sans({ subsets: ["latin"], variable: "--font-body" });

export const metadata: Metadata = {
  title: "StepFree - accessible routes inside your school",
  description:
    "StepFree maps the step-free routes inside a school: pick a start and a destination and get a route that avoids stairs, with elevator outages taken into account.",
};

export const viewport: Viewport = {
  themeColor: "#13251E",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className={`${display.variable} ${body.variable} font-body bg-paper text-ink antialiased`}>
        {children}
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
