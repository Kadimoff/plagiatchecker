import { spawn } from "child_process";
import path from "path";

const root = process.cwd();
const cliPath = path.join(root, "python_service", "cli.py");

export function runPython<T>(args: string[]): Promise<T> {
  return new Promise((resolve, reject) => {
    const command = process.env.PYTHON_BIN || "python";
    const child = spawn(command, [cliPath, ...args], {
      cwd: root,
      stdio: ["ignore", "pipe", "pipe"]
    });

    let stdout = "";
    let stderr = "";

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });

    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    child.on("error", reject);
    child.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(stderr || `Python service exited with code ${code}`));
        return;
      }

      try {
        resolve(JSON.parse(stdout || "{}") as T);
      } catch (error) {
        reject(new Error(`Invalid Python JSON response: ${stdout}\n${String(error)}`));
      }
    });
  });
}
