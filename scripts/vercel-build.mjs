import { spawnSync } from "node:child_process";

const npm = process.platform === "win32" ? "npm.cmd" : "npm";

function run(script) {
  const result = spawnSync(npm, ["run", script], {
    stdio: "inherit",
    env: process.env,
    shell: process.platform === "win32",
  });

  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

if (process.env.VERCEL_ENV === "production") {
  if (!process.env.DATABASE_URL) {
    console.error("Configure DATABASE_URL nas variáveis de ambiente da Vercel antes da publicação.");
    process.exit(1);
  }
  if (!process.env.INITIAL_ADMIN_PASSWORD) {
    console.error("Configure INITIAL_ADMIN_PASSWORD nas variáveis de ambiente da Vercel antes da primeira publicação.");
    process.exit(1);
  }

  run("db:deploy");
  run("superadmin:bootstrap");
}

run("build");
