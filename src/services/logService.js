const fs = require("fs").promises;
const path = require("path");

const logDirectory = path.join(__dirname, "../../logs");

// Generate file name
function getLogFileName() {
  const date = new Date();

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}.json`;
}

// Save results in JSON file
async function saveLogs(results) {
  const fileName = getLogFileName();
  const filePath = path.join(logDirectory, fileName);

  try {
    let existingLogs = [];

    try {
      const fileData = await fs.readFile(filePath, "utf8");
      existingLogs = JSON.parse(fileData);
    } catch (error) {
      if (error.code !== "ENOENT") {
        throw error;
      }
    }

    const updatedLogs = [...existingLogs, ...results];

    await fs.writeFile(filePath, JSON.stringify(updatedLogs, null, 2), "utf8");

    console.log(`Logs saved successfully: ${fileName}`);
  } catch (error) {
    throw new Error(`Failed to save logs: ${error.message}`);
  }
}

module.exports = saveLogs;
