export const permissionCatalog = [
  { code: "dashboard.view", name: "Ver painel", module: "Geral", description: "Consultar o painel da organização." },
  { code: "profile.view", name: "Ver perfil", module: "Perfil", description: "Consultar o perfil profissional." },
  { code: "profile.manage", name: "Editar perfil", module: "Perfil", description: "Alterar dados e publicação do perfil." },
  { code: "team.view", name: "Ver equipe", module: "Equipe", description: "Consultar colaboradores e convites." },
  { code: "team.manage", name: "Gerenciar equipe", module: "Equipe", description: "Convidar, editar permissões e remover colaboradores." },
  { code: "customers.view", name: "Ver clientes", module: "Clientes", description: "Consultar a base de clientes." },
  { code: "customers.create", name: "Cadastrar clientes", module: "Clientes", description: "Adicionar novos clientes." },
  { code: "customers.update", name: "Editar clientes", module: "Clientes", description: "Alterar dados de clientes." },
  { code: "quotes.view", name: "Ver orçamentos", module: "Orçamentos", description: "Consultar orçamentos da organização." },
  { code: "quotes.create", name: "Criar orçamentos", module: "Orçamentos", description: "Criar e editar orçamentos." },
  { code: "quotes.approve", name: "Aprovar orçamentos", module: "Orçamentos", description: "Aprovar, recusar ou cancelar orçamentos." },
  { code: "service-orders.manage", name: "Gerenciar ordens", module: "Ordens de serviço", description: "Criar e atualizar ordens de serviço." },
  { code: "inventory.view", name: "Ver estoque", module: "Estoque", description: "Consultar produtos e movimentações." },
  { code: "inventory.manage", name: "Gerenciar estoque", module: "Estoque", description: "Cadastrar produtos e movimentar estoque." },
  { code: "finance.view", name: "Ver financeiro", module: "Financeiro", description: "Consultar receitas, despesas e saldo." },
  { code: "finance.manage", name: "Gerenciar financeiro", module: "Financeiro", description: "Lançar e baixar movimentações financeiras." },
  { code: "cash.view", name: "Ver caixa", module: "Caixa", description: "Consultar aberturas, fechamentos e movimentações do caixa." },
  { code: "cash.manage", name: "Gerenciar caixa", module: "Caixa", description: "Abrir, movimentar e fechar o caixa." },
  { code: "schedule.view", name: "Ver agenda", module: "Agenda", description: "Consultar agendamentos." },
  { code: "schedule.manage", name: "Gerenciar agenda", module: "Agenda", description: "Criar e atualizar agendamentos." },
  { code: "reports.view", name: "Ver relatórios", module: "Relatórios", description: "Consultar indicadores dos módulos disponíveis para a organização." },
  { code: "documents.view", name: "Ver documentos", module: "Documentos", description: "Consultar arquivos da organização." },
  { code: "documents.manage", name: "Gerenciar documentos", module: "Documentos", description: "Enviar e remover documentos da organização." },
  { code: "marketing.view", name: "Ver campanhas", module: "Marketing", description: "Consultar links e resultados das campanhas." },
  { code: "marketing.manage", name: "Gerenciar campanhas", module: "Marketing", description: "Criar e ativar links de divulgação." },
  { code: "reviews.view", name: "Ver avaliações", module: "Avaliações", description: "Consultar avaliações recebidas pela organização." },
  { code: "reviews.manage", name: "Gerenciar avaliações", module: "Avaliações", description: "Publicar ou ocultar avaliações no perfil público." },
  { code: "settings.manage", name: "Alterar configurações", module: "Configurações", description: "Alterar configurações da organização." },
] as const;

export type PermissionCode = (typeof permissionCatalog)[number]["code"];

export const defaultRoleGrants: Record<"owner" | "admin" | "member", readonly PermissionCode[]> = {
  owner: permissionCatalog.map((permission) => permission.code),
  admin: permissionCatalog
    .filter((permission) => !["team.manage", "settings.manage"].includes(permission.code))
    .map((permission) => permission.code),
  member: ["dashboard.view", "profile.view"],
};
