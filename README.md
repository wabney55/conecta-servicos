# Conecta Serviços

Marketplace de profissionais autônomos e plataforma modular de gestão empresarial.

## Estado atual

As Fases 1 a 6 têm a fundação, permissões, marketplace, painel do prestador, motor comercial e a primeira versão dos módulos de gestão. A Fase 8 já inclui Documentos, Marketing, Avaliações e fotos de perfil, capa e portfólio. O administrador da plataforma também pode configurar módulos, planos e concessões. A arquitetura e as próximas fases estão em [`docs/arquitetura.md`](docs/arquitetura.md).

## Requisitos

- Docker Desktop com Docker Compose e WSL 2 atualizado.
- Node.js 22.12 ou superior apenas para desenvolvimento sem Docker.

## Iniciar

1. Abra `1_INICIAR_LOCAL.bat`. Na primeira execução, escolha uma senha inicial para o administrador; o arquivo `.env` é criado automaticamente.
2. Aguarde o Docker baixar e preparar os componentes. O navegador abrirá em `http://localhost:3000`.

O instalador prepara o PostgreSQL, aplica as migrações e cria ou confirma o administrador `wabney_santos`. Uma conta já existente não tem a senha redefinida. A senha inicial exige troca no primeiro acesso. Node.js não precisa ser instalado no Windows para esse uso. O aplicativo fica acessível apenas neste computador no modo local; o PostgreSQL fica somente na rede interna do Docker.

## Publicar na Vercel e usar no celular

Veja o passo a passo em [`docs/deploy-vercel.md`](docs/deploy-vercel.md). A publicação precisa de PostgreSQL hospedado e Blob privado para fotos e documentos. Depois do deploy, abra o endereço no celular e use a opção do navegador para adicionar o Conecta à tela inicial.

## Acesso externo temporário com Cloudflare

Depois de iniciar o sistema local, abra `2_INICIAR_CLOUD.bat`. Ele inicia um Quick Tunnel e abre o endereço temporário `https://...trycloudflare.com`; o URL também aparece na janela. Para testar, não precisa comprar domínio nem criar conta Cloudflare. O endereço é aleatório e muda quando o túnel é reiniciado. Para desligar o aplicativo e o túnel, execute `iniciar.bat parar`.

O Quick Tunnel é destinado a testes. Qualquer pessoa que tiver o endereço poderá abrir as páginas públicas do marketplace; o painel privado exige login. O computador, Docker Desktop e internet precisam permanecer ligados. Consulte as [limitações oficiais de Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/). Para produção, domínio próprio, endereço estável, autenticação de borda e hospedagem sempre ligada, configure um Tunnel gerenciado em um servidor cloud/VPS.

Os documentos enviados ficam no volume persistente do Docker; configure backups desse volume antes de guardar arquivos importantes. Também faltam pagamentos e webhooks, backups testados, monitoramento, análise antivírus e revisão de segurança para produção.

## Módulo Documentos

O primeiro complemento implementado em versão inicial permite enviar PDFs e imagens JPG, PNG e WEBP, associando cada arquivo a um cliente, orçamento ou ordem de serviço. O módulo limita cada arquivo a 10 MB e o armazenamento inicial a 100 MB por organização; o acesso fica sujeito a ativação ou teste em **Meus módulos**. Downloads exigem autenticação e pertencimento à organização. No Docker local, os arquivos ficam no volume persistente; na Vercel, ficam em Blob privado. A análise antivírus continua sendo uma etapa futura.

## Módulo Marketing

Crie links individuais para campanhas, compartilhe pelo WhatsApp ou copie para outras redes e acompanhe os acessos que chegaram por cada link. O link encaminha ao perfil público publicado; cada organização pode manter até 20 campanhas ativas e iniciar um teste de 7 dias em **Meus módulos**.

## Módulo Avaliações

Ao concluir uma ordem de serviço, o prestador pode enviar ao cliente um link de avaliação pelo WhatsApp. Cada ordem aceita uma avaliação; ela fica pendente até o prestador aprovar e só então aparece no perfil público, sem mostrar o nome do cliente. O módulo tem ativação e teste de 7 dias em **Meus módulos**.

## Fotos do perfil

Em **Perfil profissional**, o prestador pode enviar foto de perfil, capa e até 10 fotos de trabalhos, com legendas. São aceitos JPG, PNG e WEBP de até 5 MB cada. As imagens aparecem no perfil público depois da publicação do perfil.

## Comandos úteis

- `npm run dev` — servidor de desenvolvimento.
- `npm run build` — compilação de produção.
- `npm run lint` — análise estática.
- `npm run db:generate` — gera o cliente Prisma.
- `npm run db:migrate` — cria/aplica migrações em desenvolvimento.
- `npm run db:deploy` — aplica migrações existentes em produção.
- `npm run superadmin:bootstrap` — prepara o administrador definido em `.env` (uso de desenvolvimento; o instalador executa isso dentro do contêiner).
- `npm run superadmin:promote -- admin@seudominio.com` — promove uma conta já criada ao painel da plataforma.

O acesso de superadministrador é registrado em auditoria e não ignora o isolamento do tenant nas rotas de negócio.

## Próximas etapas

As próximas entregas incluem notificações, relatórios avançados e a integração de pagamentos após a escolha do gateway. A preparação para produção continua separada dessas etapas, conforme documentado na arquitetura.

