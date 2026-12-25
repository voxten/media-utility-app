import { useEffect, useMemo, useState } from "react";
import { createDarkTheme, createLightTheme, type BrandVariants, type Theme } from "@fluentui/react-components";
import type { Accent, ThemePreference } from "../lib/types";
import { useSettings } from "../stores/settings";
import { useUi } from "../stores/ui";
import { brandRamp, TEXT_CONTRAST, withContrast } from "./brandRamp";

const query = () => window.matchMedia("(prefers-color-scheme: dark)");

/** Resolves "system" against the OS setting (WebView2 reports the Windows app theme). */
export function useIsDark(preference: ThemePreference): boolean {
  const [systemDark, setSystemDark] = useState(() => query().matches);
  useEffect(() => {
    const mq = query();
    const listener = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener("change", listener);
    return () => mq.removeEventListener("change", listener);
  }, []);
  return preference === "system" ? systemDark : preference === "dark";
}

// Indigo from the app icon; 80 is the primary button colour in the light theme.
const appBrand: BrandVariants = {
  10: "#0e0f2f",
  20: "#191a49",
  30: "#242662",
  40: "#2f317b",
  50: "#3a3d94",
  60: "#4548ae",
  70: "#5054c7",
  80: "#5b5fe0",
  90: "#6d71e3",
  100: "#8083e7",
  110: "#9295ea",
  120: "#a5a7ee",
  130: "#b7b9f1",
  140: "#cacbf5",
  150: "#dcddf8",
  160: "#efeffc",
};

/** The accent choices besides the app's indigo and the Windows accent, as stored in the settings. */
export const ACCENT_PRESETS = {
  blue: "#0f6cbd",
  teal: "#03787c",
  green: "#107c10",
  orange: "#ca5010",
  red: "#c50f1f",
  pink: "#bf0077",
  purple: "#8764b8",
  graphite: "#5d5a58",
} as const;

/** What the swatch for the app's own accent shows. */
export const APP_ACCENT = appBrand[80];

const fontFamilyBase = '"Inter", "Geist", -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", system-ui, sans-serif';

/** App-specific tokens on top of Fluent's; FluentProvider writes every theme key as a CSS variable. */
export interface AppTheme extends Theme {
  /** The content area behind the cards (Shell), between the window base and the cards. */
  colorAppLayer: string;
  /** The content area over Mica: translucent like WinUI's layer fill, so the backdrop shows under the whole window. */
  colorAppLayerMica: string;
  /** Page titles: the Display optical size of Segoe UI Variable reads better at large sizes. */
  fontFamilyDisplay: string;
}

export const appTokens = {
  colorAppLayer: "var(--colorAppLayer)",
  colorAppLayerMica: "var(--colorAppLayerMica)",
  fontFamilyDisplay: "var(--fontFamilyDisplay)",
} as const;

const fontFamilyDisplay = '"Inter", "Geist", -apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", system-ui, sans-serif';

const DARK_CARD = "#17171b";

// Carbon Dark layering: obsidian rail -> sidebar -> canvas -> elevated Bento cards.
function createAppDarkTheme(brand: BrandVariants): AppTheme {
  // Brand text sits on cards; a dark accent's light shades can still be too dim there.
  const foreground1 = withContrast(brand[110], DARK_CARD, TEXT_CONTRAST);
  return {
    ...createDarkTheme(brand),
    colorBrandForeground1: foreground1,
    colorBrandForeground2: withContrast(brand[120], DARK_CARD, TEXT_CONTRAST),
    colorBrandForegroundLink: foreground1,
    fontFamilyBase,
    fontFamilyDisplay,
    colorAppLayer: "#101013",
    colorAppLayerMica: "rgba(16, 16, 19, 0.85)",
    colorNeutralCardBackground: DARK_CARD,
    colorNeutralCardBackgroundHover: "#1f1f25",
    colorNeutralCardBackgroundPressed: "#141418",
    colorNeutralCardBackgroundSelected: "#212128",
    colorNeutralBackground1: "#111114",
    colorNeutralBackground1Hover: "#1f1f25",
    colorNeutralBackground1Pressed: "#0d0d0f",
    colorNeutralBackground1Selected: "#26262e",
    colorNeutralBackground2: "#121215",
    colorNeutralBackground2Hover: "#1a1a1f",
    colorNeutralBackground2Pressed: "#0f0f12",
    colorNeutralBackground3: "#0d0d0f",
    colorNeutralBackground4: "#121215",
    colorNeutralBackground4Hover: "#1f1f25",
    colorNeutralBackground4Pressed: "#18181d",
    colorNeutralBackground4Selected: "#26262e",
    colorNeutralStroke1: "rgba(255, 255, 255, 0.14)",
    colorNeutralStroke2: "rgba(255, 255, 255, 0.1)",
    colorNeutralStroke3: "rgba(255, 255, 255, 0.08)",
  };
}

function createAppLightTheme(brand: BrandVariants): AppTheme {
  return {
    ...createLightTheme(brand),
    fontFamilyBase,
    fontFamilyDisplay,
    colorAppLayer: "#f4f3ef",
    colorAppLayerMica: "rgba(244, 243, 239, 0.85)",
    colorNeutralCardBackground: "#ffffff",
    colorNeutralCardBackgroundHover: "#faf9f6",
    colorNeutralCardBackgroundPressed: "#f0efe9",
    colorNeutralCardBackgroundSelected: "#f6f5f1",
    colorNeutralBackground1: "#ffffff",
    colorNeutralBackground1Hover: "#f0efe9",
    colorNeutralBackground1Pressed: "#e8e6df",
    colorNeutralBackground2: "#faf9f6",
    colorNeutralBackground2Hover: "#f0efe9",
    colorNeutralBackground2Pressed: "#e8e6df",
    colorNeutralBackground3: "#f2f1ed",
    colorNeutralBackground4: "#faf9f6",
    colorNeutralBackground4Hover: "#eceae3",
    colorNeutralBackground4Pressed: "#e3e1d9",
    colorNeutralBackground4Selected: "#e8e6df",
    colorNeutralStroke1: "rgba(20, 20, 22, 0.16)",
    colorNeutralStroke2: "rgba(20, 20, 22, 0.11)",
    colorNeutralStroke3: "rgba(20, 20, 22, 0.085)",
  };
}

export const darkTheme = createAppDarkTheme(appBrand);
export const lightTheme = createAppLightTheme(appBrand);

/** The theme for a brand colour; null is the app's own indigo. */
export function buildTheme(dark: boolean, brandColor: string | null): AppTheme {
  if (!brandColor) return dark ? darkTheme : lightTheme;
  const brand = brandRamp(brandColor);
  return dark ? createAppDarkTheme(brand) : createAppLightTheme(brand);
}

/** The colour an accent setting stands for; null is the app's indigo (also when Windows gives none). */
export function accentColor(accent: Accent | undefined, systemAccent: string | null): string | null {
  if (accent === "system") return systemAccent;
  return accent && accent !== "app" ? accent : null;
}

/** The app's current theme from the theme and accent settings. */
export function useAppTheme(): { theme: AppTheme; dark: boolean } {
  const dark = useIsDark(useSettings((s) => s.settings?.theme ?? "system"));
  const accent = useSettings((s) => s.settings?.accent);
  const systemAccent = useUi((s) => s.systemAccent);
  const color = accentColor(accent, systemAccent);
  return useMemo(() => ({ dark, theme: buildTheme(dark, color) }), [dark, color]);
}
