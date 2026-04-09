export const palette = {
  light: {
    background: "#F4F7FB",
    surface: "#FFFFFF",
    secondarySurface: "#EEF3FA",
    card: "#0F172A",
    text: "#0F172A",
    mutedText: "#64748B",
    border: "#D9E2EC",
    primary: "#0EA5E9",
    success: "#16A34A",
    warning: "#F59E0B",
    danger: "#DC2626",
    accent: "#22C55E",
  },
  dark: {
    background: "#08111F",
    surface: "#101B2D",
    secondarySurface: "#162337",
    card: "#DDE9F7",
    text: "#F8FAFC",
    mutedText: "#94A3B8",
    border: "#23324A",
    primary: "#38BDF8",
    success: "#22C55E",
    warning: "#FBBF24",
    danger: "#F87171",
    accent: "#34D399",
  },
};

export type ThemeColors = typeof palette.light;
