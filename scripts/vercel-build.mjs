import { spawnSync } from "node:child_process";

function run(script) {
  const npmCli = process.env.npm_execpath;
  if (!npmCli) {
    console.error("Execute este script com npm run vercel-build.");
    process.exit(1);
  }

  const result = spawnSync(process.execPath, [npmCli, "run", script], {
    stdio: "inherit",
    env: process.env,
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

