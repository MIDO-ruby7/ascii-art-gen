import type { Config } from "tailwindcss";

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        mono: ["'Courier New'", "Courier", "monospace"],
        display: ["'Press Start 2P'", "'Courier New'", "monospace"],
      },
      colors: {
        neon: {
          cyan: "#22d3ee",
          lime: "#bef264",
          pink: "#f472b6",
          purple: "#c084fc",
          magenta: "#e879f9",
        },
      },
      boxShadow: {
        neon: "0 0 20px rgba(34, 211, 238, 0.35), 0 0 40px rgba(34, 211, 238, 0.12)",
        "neon-sm": "0 0 12px rgba(34, 211, 238, 0.45)",
        "neon-pink": "0 0 16px rgba(244, 114, 182, 0.4)",
      },
      backgroundImage: {
        "page-grid":
          "linear-gradient(rgba(34,211,238,0.04) 1px, transparent 1px), linear-gradient(90deg, rgba(34,211,238,0.04) 1px, transparent 1px), radial-gradient(ellipse 80% 50% at 50% -20%, rgba(192,132,252,0.12), transparent)",
      },
    },
  },
  plugins: [],
} satisfies Config;
