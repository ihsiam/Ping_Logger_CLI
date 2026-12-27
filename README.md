# Ping Logger CLI

Ping Logger CLI performs one monitoring pass over a configured list of HTTP and
HTTPS endpoints. It records each response and its duration, keeps consecutive
failure counts between runs, and reports when a device reaches the configured
failure threshold.

## Prerequisites

- Node.js 18 or newer (the application uses Node's built-in `fetch`).
- npm, normally included with Node.js.

## Installation

From the project directory:

```bash
npm ci
cp .env.example .env
```

Edit `.env` if you want to change the defaults. The real `.env` file is ignored
by Git. The default device list is `config/devices.json`.

## Environment configuration

An optional `.env` file in the current working directory is loaded at startup.
Variables already set in the process environment take precedence over values in
that file. Relative paths are resolved from the current working directory.

| Variable            | Default                   | Purpose and validation                                                                                                                                |
| ------------------- | ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `REQUEST_TIMEOUT`   | `5000`                    | Maximum wait for each endpoint's response headers, in milliseconds. Must be greater than zero and no greater than `2147483647` (Node.js timer limit). |
| `FAILURE_THRESHOLD` | `3`                       | Consecutive failed checks before a warning is printed. Must be a positive safe integer.                                                               |
| `CONFIG_PATH`       | `config/devices.json`     | Path to the JSON device list.                                                                                                                         |
| `STATUS_FILE_PATH`  | `logs/device-status.json` | Path to persisted consecutive-failure counts.                                                                                                         |
| `LOG_DIRECTORY`     | `logs`                    | Directory for daily JSON Lines logs.                                                                                                                  |

Path variables cannot be empty or whitespace-only. Invalid environment values
are printed as a configuration error and stop the application with exit code 1.

## Device configuration

The configured JSON file must contain a non-empty array. Each device must have
exactly these fields:

```json
[
  { "name": "GitHub", "url": "https://github.com" },
  { "name": "Local service", "url": "http://127.0.0.1:8080/health" }
]
```

`name` must be a non-empty string. `url` must be a valid HTTP or HTTPS URL.
Invalid entries are reported and skipped; if no valid devices remain, the run
stops with an error. A missing file, invalid JSON, or a top-level value other
than a non-empty array also stops the run. Extra device fields are rejected.

## Monitoring behavior

The CLI sends one GET request per device, concurrently. The request timeout
aborts requests that do not receive response headers in time. Redirects are
not followed: the status from the configured endpoint's original response is
recorded. Any HTTP status from 200 through 399 is considered up; all other
HTTP statuses and requests that receive no response are considered failures.

Requests without an HTTP response have a `null` status and an `error` value.
Timeouts are recorded as `timeout`; when available, underlying network error
codes such as `ECONNREFUSED` and `ENOTFOUND` are recorded. Other fetch failures
are recorded as `network_error`. Response bodies are canceled after response
headers are captured.

## Logging

Logs are appended to one file per local calendar day in `LOG_DIRECTORY`, named
`YYYY-MM-DD.jsonl`. Every line is a JSON object. New entries contain:

| Field        | Meaning                                                          |
| ------------ | ---------------------------------------------------------------- |
| `host`       | Configured endpoint URL.                                         |
| `name`       | Configured device name.                                          |
| `statusCode` | HTTP status, or `null` when no response was received.            |
| `ms`         | Elapsed request time in milliseconds.                            |
| `timestamp`  | Check start time in ISO 8601 UTC format.                         |
| `error`      | Failure reason, present only when no HTTP response was received. |

Older log entries without `name` or `timestamp` remain compatible. A successful
log write prints the destination file name; logging errors are reported and
cause the run to exit unsuccessfully.

## State management

`STATUS_FILE_PATH` stores a JSON object mapping each endpoint URL to its
consecutive failure count. A successful status resets that endpoint's count to
zero. Missing state starts empty. Empty, malformed, unreadable, or
schema-invalid state is reported as a warning and treated as empty state;
failure counts must be non-negative integers.

State updates are written to a unique temporary file in the destination
directory, flushed, and renamed over the previous state file. Failed writes
attempt to close and remove the temporary file while preserving the original
error. If state cannot be saved, a warning is printed and monitoring continues
without persisted state. Concurrent CLI runs are not locked and may overwrite
each other's updates.

## Example output

```text
WARNING: https://httpbin.org/status/404 has failed 3 consecutive checks!
WARNING: https://httpbin.org/status/500 has failed 3 consecutive checks!
WARNING: https://httpbin.org/delay/10 has failed 3 consecutive checks!
WARNING: https://this-domain-should-not-exist-123456789.com has failed 3 consecutive checks!
WARNING: http://127.0.0.1:9999 has failed 3 consecutive checks!
Logs saved successfully: 2026-12-27.jsonl
```

## Development and tests

```bash
npm run dev
npm test
npm run check
npm run build
```

- `npm run dev` runs the TypeScript application using `tsx`.
- `npm test` runs the local HTTP smoke test and tests for persistence,
  configuration, validation, error utilities, and monitoring behavior. Tests
  use temporary files and a local HTTP server; they do not depend on external
  internet services or write to the configured log and state files.
- `npm run check` type-checks the project without emitting files.
- `npm run build` compiles the project to `dist/`.

## Production

Build while development dependencies are installed, then install only runtime
dependencies and start the compiled application:

```bash
npm ci
npm run build
npm ci --omit=dev
npm start
```

The production entry point is `dist/src/index.js`. Production startup uses
Node.js directly and does not require `tsx` or the TypeScript compiler.
`dotenv` and `zod` are runtime dependencies, so environment loading and
validation are available in production.

## Project layout

```text
.
|-- .env.example
|-- .gitignore
|-- README.md
|-- package.json
|-- package-lock.json
|-- tsconfig.json
|-- config/
|   `-- devices.json
|-- logs/
|   |-- 2026-12-21.jsonl
|   |-- 2026-12-23.jsonl
|   |-- 2026-12-27.jsonl
|   `-- device-status.json
|-- src/
|   |-- config.ts
|   |-- index.ts
|   |-- schemas.ts
|   |-- services/
|   |   |-- deviceConfigService.ts
|   |   |-- failureTrackingService.ts
|   |   |-- logService.ts
|   |   `-- pingService.ts
|   `-- utils/
|       |-- errors.ts
|       `-- monitoring.ts
`-- test/
    |-- config.ts
    |-- deviceConfig.ts
    |-- errors.ts
    |-- monitoring.ts
    |-- persistence.ts
    |-- smoke.ts
    `-- test.json
```

## Self-Evaluation — Ping Logger CLI

| Dimension                                | Score (1–4) | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ---------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1 Functionality                         | 3           | Reads the configured device array and writes timestamped JSON Lines entries with status and latency in [logs/2026-12-27.jsonl](logs/2026-12-27.jsonl); [pingService.ts](src/services/pingService.ts) records unreachable hosts and network errors without crashing, and [failureTrackingService.ts](src/services/failureTrackingService.ts) persists consecutive failures. It is not a 4 because no `--input` or `--out` CLI arguments are implemented. |
| D2 Code Quality & Architecture           | 4           | [main()](src/index.ts) delegates to extracted configuration, device, ping, failure, and log services; the implementation is separated across [src/services/](src/services/) and uses meaningful names and pure helpers such as [monitoring.ts](src/utils/monitoring.ts).                                                                                                                                                                                |
| D3 Validation, Security & Error Handling | 4           | [schemas.ts](src/schemas.ts) rejects malformed or non-HTTP URLs, [deviceConfigService.ts](src/services/deviceConfigService.ts) returns clear configuration errors, [pingService.ts](src/services/pingService.ts) applies an abort timeout, and [config.ts](src/config.ts) validates environment values.                                                                                                                                                 |
| D4 Developer Experience                  | 4           | [package.json](package.json) declares Node.js `>=18` and a `npm start` script, [README.md](#installation) provides setup and execution instructions, and [Example output](#example-output) shows a successful command run with failure warnings and the log destination.                                                                                                                                                                                |
| D5 Testing & Observability               | 4           | The repository has multiple merged PRs and commits (including merged PRs #1–#12), [Example output](#example-output) demonstrates a manual run, and the [smoke test](test/smoke.ts) uses [test.json](test/test.json) to exercise success, server failure, timeout, and connection-failure paths. The [daily log](logs/2026-12-27.jsonl) also provides observable run output.                                                                             |

**Total:** 19/20 (ship bar: 15, with no dimension below 3)

Reviewed by: self
Date: 2026-12-27
