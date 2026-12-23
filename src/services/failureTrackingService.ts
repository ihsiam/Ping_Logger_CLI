import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import type { LogEntry } from "../schemas";

interface AtomicWriteError extends Error {
  code?: string;
  closeError?: unknown;
  cleanupError?: unknown;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isFileSystemError(error: unknown): error is Error & { code: string } {
  return (
    error instanceof Error &&
    "code" in error &&
    typeof error.code === "string" &&
    /^E[A-Z0-9]+$/.test(error.code)
  );
}

function isDeviceStatus(value: unknown): value is Record<string, number> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.values(value).every(
      (count) => typeof count === "number" && Number.isFinite(count),
    )
  );
}

async function loadDeviceStatus(
  filePath: string,
): Promise<Record<string, number>> {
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

  if (!isDeviceStatus(deviceStatus)) {
    console.warn(
      `WARNING: Device status file ${filePath} does not contain a valid state object. Starting with empty state.`,
    );
    return {};
  }

  return deviceStatus;
}

async function writeStateAtomically(
  filePath: string,
  deviceStatus: Record<string, number>,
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
    let closeError: unknown;
    let cleanupError: unknown;
    if (fileHandle) {
      try {
        await fileHandle.close();
      } catch (caughtCloseError: unknown) {
        closeError = caughtCloseError;
      }
    }

    try {
      await fs.unlink(temporaryFilePath);
    } catch (caughtCleanupError: unknown) {
      if (
        !isFileSystemError(caughtCleanupError) ||
        caughtCleanupError.code !== "ENOENT"
      ) {
        cleanupError = caughtCleanupError;
      }
    }

    const writeError: AtomicWriteError = new Error(errorMessage(error));
    if (isFileSystemError(error)) {
      writeError.code = error.code;
    }
    if (closeError !== undefined) {
      writeError.closeError = closeError;
    }
    if (cleanupError !== undefined) {
      writeError.cleanupError = cleanupError;
    }
    throw writeError;
  }
}

export default async function trackFailures(
  results: readonly Pick<LogEntry, "host" | "statusCode">[],
  filePath: string,
  failureThreshold: number,
): Promise<void> {
  let deviceStatus: Record<string, number>;
  try {
    deviceStatus = await loadDeviceStatus(filePath);

    for (const result of results) {
      const isSuccess =
        result.statusCode !== null &&
        result.statusCode >= 200 &&
        result.statusCode < 400;

      if (isSuccess) {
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
    throw new Error(`Failed to track device failures: ${errorMessage(error)}`);
  }

  try {
    await writeStateAtomically(filePath, deviceStatus);
  } catch (error: unknown) {
    if (isFileSystemError(error)) {
      const closeError = "closeError" in error ? error.closeError : undefined;
      const cleanupError =
        "cleanupError" in error ? error.cleanupError : undefined;
      const cleanupDetails = [closeError, cleanupError]
        .filter((detail): detail is Error => detail instanceof Error)
        .map((detail) => detail.message)
        .join("; ");
      console.warn(
        `WARNING: Could not save device status to ${filePath}: ${error.message}. ${
          cleanupDetails
            ? `Temporary-file cleanup issue: ${cleanupDetails}. `
            : ""
        }Monitoring will continue without persisting state.`,
      );
      return;
    }

    throw new Error(`Failed to track device failures: ${errorMessage(error)}`);
  }
}
