import type { Device, LogEntry } from "../schemas";

async function pingDevice(
  device: Device,
  requestTimeout: number,
): Promise<LogEntry> {
  const startTime = Date.now();
  const controller = new AbortController();

  const timeout = setTimeout(() => {
    controller.abort();
  }, requestTimeout);

  try {
    const response = await fetch(device.url, {
      signal: controller.signal,
    });

    const endTime = Date.now();
    const ms = endTime - startTime;

    return {
      host: device.url,
      statusCode: response.status,
      ms,
    };
  } catch {
    const endTime = Date.now();
    const ms = endTime - startTime;

    return {
      host: device.url,
      statusCode: null,
      ms,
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
