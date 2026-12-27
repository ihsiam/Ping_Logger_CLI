import assert from "node:assert/strict";
import { isUp } from "../src/utils/monitoring";

function run(): void {
  assert.equal(isUp(200), true);
  assert.equal(isUp(301), true);
  assert.equal(isUp(404), false);
  assert.equal(isUp(500), false);
  assert.equal(isUp(null), false);

  console.log("Monitoring rule tests passed.");
}

run();
