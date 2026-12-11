import { useEffect } from "react";
import { registerTour, type Step } from "./tour";

/** Registers a page's tour once `ready` is true. It starts by itself the first time; "Take the tour" replays it. */
export function useTour(key: string, steps: Step[], ready: boolean, delay = 700) {
  useEffect(() => { if (ready) registerTour(key, steps, { delay }); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [key, ready]);
}
