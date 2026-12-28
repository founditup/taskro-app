import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{js,ts,jsx,tsx}", "./components/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: { ink: "#101408", lime: "#CBFF00", cloud: "#FAFBF7" },
      borderRadius: { app: "14px" },
      boxShadow: { card: "0 1px 2px rgba(9,35,58,.05), 0 10px 28px rgba(9,35,58,.07)" },
      fontFamily: {
        sans: ['Manrope', 'ui-sans-serif', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
      },
    },
  },
  plugins: [],
} satisfies Config;
