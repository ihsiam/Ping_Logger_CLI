const fs = require("fs").promises;
const path = require("path");

const logDirectory = path.join(__dirname, "../../logs");

// Generate daily JSON Lines file name
function getLogFileName() {
  const date = new Date();

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}.jsonl`;
}

// Append results as JSON Lines
async function saveLogs(
  results,
  filePath = path.join(logDirectory, getLogFileName()),
) {
  const fileName = path.basename(filePath);
  try {
    const logContent = results
      .map((result) => JSON.stringify(result))
      .join("\n");
    if (logContent) {
      await fs.appendFile(filePath, `${logContent}\n`, "utf8");
    }

    console.log(`Logs saved successfully: ${fileName}`);
  } catch (error) {
    throw new Error(`Failed to save logs: ${error.message}`);
  }
}

module.exports = saveLogs;
