// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { QrCode } from "../../components/QrCode";

afterEach(cleanup);

const KNOWN_URLS = {
  lab: "https://stepfree.example/?from=f1-lab",
  room: "https://stepfree.example/?from=f2-211",
};

async function renderSvg(url: string, size = 128): Promise<SVGElement> {
  const { container } = render(<QrCode url={url} size={size} title={`QR code for ${url}`} />);
  await waitFor(() => expect(container.querySelector("svg")).not.toBeNull());
  return container.querySelector("svg")!;
}

describe("QrCode", () => {
  it("renders the code as inline SVG with an accessible label", async () => {
    const { container } = render(
      <QrCode url="https://stepfree.example/?from=f1-lab" title="QR code for Science Lab 101" size={128} />,
    );

    const wrapper = screen.getByRole("img", { name: "QR code for Science Lab 101" });
    expect(wrapper).toHaveStyle({ width: "128px", height: "128px" });

    await waitFor(() => expect(container.querySelector("svg")).not.toBeNull());
    const svg = container.querySelector("svg")!;
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg.getAttribute("viewBox")).toMatch(/^0 0 \d+ \d+$/);
    expect(svg.querySelectorAll("path").length).toBeGreaterThan(1);
  });

  it("replaces the code when the URL changes", async () => {
    const { container, rerender } = render(
      <QrCode url="https://stepfree.example/?from=f1-lab" title="First code" />,
    );
    await waitFor(() => expect(container.querySelector("svg")).not.toBeNull());
    const first = container.querySelector("svg")!.innerHTML;

    rerender(<QrCode url="https://stepfree.example/?from=f2-211" title="Second code" />);

    expect(screen.getByRole("img", { name: "Second code" })).toBeInTheDocument();
    await waitFor(() => expect(container.querySelector("svg")!.innerHTML).not.toBe(first));
  });

  it("encodes the Science Lab 101 link to a stable SVG payload", async () => {
    const svg = await renderSvg(KNOWN_URLS.lab);
    expect(svg.outerHTML).toMatchInlineSnapshot(`"<svg aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 31 31" shape-rendering="crispEdges"><path fill="#ffffff" d="M0 0h31v31H0z"></path><path stroke="#000000" d="M1 1.5h7m2 0h3m4 0h5m1 0h7M1 2.5h1m5 0h1m5 0h2m1 0h2m5 0h1m5 0h1M1 3.5h1m1 0h3m1 0h1m1 0h1m1 0h2m3 0h1m2 0h1m3 0h1m1 0h3m1 0h1M1 4.5h1m1 0h3m1 0h1m1 0h1m1 0h1m4 0h1m1 0h1m2 0h1m1 0h1m1 0h3m1 0h1M1 5.5h1m1 0h3m1 0h1m1 0h3m1 0h2m2 0h1m1 0h3m1 0h1m1 0h3m1 0h1M1 6.5h1m5 0h1m1 0h1m1 0h1m2 0h3m4 0h1m1 0h1m5 0h1M1 7.5h7m1 0h1m1 0h1m1 0h1m1 0h1m1 0h1m1 0h1m1 0h1m1 0h7M9 8.5h2m1 0h1m1 0h1m1 0h2m3 0h1M1 9.5h1m1 0h5m2 0h4m1 0h1m2 0h3m2 0h5M2 10.5h1m1 0h1m1 0h1m1 0h4m1 0h1m3 0h9m3 0h1M4 11.5h2m1 0h2m1 0h1m5 0h3m2 0h1m3 0h1M2 12.5h3m1 0h1m2 0h1m1 0h1m1 0h1m1 0h3m4 0h2m1 0h2m1 0h1M1 13.5h1m2 0h2m1 0h1m2 0h2m6 0h2m4 0h1m1 0h2M3 14.5h3m2 0h5m1 0h2m2 0h1m1 0h2m1 0h3m3 0h1M1 15.5h1m1 0h1m1 0h3m2 0h1m2 0h6m3 0h1m1 0h4M5 16.5h2m7 0h1m1 0h1m5 0h4m2 0h1M1 17.5h1m2 0h2m1 0h1m1 0h4m2 0h4m1 0h2m4 0h2M1 18.5h5m6 0h2m5 0h7m1 0h1m1 0h1M1 19.5h1m1 0h1m3 0h4m5 0h1m1 0h1m2 0h1m3 0h1m1 0h1M1 20.5h1m1 0h1m1 0h2m2 0h2m1 0h1m2 0h1m1 0h1m1 0h1m1 0h1m2 0h2m2 0h1M1 21.5h1m2 0h5m1 0h3m3 0h1m1 0h1m2 0h5m1 0h3M9 22.5h2m2 0h3m1 0h1m3 0h1m3 0h5M1 23.5h7m5 0h9m1 0h1m1 0h3M1 24.5h1m5 0h1m1 0h2m3 0h1m1 0h2m1 0h3m3 0h1M1 25.5h1m1 0h3m1 0h1m1 0h1m1 0h1m3 0h1m1 0h2m2 0h5m1 0h1M1 26.5h1m1 0h3m1 0h1m1 0h1m1 0h2m5 0h2m1 0h1m2 0h1m1 0h4M1 27.5h1m1 0h3m1 0h1m1 0h1m1 0h3m2 0h3m1 0h9M1 28.5h1m5 0h1m2 0h2m1 0h5m3 0h1m2 0h1m1 0h1m1 0h1M1 29.5h7m1 0h3m2 0h1m3 0h1m6 0h3"></path></svg>"`);
  });

  it("encodes the Room 211 link to a stable SVG payload", async () => {
    const svg = await renderSvg(KNOWN_URLS.room);
    expect(svg.outerHTML).toMatchInlineSnapshot(`"<svg aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 31 31" shape-rendering="crispEdges"><path fill="#ffffff" d="M0 0h31v31H0z"></path><path stroke="#000000" d="M1 1.5h7m4 0h2m1 0h7m1 0h7M1 2.5h1m5 0h1m2 0h1m3 0h1m8 0h1m5 0h1M1 3.5h1m1 0h3m1 0h1m1 0h1m1 0h1m3 0h3m1 0h1m3 0h1m1 0h3m1 0h1M1 4.5h1m1 0h3m1 0h1m1 0h2m1 0h1m5 0h1m2 0h1m1 0h1m1 0h3m1 0h1M1 5.5h1m1 0h3m1 0h1m1 0h2m1 0h1m1 0h1m1 0h1m2 0h3m1 0h1m1 0h3m1 0h1M1 6.5h1m5 0h1m1 0h2m1 0h1m1 0h3m4 0h1m1 0h1m5 0h1M1 7.5h7m1 0h1m1 0h1m1 0h1m1 0h1m1 0h1m1 0h1m1 0h1m1 0h7M9 8.5h6m1 0h1m4 0h1M1 9.5h1m1 0h5m3 0h1m3 0h6m2 0h5M1 10.5h3m1 0h1m2 0h1m1 0h4m2 0h1m1 0h8m3 0h1M2 11.5h3m1 0h3m1 0h2m1 0h1m2 0h3m2 0h1m3 0h1M9 12.5h1m2 0h1m2 0h3m4 0h2m1 0h2m1 0h1M2 13.5h1m1 0h1m1 0h8m4 0h2m4 0h1m1 0h2M1 14.5h2m1 0h1m3 0h1m5 0h2m2 0h1m1 0h2m1 0h3m3 0h1M1 15.5h1m4 0h4m4 0h3m1 0h1m3 0h1m1 0h4M1 16.5h4m4 0h1m1 0h4m7 0h4m2 0h1M2 17.5h3m2 0h2m1 0h1m4 0h4m1 0h2m4 0h2M1 18.5h2m5 0h2m1 0h1m1 0h1m5 0h7m1 0h1m1 0h1M1 19.5h1m2 0h5m1 0h3m3 0h1m1 0h1m2 0h1m3 0h1m1 0h1M1 20.5h1m1 0h1m1 0h2m1 0h1m2 0h1m3 0h1m1 0h1m1 0h1m1 0h1m2 0h2m2 0h1M1 21.5h1m2 0h1m1 0h4m1 0h2m3 0h1m1 0h1m2 0h5m1 0h3M9 22.5h1m4 0h2m1 0h1m3 0h1m3 0h5M1 23.5h7m4 0h10m1 0h1m1 0h3M1 24.5h1m5 0h1m1 0h4m1 0h1m1 0h2m1 0h3m3 0h1m2 0h2M1 25.5h1m1 0h3m1 0h1m1 0h2m2 0h1m1 0h1m1 0h2m2 0h5m1 0h2M1 26.5h1m1 0h3m1 0h1m1 0h1m1 0h1m6 0h2m1 0h1m2 0h1m1 0h4M1 27.5h1m1 0h3m1 0h1m1 0h1m2 0h2m1 0h4m1 0h9M1 28.5h1m5 0h1m2 0h1m2 0h1m1 0h3m3 0h1m2 0h1m1 0h1m1 0h1M1 29.5h7m1 0h1m1 0h2m1 0h1m3 0h1m6 0h3"></path></svg>"`);
  });
});
