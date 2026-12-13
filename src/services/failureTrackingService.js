const fs = require("fs/promises");
const path = require("path");

const FAILURE_THRESHOLD = 3;
const statusFilePath = path.join(__dirname, "../../logs/device-status.json");

async function trackFailures(results) {
  try {
    let deviceStatus = {};

    try {
      const fileData = await fs.readFile(statusFilePath, "utf8");
      deviceStatus = JSON.parse(fileData);
    } catch (error) {
      if (error.code !== "ENOENT") {
        throw error;
      }
    }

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

    await fs.writeFile(
      statusFilePath,
      JSON.stringify(deviceStatus, null, 2),
      "utf8",
    );
  } catch (error) {
    throw new Error(`Failed to track device failures: ${error.message}`);
  }
}

module.exports = trackFailures;
