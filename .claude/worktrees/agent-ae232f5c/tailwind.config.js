/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      // Sistema de Fontes - Configuração para uso futuro com Tailwind
      fontFamily: {
        // Fonte principal para textos corridos
        'body': ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', 'sans-serif'],
        // Fonte para títulos (mesma família, mas configurada separadamente)
        'heading': ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', 'sans-serif'],
        // Fonte monospace para código
        'mono': ['Courier New', 'Courier', 'monospace'],
        // Alias para compatibilidade
        'sans': ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', 'sans-serif'],
      },
      colors: {
        // Palette centralized for entire app: brand, text, backgrounds, CTAs, semantic states
        transparent: "transparent",
        current: "currentColor",
        inherit: "inherit",

        // Brand / Primary accent (Peach Orange) - Base: #e6a57e
        brand: {
          50: "#FFF8F4",   // Very light - quase branco com tom laranja
          100: "#FFE8DC",  // Very light
          200: "#FFD0B8",  // Light
          300: "#FFB68E",  // Medium light
          400: "#E6A57E",  // Main brand color (base)
          500: "#D4946B",  // Medium dark (hover state)
          600: "#C28358",  // Dark
          700: "#A67245",  // Darker
          800: "#8A6132",  // Very dark
          900: "#6E501F",  // Darkest
        },

        // Neutral grayscale (for text / borders)
        neutral: {
          50: "#FAFAFA",
          100: "#F5F5F5",
          200: "#E5E5E5",
          300: "#D4D4D4",
          400: "#A3A3A3",
          500: "#737373",
          600: "#525252",
          700: "#404040",
          800: "#262626",
          900: "#171717",
        },

        // Text semantics
        text: {
          primary: "#171717", // neutral-900
          secondary: "#404040", // neutral-700
          muted: "#737373", // neutral-500
          inverted: "#FFFFFF",
        },

        // Background surfaces
        background: {
          DEFAULT: "#F5F4EF", // off-white base
          subtle: "#FAFAFA", // neutral-50
          surface: "#FFFFFF",
          inverted: "#171717", // dark surface
          overlay: "rgba(0, 0, 0, 0.5)", // dark overlay for buttons/modals
        },

        // CTA button colors (use brand shades by default)
        cta: {
          DEFAULT: "#E6A57E", // brand-400 - main brand color
          hover: "#D4946B",   // brand-500 - hover state
          active: "#C28358",  // brand-600 - active state
          contrast: "#FFFFFF",
        },

        // Button colors (for primary action buttons)
        button: {
          DEFAULT: "#2B2B2B", // Main button color
          hover: "#1F1F1F",   // Hover state
          light: "#2B2B2B",   // Light variant
          dark: "#1F1F1F",    // Dark variant
        },

        // Rating colors (star ratings)
        rating: {
          DEFAULT: "#F59E0B", // warning-500 - main star color
          background: "#FEF3C7", // warning-100 - star background
          text: "#92400E", // warning-800 - rating text
        },

        // Notification / semantic status colors
        success: {
          50: "#ECFDF5",
          100: "#D1FAE5",
          200: "#A7F3D0",
          300: "#6EE7B7",
          400: "#34D399",
          500: "#10B981",
          600: "#059669",
          700: "#047857",
          800: "#065F46",
          900: "#064E3B",
        },
        warning: {
          50: "#FFFBEB",
          100: "#FEF3C7",
          200: "#FDE68A",
          300: "#FCD34D",
          400: "#FBBF24",
          500: "#F59E0B",
          600: "#D97706",
          700: "#B45309",
          800: "#92400E",
          900: "#78350F",
        },
        error: {
          50: "#FEF2F2",
          100: "#FEE2E2",
          200: "#FECACA",
          300: "#FCA5A5",
          400: "#F87171",
          500: "#EF4444",
          600: "#DC2626",
          700: "#B91C1C",
          800: "#991B1B",
          900: "#7F1D1D",
        },
        info: {
          50: "#EFF6FF",
          100: "#DBEAFE",
          200: "#BFDBFE",
          300: "#93C5FD",
          400: "#60A5FA",
          500: "#3B82F6",
          600: "#2563EB",
          700: "#1D4ED8",
          800: "#1E40AF",
          900: "#1E3A8A",
        },

        // Legacy alias to avoid breaking existing components (bg-primary, text-primary)
        primary: {
          DEFAULT: "#E6A57E", // maps to brand-400 - main brand color
          light: "#FFB68E",    // brand-300 - lighter shade
        },

        // Legacy secondary (olive) still referenced in some screens
        secondary: {
          DEFAULT: "#7A8450",
          light: "#89945B",
          dark: "#5F663C",
        },

        // Icon colors
        icon: {
          primary: "#7A8450", // matches secondary DEFAULT
          secondary: "#A3B18A", // lighter variant
          neutral: "#737373", // default neutral icon
        },

        // Indicators / badges (small UI elements)
        indicator: {
          counter: "#E63946", // quantity counters / notifications
        },

        // Card backgrounds
        cardBg: {
          primary: "#F8FAFC", // default card background (ice white)
        },

        // Sistema de cores para força de senha - Padrão da indústria
        passwordStrength: {
          veryWeak: "#ef4444",    // Vermelho - Muito fraco (Google, Apple, Microsoft)
          weak: "#f97316",        // Laranja - Fraco (Google, Apple, Microsoft)
          fair: "#eab308",        // Amarelo - Regular (Google, Apple, Microsoft)
          good: "#22c55e",        // Verde - Bom (Google, Apple, Microsoft)
          strong: "#10b981",      // Esmeralda - Forte (Google, Apple, Microsoft)
          veryStrong: "#059669",  // Verde escuro - Muito forte (Google, Apple, Microsoft)
          
          // Estados neutros
          empty: "#e5e7eb",       // Cinza - Vazio
          disabled: "#d1d5db",    // Cinza - Desabilitado
        },

        // Sistema de selos de exclusividade - Bolinhas coloridas nos produtos
        exclusivityBadge: {
          common: "#9CA3AF",        // Cinza - Coleção aberta
          onDemand: "#3B82F6",      // Azul - Feito para você (sob demanda)
          limited: "#EF4444",       // Vermelho - Limitado/urgente (drop)
          unique: "#F59E0B",        // Dourado - Raridade (peça única)
          sustainable: "#10B981",   // Verde - Sustentável (upcycling)
        },

        // Sistema de badges de qualidade - Tags de qualidade dos produtos
        qualityBadge: {
          basico: "#9E9E9E",        // Básico - Cinza claro
          qualidade: "#A3B18A",     // Qualidade - Verde oliva
          premium: "#C58F5C",       // Premium - Marrom claro
          altaQualidade: "#112300", // Alta Qualidade - Verde muito escuro
          luxo: "#0B1F3A",          // Luxo - Azul muito escuro
          luxoBorder: "#E5E4E2",    // Borda do Luxo - Cinza muito claro
        },

        // Cores de texto para badges de qualidade
        qualityBadgeText: {
          light: "#FFFFFF",         // Texto claro para Alta Qualidade e Luxo
        },

        // Cores para gráficos e visualizações de dados (analytics e outras aplicações)
        chart: {
          DEFAULT: "#7EBFE6", // Azul claro principal para gráficos
          light: "#A8D4F0",    // Variação mais clara
          dark: "#5BA8D1",    // Variação mais escura
        },
      },
    },
  },
  plugins: [],
}

