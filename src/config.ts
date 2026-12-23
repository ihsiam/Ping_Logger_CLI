import path from "node:path";

const config = {
  configPath: path.join(process.cwd(), "config", "devices.json"),
  REQUEST_TIMEOUT: 5000,
  FAILURE_THRESHOLD: 3,
  statusFilePath: path.join(process.cwd(), "logs", "device-status.json"),
  logDirectory: path.join(process.cwd(), "logs"),
};

export type AppConfig = typeof config;

export default config;
