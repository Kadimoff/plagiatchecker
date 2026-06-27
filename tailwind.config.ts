import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  theme: {
    extend: {
      colors: {
        ink: "#172126",
        paper: "#f7f8f4",
        moss: "#41695b",
        saffron: "#d69b2d",
        brick: "#aa4b3d",
        steel: "#607482"
      },
      boxShadow: {
        soft: "0 12px 35px rgba(23, 33, 38, 0.08)"
      }
    }
  },
  plugins: []
};

export default config;
