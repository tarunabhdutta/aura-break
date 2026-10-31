/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        // Cinema-HUD palette — colour-blind safe (amber/teal, no red/green reliance)
        hud: {
          bg: "#0b0d10",
          panel: "#13171c",
          edge: "#1f262e",
          teal: "#4fd1c5",
          amber: "#f0b54f",
          deep: "#2a4a6b",
          text: "#d7dde3",
          dim: "#7a838d",
        },
      },
      fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] },
      animation: { "pulse-slow": "pulse 4s ease-in-out infinite" },
    },
  },
  plugins: [],
};
