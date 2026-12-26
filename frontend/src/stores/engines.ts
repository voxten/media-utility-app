import { create } from "zustand";
import { api } from "../lib/bridge";
import type { EngineInfo } from "../lib/types";

interface EnginesState {
  engines: EngineInfo[] | null;
  /** The running or last update job; EngineUpdateHost reports its outcome. */
  jobId: string | null;
  /** The engine that job updates; null when it updates every engine with a newer version. */
  engineId: string | null;
  checking: boolean;
  load: () => Promise<void>;
  check: () => Promise<void>;
  update: (id?: string) => Promise<void>;
  reset: () => Promise<void>;
}

export const useEngines = create<EnginesState>((set) => ({
  engines: null,
  jobId: null,
  engineId: null,
  checking: false,
  load: async () => {
    set({ engines: await api.system.engines() });
  },
  check: async () => {
    set({ checking: true });
    try {
      set({ engines: await api.system.checkEngines() });
    } finally {
      set({ checking: false });
    }
  },
  update: async (id) => {
    set({ jobId: await api.system.updateEngines(id), engineId: id ?? null });
  },
  reset: async () => {
    set({ engines: await api.system.resetEngines() });
  },
}));
