# Arquitetura técnica — Conecta Serviços

## 1. Visão da arquitetura

Monólito modular em Next.js App Router. A interface, rotas HTTP e renderização ficam em `src/app`; regras de domínio ficam em `src/modules`; persistência fica atrás de serviços e repositórios; autorização e contexto do tenant são resolvidos no servidor.

```mermaid
flowchart LR
  browser[Cliente ou profissional] --> app[Next.js App Router]
  app --> auth[Autenticação e sessão]
  app --> services[Serviços de domínio]
  services --> access[Permissões e direitos comerciais]
  services --> repos[Repositórios com tenant obrigatório]
  repos --> prisma[Prisma ORM]
  prisma --> pg[(PostgreSQL)]
```

## 2. Estrutura de pastas

```text
src/
  app/
    (public)/                 páginas públicas
    (auth)/                   entrar e criar conta
    api/auth/                  autenticação
    api/team/                  convites de equipe
    api/marketplace/           métricas públicas
    painel/                    perfil, equipe e painel
    profissionais/             busca pública
    profissional/[slug]/       perfil público
    admin/                     entrada auditada de superadmin
  components/
    ui/                        componentes reutilizáveis
    layout/                    cabeçalhos, navegação e shells
  modules/
    authentication/            schemas e regras de identidade
    permissions/               catálogo e grants por papel
    tenants/                   organizações, membros e convites
    marketplace/               busca, categorias e perfis públicos
    monetization/              módulos, planos, trials e direitos
    customers/                 clientes e demais módulos de gestão
  lib/
    auth/                      sessões e contexto autenticado
    permissions/               motor central de autorização
    tenant/                    resolução e validação de tenant
    prisma/                    cliente e acesso à persistência
    validations/                schemas compartilhados
  services/                    orquestração entre módulos
  types/                       tipos compartilhados
prisma/
  schema.prisma                entidades e relacionamentos
  migrations/                  histórico do banco
docs/
  arquitetura.md               decisões, dados e fases
```

Cada módulo de domínio poderá ter `components`, `schemas`, `services`, `repositories`, `types` e `actions`. Regras compartilhadas ficam no módulo dono da regra para evitar cópias por página.

## 3. Diagrama inicial de dados

Identidade, organização, associação, sessão, RBAC, perfil, categorias e cidades já estão no esquema. As entidades comerciais e os módulos empresariais entram nas fases correspondentes, sempre ligados ao `tenantId`.

```mermaid
erDiagram
  USER ||--o{ SESSION : possui
  USER ||--o{ TENANT_MEMBER : participa
  TENANT ||--o{ TENANT_MEMBER : organiza
  TENANT ||--o{ SESSION : contexto_ativo
  TENANT ||--o{ ROLE : define
  ROLE ||--o{ ROLE_PERMISSION : concede
  PERMISSION ||--o{ ROLE_PERMISSION : recebe
  TENANT_MEMBER ||--o{ USER_PERMISSION : sobrepoe
  TENANT ||--o{ PROVIDER_PROFILE : publica
  PROVIDER_PROFILE ||--o{ PROVIDER_CATEGORY : lista
  SERVICE_CATEGORY ||--o{ PROVIDER_CATEGORY : classifica
  PROVIDER_PROFILE ||--o{ PROVIDER_CITY : atende
  CITY ||--o{ PROVIDER_CITY : localiza
  STATE ||--o{ CITY : contem
  TENANT ||--o{ TENANT_INVITATION : convida
  TENANT ||--o{ BUSINESS_RECORD : isolado
  USER ||--o{ AUDIT_LOG : executa

  USER {
    string id PK
    string name
    string email UK
    string passwordHash
    datetime createdAt
  }
  TENANT {
    string id PK
    string name
    string slug UK
    string status
  }
  TENANT_MEMBER {
    string tenantId PK,FK
    string userId PK,FK
    string role
    string roleId FK
    boolean isActive
  }
  ROLE {
    string id PK
    string tenantId FK
    string code
    string name
  }
  PERMISSION {
    string id PK
    string code UK
    string module
  }
  USER_PERMISSION {
    string tenantId PK,FK
    string userId PK,FK
    string permissionId PK,FK
    boolean allowed
  }
  PROVIDER_PROFILE {
    string id PK
    string tenantId UK,FK
    string slug UK
    boolean isPublished
  }
  SERVICE_CATEGORY {
    string id PK
    string slug UK
    string parentId FK
  }
  STATE {
    string id PK
    string code UK
  }
  CITY {
    string id PK
    string stateId FK
    string slug
  }
  TENANT_INVITATION {
    string id PK
    string tenantId FK
    string tokenHash UK
    datetime expiresAt
  }
  SESSION {
    string id PK
    string tokenHash UK
    string userId FK
    string tenantId FK
    datetime expiresAt
  }
  BUSINESS_RECORD {
    string id PK
    string tenantId FK
  }
  AUDIT_LOG {
    string id PK
    string actorUserId FK
    string tenantId
  }
```

## 4. Estratégia multi-tenant

- `Tenant` representa uma empresa/cadastro profissional; `TenantMember` liga pessoas à organização.
- O cadastro inicial cria usuário, tenant e vínculo de proprietário em uma transação.
- A sessão guarda usuário e tenant ativo. O identificador bruto da sessão fica apenas em cookie `HttpOnly`; o banco guarda seu hash.
- Cada requisição autenticada valida sessão, validade, tenant ativo e vínculo ativo do usuário.
- Serviços de negócio recebem o tenant validado pelo servidor. O navegador nunca escolhe livremente o escopo de dados.
- Repositórios exigem `tenantId` e incluem esse filtro em leitura, edição e exclusão. Relacionamentos entre registros do mesmo tenant também serão validados no servidor.
- Os vínculos de perfil, categorias e cidades usam chaves compostas para garantir que o perfil pertença à organização da associação.
- Índices compostos incluirão `tenantId` nas consultas mais comuns. Operações financeiras e de estoque usarão transações.

