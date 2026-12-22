import assert from "node:assert/strict";
import test from "node:test";
import { access } from "node:fs/promises";
import { constants } from "node:fs";
import { fileURLToPath } from "node:url";
import { hostEnvironment } from "../runtime.js";

const wrapper = fileURLToPath(new URL("../headless-chrome.sh", import.meta.url));

test("AFM host uses an executable headless Chrome shim on macOS", { skip: process.platform !== "darwin" }, async () => {
  await access(wrapper, constants.X_OK);
  const previous = process.env.AFM_CHROME_EXECUTABLE;
  try {
    delete process.env.AFM_CHROME_EXECUTABLE;
    assert.equal((await hostEnvironment()).AFM_CHROME_EXECUTABLE, wrapper);
    process.env.AFM_CHROME_EXECUTABLE = "/custom/chrome";
    assert.equal((await hostEnvironment()).AFM_CHROME_EXECUTABLE, "/custom/chrome");
  } finally {
    if (previous === undefined) delete process.env.AFM_CHROME_EXECUTABLE;
    else process.env.AFM_CHROME_EXECUTABLE = previous;
  }
});
