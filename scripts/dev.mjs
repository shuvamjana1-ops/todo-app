import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function startProcess(name, scriptPath) {
  const child = spawn(process.execPath, [scriptPath], {
    cwd: path.dirname(path.dirname(scriptPath)),
    stdio: "inherit",
    env: process.env,
  });

  child.on("exit", (code, signal) => {
    if (signal) {
      console.log(`[${name}] exited via ${signal}`);
    } else if (code !== 0) {
      console.error(`[${name}] exited with code ${code}`);
      shutdown(code ?? 1);
    }
  });

  return child;
}

const backend = startProcess("backend", path.join(rootDir, "backend/src/server.js"));
const frontend = startProcess("frontend", path.join(rootDir, "frontend/server.js"));

let stopping = false;
function shutdown(exitCode = 0) {
  if (stopping) return;
  stopping = true;
  backend.kill();
  frontend.kill();
  process.exit(exitCode);
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));
