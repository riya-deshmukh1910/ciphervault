import { createContext, useContext } from "react";

export type LayoutThemeName = "dark" | "light";

/**
 * The dashboard uses a dark page; all feature pages use a light lavender page.
 * Components that sit directly on the page background (headers, tabs, top bar) read this.
 */
const LayoutThemeContext = createContext<LayoutThemeName>("dark");

export const LayoutThemeProvider = LayoutThemeContext.Provider;

export function useLayoutTheme() {
  return useContext(LayoutThemeContext);
}
