import config, { type AppConfig } from "./config";
import loadDevices from "./services/deviceConfigService";
import trackFailures from "./services/failureTrackingService";
import saveLogs from "./services/logService";
import pingDevices from "./services/pingService";
import { errorMessage } from "./utils/errors";

export async function main(appConfig: AppConfig = config): Promise<void> {
  try {
    const devices = loadDevices(appConfig.configPath);
    const results = await pingDevices(devices, appConfig.REQUEST_TIMEOUT);

    await trackFailures(
      results,
      appConfig.statusFilePath,
      appConfig.FAILURE_THRESHOLD,
    );
    await saveLogs(results, appConfig.logDirectory);
  } catch (error: unknown) {
    console.error(errorMessage(error));
    process.exitCode = 1;
  }
}

if (require.main === module) {
  void main();
}
