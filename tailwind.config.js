/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Sistema de badges de qualidade - Tags de qualidade dos produtos
        qualityBadge: {
          basico: "rgba(158, 158, 158, 0.85)", // #9e9e9e com 85% opacidade
          qualidade: "#a3b18a", // Verde oliva
          premium: "rgba(197, 143, 92, 0.85)", // #c58f5c com 85% opacidade
          altaQualidade: "rgba(17, 35, 0, 0.85)", // #112300 com 85% opacidade
          luxo: "rgba(11, 31, 58, 0.85)", // #0b1f3a com 85% opacidade
        },
      },
    },
  },
  plugins: [],
}

