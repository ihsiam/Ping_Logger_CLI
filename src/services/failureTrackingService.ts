import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import {
  DeviceStatusSchema,
  type DeviceStatus,
  type LogEntry,
} from "../schemas";
import { errorMessage, isFileSystemError } from "../utils/errors";
import { isUp } from "../utils/monitoring";

async function loadDeviceStatus(
  filePath: string,
): Promise<DeviceStatus> {
  let fileData: string;

  try {
    fileData = await fs.readFile(filePath, "utf8");
  } catch (error: unknown) {
    if (isFileSystemError(error) && error.code === "ENOENT") {
      return {};
    }

    if (isFileSystemError(error)) {
      console.warn(
        `WARNING: Could not read device status from ${filePath}: ${error.message}. Starting with empty state.`,
      );
      return {};
    }

    throw error;
  }

  if (!fileData.trim()) {
    console.warn(
      `WARNING: Device status file ${filePath} is empty. Starting with empty state.`,
    );
    return {};
  }

  let deviceStatus: unknown;
  try {
    deviceStatus = JSON.parse(fileData);
  } catch (error: unknown) {
    if (!(error instanceof SyntaxError)) {
      throw error;
    }

    console.warn(
      `WARNING: Device status file ${filePath} contains invalid JSON. Starting with empty state.`,
    );
    return {};
  }

  const parsedStatus = DeviceStatusSchema.safeParse(deviceStatus);
  if (!parsedStatus.success) {
    console.warn(
      `WARNING: Device status file ${filePath} does not contain a valid state object. Starting with empty state.`,
    );
    return {};
  }

  return parsedStatus.data;
}

export async function writeStateAtomically(
  filePath: string,
  deviceStatus: DeviceStatus,
): Promise<void> {
  const content = JSON.stringify(deviceStatus, null, 2);
  const temporaryFilePath = path.join(
    path.dirname(filePath),
    `.${path.basename(filePath)}.${process.pid}.${randomUUID()}.tmp`,
  );
  let fileHandle: Awaited<ReturnType<typeof fs.open>> | undefined;

  try {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    fileHandle = await fs.open(temporaryFilePath, "wx");
    await fileHandle.writeFile(content, "utf8");
    await fileHandle.sync();
    await fileHandle.close();
    fileHandle = undefined;
    await fs.rename(temporaryFilePath, filePath);
  } catch (error: unknown) {
    if (fileHandle) {
      try {
        await fileHandle.close();
      } catch (closeError: unknown) {
        console.warn(
          `WARNING: Could not close temporary state file ${temporaryFilePath}: ${errorMessage(closeError)}`,
        );
      }
    }

    try {
      await fs.unlink(temporaryFilePath);
    } catch (cleanupError: unknown) {
      if (
        !isFileSystemError(cleanupError) ||
        cleanupError.code !== "ENOENT"
      ) {
        console.warn(
          `WARNING: Could not remove temporary state file ${temporaryFilePath}: ${errorMessage(cleanupError)}`,
        );
      }
    }

    throw error;
  }
}

export default async function trackFailures(
  results: readonly Pick<LogEntry, "host" | "statusCode">[],
  filePath: string,
  failureThreshold: number,
): Promise<void> {
  let deviceStatus: DeviceStatus;
  try {
    deviceStatus = await loadDeviceStatus(filePath);

    for (const result of results) {
      if (isUp(result.statusCode)) {
        deviceStatus[result.host] = 0;
      } else {
        const failureCount = (deviceStatus[result.host] || 0) + 1;
        deviceStatus[result.host] = failureCount;

        if (failureCount >= failureThreshold) {
          console.error(
            `WARNING: ${result.host} has failed ${failureCount} consecutive checks!`,
          );
        }
      }
    }
  } catch (error: unknown) {
    throw new Error(`Failed to track device failures: ${errorMessage(error)}`, {
      cause: error,
    });
  }

  try {
    await writeStateAtomically(filePath, deviceStatus);
  } catch (error: unknown) {
    if (isFileSystemError(error)) {
      console.warn(
        `WARNING: Could not save device status to ${filePath}: ${error.message}. Monitoring will continue without persisting state.`,
      );
      return;
    }

    throw new Error(`Failed to track device failures: ${errorMessage(error)}`, {
      cause: error,
    });
  }
}
