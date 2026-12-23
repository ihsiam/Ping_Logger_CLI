import fs from "node:fs";
import { DeviceSchema, type Device } from "../schemas";

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isFileSystemError(
  error: unknown,
): error is Error & { code: string } {
  return (
    error instanceof Error &&
    "code" in error &&
    typeof error.code === "string"
  );
}

function describeDeviceError(device: unknown, message: string): string {
  if (
    typeof device === "object" &&
    device !== null &&
    !Array.isArray(device) &&
    "name" in device &&
    typeof device.name === "string" &&
    device.name.trim()
  ) {
    return `Skipping ${device.name}: ${message}`;
  }

  return `Skipping invalid device: ${message}`;
}

export default function loadDevices(configPath: string): Device[] {
  let devicesData: unknown;
  let fileData: string;

  try {
    fileData = fs.readFileSync(configPath, "utf8");
  } catch (error: unknown) {
    if (isFileSystemError(error) && error.code === "ENOENT") {
      throw new Error(`${configPath} not found`, { cause: error });
    }

    throw new Error(`Could not read ${configPath}: ${errorMessage(error)}`, {
      cause: error,
    });
  }

  try {
    devicesData = JSON.parse(fileData);
  } catch (error: unknown) {
    throw new Error(`${configPath} is not valid JSON: ${errorMessage(error)}`, {
      cause: error,
    });
  }

  if (!Array.isArray(devicesData)) {
    throw new Error("Device configuration must be an array.");
  }

  if (devicesData.length === 0) {
    throw new Error("No devices configured. Please add at least one device.");
  }

  const devices: Device[] = [];
  const rawDevices: unknown[] = devicesData;
  for (const device of rawDevices) {
    const parsedDevice = DeviceSchema.safeParse(device);
    if (parsedDevice.success) {
      devices.push(parsedDevice.data);
    } else {
      const message = parsedDevice.error.issues
        .map((issue) => issue.message)
        .join(" ");
      console.error(describeDeviceError(device, message));
    }
  }

  if (devices.length === 0) {
    throw new Error("No valid devices found. Check your devices.json file.");
  }

  return devices;
}
