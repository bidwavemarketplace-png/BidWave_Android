import { useColorScheme } from "react-native";

import { palette } from "../constants/theme";

export const useTheme = () => {
  const scheme = useColorScheme();
  const isDark = scheme === "dark";

  return {
    isDark,
    colors: isDark ? palette.dark : palette.light,
  };
};
