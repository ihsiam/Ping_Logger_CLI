import assert from "node:assert/strict";
import {
  errorCode,
  errorMessage,
  isFileSystemError,
} from "../src/utils/errors";

function run(): void {
  assert.equal(errorMessage(new Error("standard error")), "standard error");
  assert.equal(errorMessage(undefined), "undefined");
  assert.equal(errorMessage(null), "null");
  assert.equal(errorMessage(42), "42");
  assert.equal(
    errorMessage({ message: "unknown error object" }),
    "[object Object]",
  );
  assert.equal(
    errorMessage({
      [Symbol.toPrimitive]() {
        throw new Error("cannot convert");
      },
    }),
    "Unknown error",
  );

  const filesystemError = Object.assign(new Error("missing"), {
    code: "ENOENT",
  });
  assert.equal(isFileSystemError(filesystemError), true);
  assert.equal(isFileSystemError(new Error("not a filesystem error")), false);
  assert.equal(
    isFileSystemError(Object.assign(new Error("unknown code"), { code: "OTHER" })),
    false,
  );

  assert.equal(errorCode(new Error("no code")), undefined);
  assert.equal(
    errorCode(
      new TypeError("request failed", {
        cause: Object.assign(new Error("DNS lookup failed"), {
          code: "ENOTFOUND",
        }),
      }),
    ),
    "ENOTFOUND",
  );
  assert.equal(errorCode({ code: "invalid-code" }), undefined);
  const cyclicError: { code: string; cause?: unknown } = { code: "EIO" };
  cyclicError.cause = cyclicError;
  assert.equal(errorCode(cyclicError), "EIO");

  console.log("Error utility tests passed.");
}

run();
