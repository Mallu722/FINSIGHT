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
          900: "#0F2942",
          800: "#173A5E",
        },
        canvas: "#F6F8FB",
      },
    },
  },
  plugins: [],
};

export default config;
