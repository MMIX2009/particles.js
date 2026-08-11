import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}"
  ],
  theme: {
    extend: {
      colors: {
        ink: {
          950: "#0b0c10",
          900: "#111319",
          800: "#181b24",
          700: "#232733",
          600: "#2f3444"
        },
        accent: {
          400: "#8b7bff",
          500: "#7c6bff",
          600: "#6a58f5"
        }
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["Cal Sans", "Inter", "ui-sans-serif", "sans-serif"]
      }
    }
  },
  plugins: []
};

export default config;
