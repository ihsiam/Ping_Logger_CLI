const fs = require("fs/promises");
const { randomUUID } = require("crypto");
const path = require("path");

const FAILURE_THRESHOLD = 3;
const statusFilePath = path.join(__dirname, "../../logs/device-status.json");

function isFileSystemError(error) {
  return typeof error.code === "string" && /^E[A-Z0-9]+$/.test(error.code);
}

async function loadDeviceStatus(filePath) {
  let fileData;

  try {
    fileData = await fs.readFile(filePath, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") {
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

  let deviceStatus;
  try {
    deviceStatus = JSON.parse(fileData);
  } catch (error) {
    if (!(error instanceof SyntaxError)) {
      throw error;
    }

    console.warn(
      `WARNING: Device status file ${filePath} contains invalid JSON. Starting with empty state.`,
    );
    return {};
  }

  if (
    typeof deviceStatus !== "object" ||
    deviceStatus === null ||
    Array.isArray(deviceStatus)
  ) {
    console.warn(
      `WARNING: Device status file ${filePath} does not contain a valid state object. Starting with empty state.`,
    );
    return {};
  }

  return deviceStatus;
}

async function writeStateAtomically(filePath, deviceStatus) {
  const content = JSON.stringify(deviceStatus, null, 2);
  const temporaryFilePath = path.join(
    path.dirname(filePath),
    `.${path.basename(filePath)}.${process.pid}.${randomUUID()}.tmp`,
  );
  let fileHandle;

  try {
    fileHandle = await fs.open(temporaryFilePath, "wx");
    await fileHandle.writeFile(content, "utf8");
    await fileHandle.sync();
    await fileHandle.close();
    fileHandle = undefined;
    await fs.rename(temporaryFilePath, filePath);
  } catch (error) {
    if (fileHandle) {
      try {
        await fileHandle.close();
      } catch (closeError) {
        error.closeError = closeError;
      }
    }

    try {
      await fs.unlink(temporaryFilePath);
    } catch (cleanupError) {
      if (cleanupError.code !== "ENOENT") {
        error.cleanupError = cleanupError;
      }
    }

    throw error;
  }
}

async function trackFailures(results, filePath = statusFilePath) {
  let deviceStatus;
  try {
    deviceStatus = await loadDeviceStatus(filePath);

    results.forEach((result) => {
      const isSuccess = result.statusCode >= 200 && result.statusCode < 400;

      if (isSuccess) {
        deviceStatus[result.host] = 0;
      } else {
        deviceStatus[result.host] = (deviceStatus[result.host] || 0) + 1;

        if (deviceStatus[result.host] >= FAILURE_THRESHOLD) {
          console.log(
            `WARNING: ${result.host} has failed ${deviceStatus[result.host]} consecutive checks!`,
          );
        }
      }
    });
  } catch (error) {
    throw new Error(`Failed to track device failures: ${error.message}`);
  }

  try {
    await writeStateAtomically(filePath, deviceStatus);
  } catch (error) {
    if (isFileSystemError(error)) {
      const cleanupDetails = [error.closeError, error.cleanupError]
        .filter(Boolean)
        .map((cleanupError) => cleanupError.message)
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

    throw new Error(`Failed to track device failures: ${error.message}`);
  }
}

module.exports = trackFailures;
