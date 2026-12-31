/**
 * Utility to wake up the backend (useful for Render free tier which sleeps after 15m).
 * Pings the /health endpoint until it responds with 200 OK.
 * Includes deduplication so multiple concurrent calls only trigger one polling loop.
 */

type WakeRun = {
  controller: AbortController;
  promise: Promise<boolean>;
};

let wakeRun: WakeRun | null = null;

export function cancelWakeBackend(): void {
  wakeRun?.controller.abort();
  wakeRun = null;
}

function waitForRetry(ms: number, signal: AbortSignal): Promise<boolean> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve(false);
      return;
    }

    const timeoutId = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve(true);
    }, ms);
    const onAbort = () => {
      clearTimeout(timeoutId);
      signal.removeEventListener("abort", onAbort);
      resolve(false);
    };

    signal.addEventListener("abort", onAbort, { once: true });
  });
}

export function wakeBackend(onWarming?: () => void): Promise<boolean> {
  if (wakeRun) {
    return wakeRun.promise;
  }

  const controller = new AbortController();
  const promise = (async () => {
    const maxDuration = 90000; // 90 seconds
    const interval = 3000; // 3 seconds
    const startTime = Date.now();
    const apiUrl = process.env.NEXT_PUBLIC_API_URL;

    if (!apiUrl) {
      console.warn("[wakeBackend] NEXT_PUBLIC_API_URL is not defined.");
      return false;
    }

    let isInitialPing = true;
    while (Date.now() - startTime < maxDuration) {
      if (controller.signal.aborted) {
        return false;
      }

      const pingController = new AbortController();
      const abortPing = () => pingController.abort();
      controller.signal.addEventListener("abort", abortPing, { once: true });
      const timeoutId = setTimeout(() => pingController.abort(), 2000);

      try {
        const res = await fetch(`${apiUrl}/health`, {
          method: "GET",
          signal: pingController.signal,
          cache: "no-store",
        });

        if (res.ok) {
          console.log(`[wakeBackend] Backend is awake! (took ${Date.now() - startTime}ms)`);
          return true;
        }
      } catch {
        if (controller.signal.aborted) {
          return false;
        }
      } finally {
        clearTimeout(timeoutId);
        controller.signal.removeEventListener("abort", abortPing);
      }

      if (controller.signal.aborted) {
        return false;
      }

      if (isInitialPing) {
        isInitialPing = false;
        onWarming?.();
      }

      if (!(await waitForRetry(interval, controller.signal))) {
        return false;
      }
    }

    console.warn("[wakeBackend] Timed out waiting for backend to wake up.");
    return false;
  })().finally(() => {
    if (wakeRun?.controller === controller) {
      wakeRun = null;
    }
  });

  wakeRun = { controller, promise };
  return promise;
}
