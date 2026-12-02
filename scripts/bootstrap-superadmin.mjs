import "dotenv/config";
import { randomUUID } from "node:crypto";
import { hash } from "bcryptjs";
import { Client } from "pg";

const username = (process.env.INITIAL_ADMIN_USERNAME || "wabney_santos").trim().toLowerCase();
const email = (process.env.INITIAL_ADMIN_EMAIL || "wabney.santos@conecta.local").trim().toLowerCase();
const name = (process.env.INITIAL_ADMIN_NAME || "Wabney Santos").trim();
const temporaryPassword = process.env.INITIAL_ADMIN_PASSWORD;
const databaseUrl = process.env.DATABASE_URL;

if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
  console.error("INITIAL_ADMIN_USERNAME deve ter de 3 a 30 caracteres: letras, números, ponto, hífen ou sublinhado.");
  process.exit(1);
}
if (!databaseUrl) {
  console.error("Configure DATABASE_URL no arquivo .env.");
  process.exit(1);
}

const permissions = [
  ["dashboard.view", "Ver painel", "Geral", "Consultar o painel da organização."],
  ["profile.view", "Ver perfil", "Perfil", "Consultar o perfil profissional."],
  ["profile.manage", "Editar perfil", "Perfil", "Alterar dados e publicação do perfil."],
  ["team.view", "Ver equipe", "Equipe", "Consultar colaboradores e convites."],
  ["team.manage", "Gerenciar equipe", "Equipe", "Convidar, editar permissões e remover colaboradores."],
  ["customers.view", "Ver clientes", "Clientes", "Consultar a base de clientes."],
  ["customers.create", "Cadastrar clientes", "Clientes", "Adicionar novos clientes."],
  ["customers.update", "Editar clientes", "Clientes", "Alterar dados de clientes."],
  ["quotes.view", "Ver orçamentos", "Orçamentos", "Consultar orçamentos da organização."],
  ["quotes.create", "Criar orçamentos", "Orçamentos", "Criar e editar orçamentos."],
  ["quotes.approve", "Aprovar orçamentos", "Orçamentos", "Aprovar, recusar ou cancelar orçamentos."],
  ["service-orders.manage", "Gerenciar ordens", "Ordens de serviço", "Criar e atualizar ordens de serviço."],
  ["inventory.view", "Ver estoque", "Estoque", "Consultar produtos e movimentações."],
  ["inventory.manage", "Gerenciar estoque", "Estoque", "Cadastrar produtos e movimentar estoque."],
  ["finance.view", "Ver financeiro", "Financeiro", "Consultar receitas, despesas e saldo."],
  ["finance.manage", "Gerenciar financeiro", "Financeiro", "Lançar e baixar movimentações financeiras."],
  ["cash.view", "Ver caixa", "Caixa", "Consultar aberturas, fechamentos e movimentações do caixa."],
  ["cash.manage", "Gerenciar caixa", "Caixa", "Abrir, movimentar e fechar o caixa."],
  ["schedule.view", "Ver agenda", "Agenda", "Consultar agendamentos."],
  ["schedule.manage", "Gerenciar agenda", "Agenda", "Criar e atualizar agendamentos."],
  ["reports.view", "Ver relatórios", "Relatórios", "Consultar indicadores dos módulos disponíveis para a organização."],
  ["documents.view", "Ver documentos", "Documentos", "Consultar arquivos da organização."],
  ["documents.manage", "Gerenciar documentos", "Documentos", "Enviar e remover documentos da organização."],
  ["marketing.view", "Ver campanhas", "Marketing", "Consultar links e resultados das campanhas."],
  ["marketing.manage", "Gerenciar campanhas", "Marketing", "Criar e ativar links de divulgação."],
  ["reviews.view", "Ver avaliações", "Avaliações", "Consultar avaliações recebidas pela organização."],
  ["reviews.manage", "Gerenciar avaliações", "Avaliações", "Publicar ou ocultar avaliações no perfil público."],
  ["settings.manage", "Alterar configurações", "Configurações", "Alterar configurações da organização."],
];

