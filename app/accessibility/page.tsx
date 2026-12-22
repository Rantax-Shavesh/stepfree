import type { Metadata } from "next";
import Link from "next/link";
import { Accessibility, ArrowLeft, ExternalLink } from "lucide-react";

const LIVE_URL = "https://rantax-shavesh.github.io/stepfree/";
const ISSUES_URL = "https://github.com/Rantax-Shavesh/stepfree/issues";
const REPO_URL = "https://github.com/Rantax-Shavesh/stepfree";
const LAST_REVIEWED = "22 December 2026";

export const metadata: Metadata = {
  title: "Accessibility statement - StepFree",
  description:
    "How accessible StepFree is: what has been tested, known limitations, and how to report a barrier.",
};

const linkClass =
  "font-medium text-route underline decoration-route/40 underline-offset-2 transition hover:decoration-route";

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="mt-8">
      <h2 id={id} className="font-display text-xl font-semibold tracking-tight">
        {title}
      </h2>
      <div className="mt-2 space-y-3 text-sm leading-6">{children}</div>
    </section>
  );
}

export default function AccessibilityPage() {
  return (
    <div className="sheet min-h-screen">
      <header className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-5 sm:px-8">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-ink text-paper">
            <Accessibility className="h-5 w-5" aria-hidden />
          </span>
          <div>
            <p className="font-display text-2xl font-semibold leading-none tracking-tight">
              StepFree
            </p>
            <p className="mt-1 text-xs text-muted">Accessible routes inside your school</p>
          </div>
        </div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-card px-3 py-1.5 text-xs font-medium text-muted transition hover:border-route hover:text-route focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-route"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
          Back to the route planner
        </Link>
      </header>

      <main className="mx-auto max-w-3xl px-5 pb-16 sm:px-8">
        <article className="rounded-2xl border border-line bg-card p-6 shadow-soft sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-widest text-muted">StepFree</p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">
            Accessibility statement
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted">
            This statement applies to the StepFree web app at{" "}
            <a href={LIVE_URL} className={linkClass}>
              {LIVE_URL}
            </a>
            . StepFree plans step-free routes inside a school.
          </p>

          <dl className="mt-6 grid gap-4 rounded-xl border border-line bg-paper p-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs font-medium text-muted">Conformance status</dt>
              <dd className="mt-0.5 font-medium">
                Partially conformant with WCAG 2.2 Level AA
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-muted">Last reviewed</dt>
              <dd className="mt-0.5 font-medium">{LAST_REVIEWED}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-xs font-medium text-muted">Feedback</dt>
              <dd className="mt-0.5">
                <a href={ISSUES_URL} className={linkClass}>
                  Open an issue on GitHub
                </a>{" "}
                if anything here gets in your way.
              </dd>
            </div>
          </dl>

          <Section id="how-accessible" title="How accessible this app is">
            <p>
              StepFree aims to be usable with a keyboard, a screen reader, or a
              magnifier, not only with a mouse:
            </p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                The route is available as text as well as drawn on the floor plan: numbered
                steps, distance, floor count, elevator or stairs badges, and plain-language
                messages when no step-free route exists.
              </li>
              <li>
                Choosing a start and destination, applying a quick route, toggling an
                elevator outage, filing a report and editing the map all work from the
                keyboard.
              </li>
              <li>
                Both dialogs keep focus inside while open, close with Escape, and return
                focus to the control that opened them.
              </li>
              <li>
                Status messages (route found, no route, copy result) are announced through
                polite live regions instead of moving focus.
              </li>
              <li>
                The route line animation is turned off when the operating system asks for
                reduced motion.
              </li>
            </ul>
          </Section>

          <Section id="conformance" title="Conformance status">
            <p>
              The Web Content Accessibility Guidelines (WCAG) define requirements for
              making web content more accessible. StepFree targets{" "}
              <strong>WCAG 2.2 Level AA</strong>. It is{" "}
              <strong>partially conformant</strong>: some content does not fully conform
              yet, as listed below.
            </p>

            <h3 className="pt-2 text-sm font-semibold">What has been tested</h3>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                Automated: an axe-core 4.10.2 audit in Chromium (1280×900) on the route
                planner, this statement, the report dialog and the QR dialog found{" "}
                <strong>0 violations</strong> on 22 December 2026. One check, colour
                contrast, could not be decided automatically for text drawn over the
                dotted background or the floor plan; the main text and background colour
                pairs were measured by hand and pass 4.5:1. Automated checks catch only a
                share of real problems, so this alone does not prove conformance.
              </li>
              <li>
                Keyboard only: a Tab walkthrough of the main route flow, both dialogs and
                the map editor, checking that every control is reachable, has a visible
                focus indicator, and that Escape closes a dialog and focus returns to the
                control that opened it.
              </li>
              <li>
                Print: the printable route card and the QR door sign were checked with the
                browser&apos;s print emulation - the card is present and it is the only
                content left on the page.
              </li>
            </ul>

            <h3 className="pt-2 text-sm font-semibold">What has not been tested yet</h3>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                Screen readers (NVDA, JAWS, VoiceOver, TalkBack). The markup is written
                for them, but nobody has listened to it yet.
              </li>
              <li>Mobile browsers and touch interactions.</li>
              <li>400% zoom, text spacing overrides and forced-colors mode.</li>
              <li>Assistive technology other than a keyboard, such as voice control.</li>
            </ul>
          </Section>

          <Section id="limitations" title="Known limitations">
            <p>These are the gaps we know about today, in plain language:</p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong>The floor plan is a drawing.</strong> It is announced as one image,
                not explored place by place. Everything it shows is repeated as text in
                the route panel, so nothing depends on reading the map.
              </li>
              <li>
                <strong>Panning needs a pointer.</strong> Zooming and resetting the view
                have labeled buttons, but moving the plan around is a drag. A keyboard user
                can&apos;t pan the plan; they can still read the full route as steps.
              </li>
              <li>
                <strong>Some map editing needs a mouse or touch.</strong> Renaming, changing
                a type, deleting, and nudging a selected place with the arrow keys work from
                the keyboard, but adding a place and drawing a connection are click
                interactions on the plan.
              </li>
              <li>
                <strong>Small text.</strong> Hints and map legend labels are 11px, which is
                hard to read for low-vision users even at the AA contrast we target.
              </li>
              <li>
                <strong>No skip link.</strong> There is only a short header before the main
                content, but a &quot;skip to content&quot; link is still missing.
              </li>
              <li>
                <strong>The QR code is an image.</strong> It has a text label, and the URL
                it encodes is also shown in the adjacent Link field.
              </li>
              <li>
                <strong>No dark mode or high-contrast theme.</strong> The app is light-only
                and does not follow the system color scheme.
              </li>
            </ul>
          </Section>

          <Section id="feedback" title="Feedback">
            <p>
              If you find a barrier, please{" "}
              <a href={ISSUES_URL} className={linkClass}>
                open an issue in the StepFree repository
                <ExternalLink className="ml-1 inline h-3.5 w-3.5" aria-hidden />
              </a>
              . Describe what you were doing, what you expected and what happened. If you
              used assistive technology, name it and its version. Please don&apos;t include
              personal information in the issue.
            </p>
            <p>We try to respond to accessibility reports like any other bug report.</p>
          </Section>

          <Section id="keeping-current" title="How this statement is kept current">
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                The automated axe audit is re-run whenever the interface changes, and the
                results are recorded in{" "}
                <code className="rounded bg-paper px-1 py-0.5 text-xs">
                  docs/ACCESSIBILITY.md
                </code>
                .
              </li>
              <li>
                Known limitations are removed from this page only when the fix or the
                missing test is actually done - not when it is planned.
              </li>
              <li>
                This statement was last reviewed on {LAST_REVIEWED}. It is reviewed with
                each release of the app.
              </li>
            </ul>
          </Section>

          <Section id="technical" title="Technical information">
            <p>
              StepFree is built with Next.js, React, TypeScript and Tailwind CSS. It uses
              semantic HTML, labeled SVG for the floor plan, WAI-ARIA attributes for
              dialogs and live regions, and focus management in{" "}
              <code className="rounded bg-paper px-1 py-0.5 text-xs">lib/use-modal-dialog.ts</code>.
              Accessibility was assessed against WCAG 2.2 AA in Chromium on Windows.
            </p>
            <p>
              The source code is at{" "}
              <a href={REPO_URL} className={linkClass}>
                github.com/Rantax-Shavesh/stepfree
              </a>
              .
            </p>
          </Section>

          <div className="mt-8 border-t border-line pt-5">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 text-sm font-medium text-paper transition hover:bg-ink/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-route"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden />
              Back to the route planner
            </Link>
          </div>
        </article>
      </main>
    </div>
  );
}
