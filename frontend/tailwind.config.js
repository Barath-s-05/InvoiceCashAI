/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        primary: { DEFAULT: "#0F1117", light: "#1A1D27", border: "#2A2D3A" },
        accent: { DEFAULT: "#6366F1", hover: "#5558E6", light: "#818CF8" },
        card: "#1A1D27",
        surface: "#14161E",
        success: "#22C55E",
        warning: "#F59E0B",
        danger: "#EF4444",
        muted: "#6B7280",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
      },
      backdropBlur: {
        xs: "2px",
      },
    },
  },
  plugins: [],
};
