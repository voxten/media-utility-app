import { useSettings } from "../stores/settings";

/** The folder a tool writes to: the one picked in the tool, else the default output folder from Settings. */
export function useOutputDir(picked: string): string {
  const fallback = useSettings((s) => s.settings?.outputDir ?? "");
  return picked || fallback;
}
