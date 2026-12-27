import { z } from "zod";

function isHttpUrl(value: string): boolean {
  try {
    const protocol = new URL(value).protocol;
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}

export const DeviceSchema = z.object({
  name: z
    .string({
      error: (issue) =>
        issue.input === undefined
          ? "Name is required."
          : "Name must be a string.",
    })
    .refine((name) => name.trim().length > 0, {
      message: "Name is required.",
    }),
  url: z
    .string({
      error: (issue) =>
        issue.input === undefined
          ? "URL is required."
          : "URL must be a string.",
    })
    .url("Invalid URL.")
    .refine(isHttpUrl, { message: "URL must use http or https." }),
}).strict();

export const LogEntrySchema = z.object({
  host: z.string(),
  statusCode: z.number().int().nullable(),
  ms: z.number().finite().nonnegative(),
}).strict();

export const DeviceStatusSchema = z.record(z.string(), z.number().finite());

export type Device = z.infer<typeof DeviceSchema>;
export type LogEntry = z.infer<typeof LogEntrySchema>;
export type DeviceStatus = z.infer<typeof DeviceStatusSchema>;
