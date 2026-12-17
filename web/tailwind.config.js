/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        base: "rgb(var(--c-bg) / <alpha-value>)",
        panel: "rgb(var(--c-panel) / <alpha-value>)",
        raised: "rgb(var(--c-raised) / <alpha-value>)",
        body: "rgb(var(--c-text) / <alpha-value>)",
        muted: "rgb(var(--c-muted) / <alpha-value>)",
        line: "rgb(var(--c-line) / <alpha-value>)",
        ink: { 950: "#070b16", 900: "#0b1120", 850: "#0f172a", 800: "#131c33", 700: "#1c2947", 600: "#2a3a60" },
        electric: { 300: "#a1887f", 400: "#8d6e63", 500: "#6f4e37", 600: "#4e342e" },
        violet: { 300: "#4a4a4d", 400: "#3a3a3d", 500: "#2a2a2d", 600: "#1c1c1e" },
      },
      fontFamily: {
        sans: ["Space Grotesk", "Inter", "ui-sans-serif", "system-ui", "Segoe UI", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      boxShadow: {
        glow: "0 0 40px -10px rgba(45,212,191,0.45)",
        card: "0 10px 30px -12px rgba(2, 8, 23, 0.35)",
      },
      keyframes: {
        dash: { to: { strokeDashoffset: "0" } },
        float: { "0%,100%": { transform: "translateY(0px)" }, "50%": { transform: "translateY(-10px)" } },
        shimmer: { "0%": { backgroundPosition: "-400px 0" }, "100%": { backgroundPosition: "400px 0" } },
      },
      animation: {
        dash: "dash 3s linear infinite",
        float: "float 6s ease-in-out infinite",
        shimmer: "shimmer 1.6s linear infinite",
      },
    },
  },
  plugins: [],
};