## 5. Modelo de autorização

Uma operação será liberada quando os quatro controles passarem:

1. O módulo está ativo para comercialização.
2. O tenant possui direito válido (plano, compra individual, teste, concessão administrativa ou promoção).
3. O membro pode executar a ação solicitada. Proprietário, administrador e colaborador têm grants iniciais distintos; sobreposições individuais podem permitir ou bloquear uma permissão.
4. O uso respeita os limites configurados. O perfil público usa os limites gratuitos de 5 categorias, 5 cidades e 10 fotos; planos podem definir outros limites.

O serviço central de autorização recebe o contexto autenticado e a permissão. Cada ação de equipe e perfil valida o tenant da sessão antes da alteração. Direitos comerciais são separados das permissões do colaborador; o acesso a módulos considera plano, gratuidade, trial, concessão manual e expiração.

## 6. Comercialização de módulos

Um `PlatformModule` descreve uma funcionalidade implementada e suas regras comerciais. Planos e itens individuais geram direitos (`ModuleEntitlement`) com origem, início, expiração e estado. Trial é um direito temporal com política de repetição. A resolução do acesso considera todos os direitos ativos do tenant, evitando cobrar novamente um módulo incluído em plano. A criação de um módulo no painel administrativo não gera código de funcionalidade.

## 7. Fases de execução

1. **Fundação — concluída:** projeto, PostgreSQL, Prisma, Docker, autenticação, sessão, multi-tenancy.
2. **Usuários e permissões — recorte inicial concluído:** papéis padrão, grants granulares, convites, remoção de membro e entrada auditada de superadmin.
3. **Marketplace — primeira entrega concluída:** categorias iniciais, estados, cadastro de cidades, busca, perfis públicos e contato por WhatsApp.
4. **Painel do prestador — primeira entrega concluída:** painel gratuito, edição do perfil, publicação, limites iniciais e métricas de visitas/contatos.
5. **Motor comercial — primeira versão concluída:** catálogo de módulos, planos, limites, trials e direitos; telas administrativas para módulos e planos.
6. **Gestão empresarial — primeira versão concluída:** clientes, orçamentos, ordens, estoque, financeiro, caixa, agenda, equipe e relatórios.
7. **Pagamentos:** cobranças, integração de gateway, webhooks autenticados e histórico.
8. **Complementos — em andamento:** Documentos, Marketing (links de divulgação com contagem de acessos), Avaliações (convite após ordem concluída, revisão e publicação) e fotos de perfil, capa e portfólio implementados; notificações e relatórios avançados pendentes.
9. **Produção — pendente:** hardening, testes de segurança, backup com restauração verificada, Cloudflare Tunnel em hospedagem sempre ligada, monitoramento e implantação.

## 8. Recorte entregue nas Fases 1 a 6

- Registro e login validados por Zod e React Hook Form; senha protegida com bcrypt e sessão opaca persistida como hash.
- Cadastro cria tenant, perfil, papéis padrão e associação do proprietário sem exigir plano.
- Convites de equipe expiram em 7 dias, guardam apenas o hash do token e permitem concessões individuais de permissões.
- Superadmin é promovido por comando administrativo e cada entrada no painel da plataforma gera auditoria.
- Busca pública real por nome/serviço, categoria e cidade; perfis publicados têm contato por WhatsApp.
- Perfil pode ser publicado após preencher categoria, cidade e WhatsApp; o limite gratuito atual é 5 categorias e 5 cidades.
- Dashboard mostra contagens reais de visualizações e cliques de contato, sem registros de demonstração.
- Módulos e planos têm direitos por tenant, trials com expiração e limites resolvidos no servidor; o painel administrativo edita catálogo, preços, disponibilidade e planos.
- Clientes, propostas com itens, ordens de serviço, estoque com histórico de entradas/saídas, financeiro, caixa, agenda diária/semanal/mensal e relatórios usam registros reais separados por tenant.
- Campanhas de marketing têm links públicos aleatórios por organização, contagem de acessos, pausa/reativação, compartilhamento e limite inicial de 20 links ativos; o módulo oferece teste de 7 dias.
- Avaliações são vinculadas a uma ordem concluída por token de uso único; o profissional pode aprovar ou ocultar cada envio, e somente as aprovadas aparecem no perfil público sem expor o nome do cliente.
- O perfil aceita foto de perfil, capa e até 10 imagens de portfólio JPG, PNG ou WEBP, limitadas a 5 MB cada, no volume persistente de uploads.
- Orçamentos aprovados podem ser impressos ou salvos como PDF e convertidos em ordens de serviço; estoque impede saída maior que o saldo em operações concorrentes.
- Inicialização local cria o superadministrador configurado em `.env`; a senha inicial exige troca antes de liberar as demais áreas.
- PostgreSQL no Compose sem porta publicada no host; o aplicativo fica vinculado somente a `127.0.0.1`. Arquivos do módulo Documentos ficam no volume `conecta_uploads`, com acesso protegido por organização e autorização. `iniciar.bat cloud` usa um Quick Tunnel temporário da Cloudflare sem exigir domínio ou token; o URL muda ao reiniciar o túnel e serve para testes, não produção.

Assinaturas e pagamentos entram na Fase 7 e ainda precisam de um gateway escolhido e credenciais de integração. Notificações e relatórios avançados permanecem pendentes na Fase 8. Rotinas de produção também permanecem pendentes. O catálogo de categorias e estados é dado de referência; não há profissionais fictícios.
