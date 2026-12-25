import { useState } from "react";
import type { JobRunner } from "./useJobRunner";

/** Whether the results of the last run take over the work area: from its end until they are closed. */
export function useResultView(runner: Pick<JobRunner, "jobId">, hasResults: boolean) {
  const [closed, setClosed] = useState<string | null>(null);
  return { open: hasResults && closed !== runner.jobId, close: () => setClosed(runner.jobId) };
}