const client = new Client({ connectionString: databaseUrl });
let created = false;
let promoted = false;
let tenantCreated = false;

try {
  await client.connect();
  await client.query("BEGIN");

  const existing = await client.query(
    'SELECT * FROM "User" WHERE "username" = $1 OR lower("email") = $2 FOR UPDATE',
    [username, email],
  );
  if (existing.rows.length > 1 && existing.rows[0].id !== existing.rows[1].id) {
    throw new Error("O usuário e o e-mail configurados já pertencem a contas diferentes.");
  }

  let user = existing.rows[0];
  if (user) {
    if (user.username && user.username !== username) {
      throw new Error("O e-mail informado já pertence a uma conta com outro nome de usuário.");
    }
    promoted = !user.isPlatformAdmin;
    await client.query(
      'UPDATE "User" SET "username" = COALESCE("username", $1), "isPlatformAdmin" = true, "updatedAt" = CURRENT_TIMESTAMP WHERE "id" = $2',
      [username, user.id],
    );
  } else {
    if (!temporaryPassword) {
      throw new Error("Defina INITIAL_ADMIN_PASSWORD no arquivo .env antes da primeira inicialização.");
    }
    if (temporaryPassword.length < 8 || Buffer.byteLength(temporaryPassword, "utf8") > 72) {
      throw new Error("A senha inicial deve ter de 8 a 72 bytes; ela será trocada no primeiro acesso.");
    }
    const passwordHash = await hash(temporaryPassword, 12);
    const result = await client.query(
      'INSERT INTO "User" ("id", "name", "username", "email", "passwordHash", "isPlatformAdmin", "mustChangePassword", "createdAt", "updatedAt") VALUES ($1, $2, $3, $4, $5, true, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) RETURNING *',
      [randomUUID(), name, username, email, passwordHash],
    );
    user = result.rows[0];
    created = true;
  }

  let membership = await client.query(
    'SELECT t."id" FROM "TenantMember" tm JOIN "Tenant" t ON t."id" = tm."tenantId" WHERE tm."userId" = $1 AND tm."isActive" = true AND t."status" = \'ACTIVE\' ORDER BY CASE WHEN tm."role" = \'OWNER\' THEN 0 ELSE 1 END, tm."joinedAt" LIMIT 1',
    [user.id],
  );
  let tenantId = membership.rows[0]?.id;

  if (!tenantId) {
    tenantCreated = true;
    const tenantResult = await client.query(
      'INSERT INTO "Tenant" ("id", "name", "slug", "currentPlanId", "createdAt", "updatedAt") VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) RETURNING "id"',
      [randomUUID(), `${name} — Administração`, `admin-${randomUUID().slice(0, 12)}`, "plan-gratuito"],
    );
    tenantId = tenantResult.rows[0].id;
  }

  const permissionIds = new Map();
  for (const [code, permissionName, module, description] of permissions) {
    const result = await client.query(
      'INSERT INTO "Permission" ("id", "code", "name", "module", "description") VALUES ($1, $2, $3, $4, $5) ON CONFLICT ("code") DO UPDATE SET "name" = EXCLUDED."name", "module" = EXCLUDED."module", "description" = EXCLUDED."description" RETURNING "id"',
      [randomUUID(), code, permissionName, module, description],
    );
    permissionIds.set(code, result.rows[0].id);
  }

  const roleIds = new Map();
  for (const [code, roleName] of [["owner", "Proprietário"], ["admin", "Administrador"], ["member", "Colaborador"]]) {
    const result = await client.query(
      'INSERT INTO "Role" ("id", "tenantId", "name", "code", "isSystem", "createdAt", "updatedAt") VALUES ($1, $2, $3, $4, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT ("tenantId", "code") DO UPDATE SET "name" = EXCLUDED."name", "isSystem" = true, "updatedAt" = CURRENT_TIMESTAMP RETURNING "id"',
      [randomUUID(), tenantId, roleName, code],
    );
    roleIds.set(code, result.rows[0].id);
  }

  const adminCodes = new Set(permissions.map(([code]) => code).filter((code) => !["team.manage", "settings.manage"].includes(code)));
  const memberCodes = new Set(["dashboard.view", "profile.view"]);
  for (const [roleCode, grants] of [["owner", new Set(permissions.map(([code]) => code))], ["admin", adminCodes], ["member", memberCodes]]) {
    for (const code of grants) {
      await client.query(
        'INSERT INTO "RolePermission" ("roleId", "permissionId") VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [roleIds.get(roleCode), permissionIds.get(code)],
      );
    }
  }

  await client.query(
    'INSERT INTO "TenantMember" ("tenantId", "userId", "role", "roleId", "isActive", "joinedAt") VALUES ($1, $2, \'OWNER\', $3, true, CURRENT_TIMESTAMP) ON CONFLICT ("tenantId", "userId") DO UPDATE SET "role" = \'OWNER\', "roleId" = EXCLUDED."roleId", "isActive" = true',
    [tenantId, user.id, roleIds.get("owner")],
  );

  const tenant = await client.query('SELECT "name", "slug" FROM "Tenant" WHERE "id" = $1', [tenantId]);
  const profile = await client.query('SELECT "id" FROM "ProviderProfile" WHERE "tenantId" = $1', [tenantId]);
  if (!profile.rows[0]) {
    await client.query(
      'INSERT INTO "ProviderProfile" ("id", "tenantId", "slug", "displayName", "bio", "isPublished", "profileViews", "contactClicks", "createdAt", "updatedAt") VALUES ($1, $2, $3, $4, \'\', false, 0, 0, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)',
      [randomUUID(), tenantId, tenant.rows[0].slug, tenant.rows[0].name],
    );
  }

  const modules = await client.query(
    'SELECT pm."moduleId" FROM "PlanModule" pm WHERE pm."planId" = (SELECT "currentPlanId" FROM "Tenant" WHERE "id" = $1) AND pm."included" = true',
    [tenantId],
  );
  for (const { moduleId } of modules.rows) {
    const entitlementId = `bootstrap-${tenantId}-${moduleId}`;
    await client.query(
      'INSERT INTO "ModuleEntitlement" ("id", "tenantId", "moduleId", "planId", "source", "status", "startsAt", "createdAt", "updatedAt") VALUES ($1, $2, $3, (SELECT "currentPlanId" FROM "Tenant" WHERE "id" = $2), \'PLAN\', \'ACTIVE\', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP) ON CONFLICT ("id") DO NOTHING',
      [entitlementId, tenantId, moduleId],
    );
  }

  if (created || promoted || tenantCreated) {
    await client.query(
      'INSERT INTO "AuditLog" ("id", "actorUserId", "tenantId", "action", "entity", "entityId", "metadata", "createdAt") VALUES ($1, $2, $3, $4, $5, $2, $6::jsonb, CURRENT_TIMESTAMP)',
      [randomUUID(), user.id, tenantId, created ? "PLATFORM_ADMIN_BOOTSTRAPPED" : "PLATFORM_ADMIN_PROMOTED", "User", JSON.stringify({ username })],
    );
  }

  await client.query("COMMIT");
  console.log(`Administrador ${username} confirmado. Acesso: http://localhost:3000/entrar`);
  if (created) console.log("A senha inicial foi marcada para troca obrigatória no primeiro acesso.");
} catch (error) {
  await client.query("ROLLBACK").catch(() => {});
  console.error(error instanceof Error ? error.message : "Não foi possível preparar o administrador.");
  process.exitCode = 1;
} finally {
  await client.end();
}
