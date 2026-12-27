import "dotenv/config";
import path from "node:path";
import { z } from "zod";

const positiveNumberPattern = /^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/;
const positiveIntegerPattern = /^\d+$/;
const maxRequestTimeout = 2_147_483_647;

const environmentSchema = z.object({
  REQUEST_TIMEOUT: z
    .string()
    .trim()
    .regex(
      positiveNumberPattern,
      "REQUEST_TIMEOUT must be a valid positive number.",
    )
    .transform(Number)
    .pipe(
      z
        .number()
        .finite()
        .positive("REQUEST_TIMEOUT must be greater than 0.")
        .max(
          maxRequestTimeout,
          `REQUEST_TIMEOUT must not exceed ${maxRequestTimeout} milliseconds.`,
        ),
    ),
  FAILURE_THRESHOLD: z
    .string()
    .trim()
    .regex(
      positiveIntegerPattern,
      "FAILURE_THRESHOLD must be a positive integer.",
    )
    .transform(Number)
    .pipe(
      z
        .number()
        .finite()
        .int()
        .positive("FAILURE_THRESHOLD must be a positive integer.")
        .max(
          Number.MAX_SAFE_INTEGER,
          "FAILURE_THRESHOLD must be a safe integer.",
        ),
    ),
  CONFIG_PATH: z
    .string()
    .refine((value) => value.trim().length > 0, {
      message: "CONFIG_PATH must not be empty or whitespace.",
    })
    .transform((value) => value.trim()),
  STATUS_FILE_PATH: z
    .string()
    .refine((value) => value.trim().length > 0, {
      message: "STATUS_FILE_PATH must not be empty or whitespace.",
    })
    .transform((value) => value.trim()),
  LOG_DIRECTORY: z
    .string()
    .refine((value) => value.trim().length > 0, {
      message: "LOG_DIRECTORY must not be empty or whitespace.",
    })
    .transform((value) => value.trim()),
});

export function createConfig(environment: NodeJS.ProcessEnv = process.env) {
  const result = environmentSchema.safeParse({
    REQUEST_TIMEOUT: environment.REQUEST_TIMEOUT ?? "5000",
    FAILURE_THRESHOLD: environment.FAILURE_THRESHOLD ?? "3",
    CONFIG_PATH: environment.CONFIG_PATH ?? "config/devices.json",
    STATUS_FILE_PATH: environment.STATUS_FILE_PATH ?? "logs/device-status.json",
    LOG_DIRECTORY: environment.LOG_DIRECTORY ?? "logs",
  });

  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${details}`, {
      cause: result.error,
    });
  }

  return {
    configPath: path.resolve(process.cwd(), result.data.CONFIG_PATH),
    REQUEST_TIMEOUT: result.data.REQUEST_TIMEOUT,
    FAILURE_THRESHOLD: result.data.FAILURE_THRESHOLD,
    statusFilePath: path.resolve(process.cwd(), result.data.STATUS_FILE_PATH),
    logDirectory: path.resolve(process.cwd(), result.data.LOG_DIRECTORY),
  };
}

export type AppConfig = ReturnType<typeof createConfig>;

const config = createConfig();

export default config;
