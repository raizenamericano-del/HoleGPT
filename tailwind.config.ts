import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: "#0b0e13",
        panel: "#11161d",
        line: "#252c36",
        acid: "#c8f56a",
        mist: "#9aa7b5",
      },
      boxShadow: {
        glow: "0 0 40px rgba(200,245,106,0.12)",
        card: "0 18px 60px rgba(0,0,0,0.24)",
      },
      animation: {
        "pulse-soft": "pulseSoft 2s ease-in-out infinite",
        "fade-up": "fadeUp 0.35s ease-out both",
      },
      keyframes: {
        pulseSoft: {
          "0%, 100%": { opacity: "0.45" },
          "50%": { opacity: "1" },
        },
        fadeUp: {
          from: { opacity: "0", transform: "translateY(8px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
