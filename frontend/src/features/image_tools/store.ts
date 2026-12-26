// Image tools state, kept across page switches: files, per-file edits and how files are saved.

import { create } from "zustand";
import { DEFAULT_COMPRESSION, type Compression } from "./compression";
import type { ImageOperations } from "./types";

interface ImageToolsForm extends Compression {
  files: string[];
  selected: number;
  opsByFile: Record<string, ImageOperations>;
  sizes: Record<string, { width: number; height: number }>;
  outputDir: string;
  set: (patch: Partial<Omit<ImageToolsForm, "set">>) => void;
}

export const useImageToolsForm = create<ImageToolsForm>((set) => ({
  files: [],
  selected: 0,
  opsByFile: {},
  sizes: {},
  ...DEFAULT_COMPRESSION,
  outputDir: "",
  set: (patch) => set(patch),
}));
