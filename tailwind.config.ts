import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        festive: {
          red: "#B91C1C",
          redDark: "#7F1D1D",
          green: "#064E3B",
          greenDark: "#022C22",
          gold: "#F59E0B",
          goldLight: "#FDE68A",
          cream: "#FFFBEB",
        },
      },
      fontFamily: {
        sans: ["ui-rounded", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
        display: ["ui-rounded", "Trebuchet MS", "system-ui", "-apple-system", "sans-serif"],
      },
      keyframes: {
        shake: {
          "0%, 100%": { transform: "rotate(0deg) scale(1)" },
          "20%": { transform: "rotate(-8deg) scale(1.05)" },
          "40%": { transform: "rotate(8deg) scale(1.08)" },
          "60%": { transform: "rotate(-6deg) scale(1.05)" },
          "80%": { transform: "rotate(6deg) scale(1.03)" },
        },
        popIn: {
          "0%": { opacity: "0", transform: "scale(0.8) translateY(15px)" },
          "100%": { opacity: "1", transform: "scale(1) translateY(0)" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-8px)" },
        },
      },
      animation: {
        shake: "shake 0.7s ease-in-out infinite",
        popIn: "popIn 0.5s cubic-bezier(0.16, 1, 0.3, 1) forwards",
        float: "float 3s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
