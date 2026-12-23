import fs from "node:fs/promises";
import path from "node:path";
import type { LogEntry } from "../schemas";

function getLogFileName(): string {
  const date = new Date();

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}.jsonl`;
}

export default async function saveLogs(
  results: readonly LogEntry[],
  logDirectory: string,
): Promise<void> {
  const filePath = path.join(logDirectory, getLogFileName());
  const fileName = path.basename(filePath);
  try {
    await fs.mkdir(logDirectory, { recursive: true });
    const logContent = results
      .map((result) => JSON.stringify(result))
      .join("\n");
    if (logContent) {
      await fs.appendFile(filePath, `${logContent}\n`, "utf8");
    }

    console.log(`Logs saved successfully: ${fileName}`);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to save logs: ${message}`);
  }
}
