import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        lc: {
          bg: "#1a1a1a",
          surface: "#282828",
          surface2: "#333333",
          border: "#3c3c3c",
          text: "#eff1f6",
          muted: "#8a8f98",
          orange: "#ffa116",
          green: "#00b8a3",
          yellow: "#ffc01e",
          red: "#ff375f",
          blue: "#0a84ff",
        },
      },
    },
  },
  plugins: [],
};

export default config;
