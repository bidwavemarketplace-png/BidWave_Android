import { useColorScheme } from "react-native";

const palette = {
  light: {
    background: "#0F0A1D",
    surface: "#17112B",
    secondarySurface: "#23183D",
    text: "#F4F7FF",
    mutedText: "#B5B0D6",
    border: "#31235A",
    primary: "#14C9FF",
    success: "#58F2E9",
    warning: "#C05CFF",
    danger: "#FF5F95"
  },
  dark: {
    background: "#0B0717",
    surface: "#151028",
    secondarySurface: "#21163A",
    text: "#F7FAFF",
    mutedText: "#AAA4D5",
    border: "#302057",
    primary: "#1ED8FF",
    success: "#62F4EA",
    warning: "#BC62FF",
    danger: "#FF6A9A"
  }
};

export const useTheme = () => {
  const scheme = useColorScheme();
  const isDark = scheme === "dark";

  return {
    isDark,
    colors: isDark ? palette.dark : palette.light
  };
};
