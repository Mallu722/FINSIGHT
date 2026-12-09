import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          950: "#0F1D30",
          900: "#14243A",
          800: "#1C324F",
        },
        brand: {
          blue: "#3567D4",
          teal: "#168C83",
        },
        canvas: "#F5F7FA",
        surface: "#FFFFFF",
        ink: {
          primary: "#172538",
          secondary: "#68778A",
        },
        line: "#E5EAF0",
        status: {
          positive: "#198754",
          warning: "#D99A28",
          critical: "#D64D4D",
        },
      },
      fontFamily: {
        sans: ['"Inter"', "system-ui", "sans-serif"],
        display: ['"Plus Jakarta Sans"', '"Inter"', "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(15, 29, 48, 0.04), 0 1px 3px rgba(15, 29, 48, 0.03)",
        elevated: "0 8px 24px -6px rgba(15, 29, 48, 0.08)",
      },
    },
  },
  plugins: [],
};

export default config;
