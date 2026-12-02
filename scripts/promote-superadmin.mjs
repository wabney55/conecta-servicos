import "dotenv/config";
import { Client } from "pg";

const email = process.argv[2]?.trim().toLowerCase();
if (!email || !email.includes("@")) {
  console.error("Uso: npm run superadmin:promote -- admin@seudominio.com");
  process.exit(1);
}

if (!process.env.DATABASE_URL) {
  console.error("Configure DATABASE_URL no ambiente antes de promover a conta.");
  process.exit(1);
}

const client = new Client({ connectionString: process.env.DATABASE_URL });
try {
  await client.connect();
  const result = await client.query(
    'UPDATE "User" SET "isPlatformAdmin" = true WHERE lower("email") = $1',
    [email],
  );
  if (result.rowCount === 0) {
    console.error(`Nenhuma conta encontrada para ${email}. Crie a conta antes de promovê-la.`);
    process.exitCode = 1;
  } else {
    console.log(`A conta ${email} agora pode acessar o painel administrativo.`);
  }
} finally {
  await client.end();
}
