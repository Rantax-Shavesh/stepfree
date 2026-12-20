import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: "#13251E",
        paper: "#F4F6F1",
        card: "#FFFFFF",
        route: "#0B7A55",
        hazard: "#C4531D",
        hazardText: "#9A3E12",
        lift: "#5B4B8A",
        line: "#D9DFD7",
        muted: "#5E6E64",
      },
      fontFamily: {
        display: ["var(--font-display)", "sans-serif"],
        body: ["var(--font-body)", "sans-serif"],
      },
      boxShadow: {
        soft: "0 1px 2px rgba(19,37,30,0.06), 0 8px 24px -12px rgba(19,37,30,0.18)",
      },
    },
  },
  plugins: [],
};

export default config;
