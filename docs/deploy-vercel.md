# Publicar na Vercel e usar no celular

O Conecta Serviços pode ser publicado como site responsivo na Vercel e instalado na tela inicial do celular. A hospedagem precisa de um PostgreSQL e de um armazenamento privado para fotos e documentos; os volumes do Docker local não são compartilhados com a Vercel.

## 1. Preparar os serviços

1. Entre na Vercel e importe o repositório `wabney55/conecta-servicos`.
2. Crie um banco PostgreSQL hospedado. Use a URL de conexão indicada para aplicações serverless e configure-a como `DATABASE_URL` no ambiente **Production**.
3. Em **Storage**, crie um Blob store com acesso **Private** e conecte-o ao projeto. A integração deve disponibilizar `BLOB_READ_WRITE_TOKEN`.
4. Em **Settings → Environment Variables**, configure em **Production**:
   - `DATABASE_URL`: conexão do PostgreSQL hospedado.
   - `INITIAL_ADMIN_USERNAME`: `wabney_santos`.
   - `INITIAL_ADMIN_EMAIL`: e-mail que você controla.
   - `INITIAL_ADMIN_NAME`: nome do administrador.
   - `INITIAL_ADMIN_PASSWORD`: senha forte temporária, com 8 a 72 bytes. O primeiro acesso exigirá a troca.
   - `APP_BASE_URL`: endereço público de produção do projeto, por exemplo `https://seu-projeto.vercel.app`.
   - `BLOB_READ_WRITE_TOKEN`: fornecido pela conexão do armazenamento Blob privado.
5. Faça o primeiro deploy pela branch `main`. O comando de produção aplica as migrações e prepara o administrador. Os deploys seguintes mantêm a conta existente sem trocar sua senha.

As variáveis de produção devem usar os endereços do banco e do Blob de produção. Para testar previews, configure recursos de teste separados; não compartilhe o banco de produção com previews.

## 2. Abrir no celular

Após o deploy, abra o endereço de produção no navegador do celular. No iPhone, use **Compartilhar → Adicionar à Tela de Início**. No Android, abra o menu do navegador e toque em **Instalar app** ou **Adicionar à tela inicial**. O atalho abre o painel em uma janela própria.

## 3. Dados locais

O PostgreSQL e a pasta de uploads do Docker permanecem no computador. O primeiro deploy hospedado começa com um banco novo; migração de dados e arquivos existentes precisa ser feita separadamente antes de usar a versão pública.

## Como os arquivos funcionam

As imagens de perfil e documentos usam upload direto ao Blob privado. Isso evita passar arquivos maiores pelo limite de corpo de requisição das funções da Vercel. Os documentos continuam sendo entregues pela aplicação somente após autenticação e validação da organização.
