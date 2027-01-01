import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        craft: {
          bg: "var(--craft-bg)",
          panel: "var(--craft-panel)",
          card: "var(--craft-card)",
          elevated: "var(--craft-elevated)",
          border: "var(--craft-border)",
          accent: "#6366f1",
          purple: "#8b5cf6",
          violet: "#a855f7",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
