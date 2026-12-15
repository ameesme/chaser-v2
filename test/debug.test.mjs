import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

for (const debug of [undefined, "0", "1"]) {
  test(`server debug logging with CHASER_DEBUG=${debug}`, { timeout: 10_000 }, async (t) => {
    const cwd = await mkdtemp(join(tmpdir(), "chaser-debug-"));
    const data = join(cwd, "data");
    t.after(() => rm(cwd, { recursive: true, force: true }));
    await cp(new URL("../data-example/", import.meta.url), data, { recursive: true });
    const path = join(data, "environments.json");
    const environments = JSON.parse(await readFile(path, "utf8"));
    for (const environment of environments) {
      for (const output of environment.outputs) output.enabled = false;
    }
    await writeFile(path, JSON.stringify(environments));

    const env = { ...process.env, PORT: "0" };
    if (debug === undefined) delete env.CHASER_DEBUG;
    else env.CHASER_DEBUG = debug;
    const entry = fileURLToPath(new URL("../dist/index.js", import.meta.url));
    const server = spawn(process.execPath, [entry], {
      cwd,
      env,
      stdio: ["ignore", "pipe", "pipe"],
    });
    const closed = once(server, "close");
    t.after(async () => {
      server.kill();
      await closed;
    });
    let logs = "";
    let errors = "";
    server.stderr.on("data", (chunk) => { errors += chunk; });
    const port = await new Promise((resolve, reject) => {
      server.stdout.on("data", (chunk) => {
        logs += chunk;
        const address = /Server listening at http:\/\/127\.0\.0\.1:(\d+)/.exec(logs);
        if (address) resolve(address[1]);
      });
      closed.then(([code]) => reject(new Error(`Server exited (${code}): ${errors}`)), reject);
      t.signal.addEventListener("abort", () => reject(t.signal.reason), { once: true });
    });
    assert.deepEqual(await (await fetch(`http://127.0.0.1:${port}/health`)).json(), { ok: true });
    assert.equal(logs.includes('"tag":"startup-debug"'), debug === "1", logs);
    assert.equal(logs.includes("[render-debug]"), debug === "1", logs);
  });
}
