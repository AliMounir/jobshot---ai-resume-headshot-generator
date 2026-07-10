import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brass: "#B58A45",
        ink: "#17201E",
        mist: "#E9EFEC",
        slatey: "#536260",
        teal: "#1F6F68",
        warm: "#FAF8F2",
      },
      boxShadow: {
        soft: "0 18px 60px rgba(23, 32, 30, 0.10)",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "Inter", "ui-sans-serif", "system-ui"],
      },
    },
  },
  plugins: [],
};

export default config;
