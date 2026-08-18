/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#19201d",
        paper: "#f6f3eb",
        moss: "#315c4b",
        lime: "#c9f27b",
        rust: "#ba5b3f",
      },
      boxShadow: {
        panel: "0 18px 50px rgba(25, 32, 29, 0.08)",
      },
    },
  },
  plugins: [],
};
