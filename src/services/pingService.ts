import type { Device, LogEntry } from "../schemas";
import { errorCode } from "../utils/errors";

async function pingDevice(
  device: Device,
  requestTimeout: number,
): Promise<LogEntry> {
  const startTime = Date.now();
  const timestamp = new Date(startTime).toISOString();
  const controller = new AbortController();
  let timedOut = false;

  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, requestTimeout);

  try {
    const response = await fetch(device.url, {
      signal: controller.signal,
      redirect: "manual",
    });

    clearTimeout(timeout);
    const ms = Date.now() - startTime;

    try {
      await response.body?.cancel();
    } catch {
      console.warn(
        "WARNING: Could not cancel HTTP response body; monitoring result is unchanged.",
      );
    }

    return {
      host: device.url,
      name: device.name,
      statusCode: response.status,
      ms,
      timestamp,
    };
  } catch (error: unknown) {
    const ms = Date.now() - startTime;

    return {
      host: device.url,
      name: device.name,
      statusCode: null,
      ms,
      timestamp,
      error: timedOut ? "timeout" : errorCode(error) ?? "network_error",
    };
  } finally {
    clearTimeout(timeout);
  }
}

export default async function pingDevices(
  devices: readonly Device[],
  requestTimeout: number,
): Promise<LogEntry[]> {
  return Promise.all(
    devices.map((device) => pingDevice(device, requestTimeout)),
  );
}
