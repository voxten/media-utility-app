import { tokens } from "@fluentui/react-components";

/**
 * Colours for chrome drawn on top of user images (labels, sliders, brush cursors).
 * They stay the same in light and dark themes because the backdrop is the picture, not the app.
 */
export const ON_IMAGE = {
  scrim: "rgba(0, 0, 0, 0.6)",
  light: tokens.colorNeutralForegroundStaticInverted,
  dark: tokens.colorNeutralForeground1Static,
  outline: "rgba(0, 0, 0, 0.6)",
  hairline: "rgba(0, 0, 0, 0.25)",
  /** Paper behind PDF page renders, which have no background of their own. */
  paper: "#ffffff",
} as const;
