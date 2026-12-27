import assert from "node:assert/strict";
import { errorMessage, isFileSystemError } from "../src/utils/errors";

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

  console.log("Error utility tests passed.");
}

run();
