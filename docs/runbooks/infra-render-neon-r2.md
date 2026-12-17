# Runbook — Render, Neon, Cloudflare R2, segredos e backup

Roteiro de provisionamento da infraestrutura da API (épico #4). É executado pelo responsável humano na **#92**; o código que ele habilita veio da #46 (Dockerfile, `/health`) e da #47 (workflows, scripts). A API roda no **Render**, o PostgreSQL fica no **Neon** e as imagens e os backups no **Cloudflare R2**. Nenhum segredo vai para o repositório: os valores ficam no Render, no GitHub e no cofre de senhas.

Titular das contas: decisão pendente na #97 (recomendado: conta institucional da atlética com o desenvolvedor como membro). Registre o inventário de contas e titulares na seção 7.

## Visão geral

```
push na main ──► CI (ci.yml) ──► deploy-api.yml
                                   ├─ job "CI verde"     aguarda a CI do commit
                                   ├─ job homologacao    deploy hook do Render (RENDER_DEPLOY_HOOK_URL) + /health com o commit
                                   └─ job producao       só com DEPLOY_PRODUCAO_ATIVO=true: aprovação no environment "producao" + mesmo deploy

Render                             Neon                         Cloudflare R2
  ├─ api de homologação              ├─ banco de homologação      ├─ atletica-imagens-hml   (público para leitura, #54)
  └─ api de produção                 └─ banco de produção         ├─ atletica-imagens-prod  (público para leitura, #54)
                                                                  └─ atletica-backups       (privado; prod/ 30 dias, hml/ 14 dias)

backup-db.yml   03:00 diário (prod) / domingo 04:00 (hml): pg_dump → age → R2
restore-test.yml dia 1º 06:00: último backup de prod → Postgres efêmero → consultas de sanidade
```

O `restore-test.yml` compara a última migration do backup com o `MIGRATION_ESPERADA`, tirado do commit da última execução bem-sucedida do `deploy-api.yml` na `main`. Essa execução conta como sucesso mesmo quando o job `producao` é pulado (sem `DEPLOY_PRODUCAO_ATIVO`), então o commit pode ser só o de homologação. Se ele trouxer uma migration que produção ainda não tem, rode o workflow manualmente com o input `migration-esperada`.

Hoje só existe o serviço de homologação (`atletica-lorde-api`, `https://atletica-lorde-api.onrender.com`). Produção é criada repetindo as seções 1 e 2 com outro serviço, outro banco e outros segredos.

## 1. Render e Neon

### 1.1 Serviço da API no Render

O `render.yaml` da raiz descreve o serviço de homologação:

- build pelo `apps/api/Dockerfile`, com a raiz do repositório como contexto;
- comando de início `migrate deploy` seguido de `node dist/main.js`: o plano gratuito não tem _pre-deploy command_, então as migrations rodam antes de a API subir; se uma migration falhar, o contêiner novo não passa no healthcheck e a versão anterior continua no ar;
- healthcheck em `/api/v1/health`;
- **auto-deploy desligado**: o deploy é feito só pelo workflow, depois da CI verde.

Para um serviço criado à mão no painel, confira em _Settings_ os mesmos valores: _Dockerfile Path_ `./apps/api/Dockerfile`, _Docker Build Context Directory_ `.`, _Docker Command_ igual ao `dockerCommand` do `render.yaml`, _Health Check Path_ `/api/v1/health` e _Auto-Deploy_ `Off`.

A URL base do serviço (sem `/api/v1`) vai para a variável `API_URL` do environment do GitHub (seção 2).

**Plano gratuito:** o serviço é suspenso após 15 minutos sem tráfego e leva cerca de um minuto para voltar. Enquanto está suspenso, os lembretes e as notificações agendadas (pg-boss) não disparam. Em homologação, um cron job no cron-job.org chama `GET /api/v1/health` a cada 10 minutos e mantém o serviço acordado; produção deve usar um plano pago.

### 1.2 Variáveis do serviço `api`

Cadastre em _Environment_ de cada serviço. Segredos **diferentes** por ambiente: um token de homologação nunca pode ser aceito em produção (critério 12 do épico).

| Variável                                                                                               | Homologação                                                   | Produção                       | Dona |
| ------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------- | ------------------------------ | ---- |
| `DATABASE_URL`                                                                                         | conexão **direta** do Neon (1.4)                              | idem, banco de produção        | #43  |
| `NODE_ENV`                                                                                             | `production`                                                  | `production`                   | #1   |
| `APP_ENV`                                                                                              | `homologacao`                                                 | `producao`                     | #1   |
| `LOG_LEVEL`                                                                                            | `info` (ou `debug` para investigar)                           | `info`                         | #48  |
| `JWT_ACCESS_SECRET`                                                                                    | 32+ bytes aleatórios                                          | **outro** valor                | #7   |
| `CODIGO_PEPPER`                                                                                        | 32+ bytes aleatórios                                          | **outro** valor                | #61  |
| `EMAIL_PROVIDER`                                                                                       | `resend`                                                      | `resend`                       | #61  |
| `RESEND_API_KEY`, `EMAIL_REMETENTE`                                                                    | chave e remetente de homologação (#94)                        | de produção (#94)              | #61  |
| `SENTRY_DSN`                                                                                           | DSN da API (#93)                                              | idem                           | #48  |
| `SENTRY_TRACES_SAMPLE_RATE`                                                                            | `1.0`                                                         | `0.1`                          | #48  |
| `EXPO_ACCESS_TOKEN`                                                                                    | token do Expo (#96); opcional                                 | token do Expo (#96)            | #87  |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_IMAGENS`, `R2_PUBLIC_BASE_URL` | bucket `atletica-imagens-hml`                                 | bucket `atletica-imagens-prod` | #54  |
| `GIT_COMMIT_SHA`                                                                                       | **não cadastre**: a API lê o `RENDER_GIT_COMMIT` do Render    | idem                           | #47  |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_NOME`, `SEED_ADMIN_SENHA`                                              | **não cadastre**: só na execução do seed (`seed-producao.md`) | idem                           | #45  |

- `PORT` é injetada pelo Render; não cadastre.
- Gere segredos com `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`.
- A lista completa e as regras de validação estão em `apps/api/README.md` (Variáveis de ambiente). A API não sobe com variável faltando.
- O Render repassa as variáveis do serviço como _build args_ do Docker. O Dockerfile só declara `GIT_COMMIT_SHA`, então nenhum segredo entra na imagem.

### 1.3 Deploy hook

Em _Settings → Deploy Hook_ de cada serviço, copie a URL (ela é um segredo: quem a tem dispara deploys) e cadastre como segredo `RENDER_DEPLOY_HOOK_URL` do environment correspondente no GitHub (2.1). O workflow chama `<hook>&ref=<commit>`, o Render publica exatamente esse commit e o job espera o `/health` devolvê-lo.

Se a URL vazar, use _Regenerate Hook_ e atualize o segredo.

### 1.4 Neon: banco, conexão e papel `backup_ro`

1. Um projeto no Neon com um banco por ambiente (projetos ou _branches_ separados), **PostgreSQL 18**: a mesma major da CI e do `PG_MAJOR` dos workflows de backup (o compose local segue na 16). Se um projeto novo estiver em outra major, troque o `default` de `versao-postgres` em `.github/actions/preparar-backup/action.yml`: ele vale para o cliente do backup e para o Postgres efêmero do `restore-test.yml`.
2. Use a _connection string_ **direta** (host sem `-pooler`) com `sslmode=require` na `DATABASE_URL` da API, no seed e no backup. A conexão com pooler (PgBouncer em modo transação) não serve para o `migrate deploy` nem para o `pg_dump`.
3. Crie um papel somente-leitura para o backup, no _SQL Editor_ do Neon:

```sql
CREATE ROLE backup_ro LOGIN PASSWORD '<senha forte gerada>';
GRANT pg_read_all_data TO backup_ro;
```

`pg_read_all_data` (PostgreSQL 14+) cobre tabelas criadas por migrations futuras. Monte a URL do backup com esse papel:

```
postgresql://backup_ro:<senha>@<host-direto-do-neon>/<banco>?sslmode=require
```

Ela é o segredo `DATABASE_URL_PRODUCAO_BACKUP` (e `DATABASE_URL_HOMOLOGACAO_BACKUP` para homologação). Se não for possível criar o papel, use a URL do dono do banco.

### 1.5 Backup do provedor (segunda cópia)

O Neon guarda o histórico do banco e permite restaurar para um instante anterior (_Restore_ / _Branches_) dentro da janela do plano contratado; no plano gratuito essa janela é curta. É a cópia mais rápida de restaurar quando o Neon está disponível; o `pg_dump` no R2 é a cópia independente do provedor exigida pelo documento (8.2).

### 1.6 HTTPS e HSTS

- O TLS termina na borda do Render (certificado automático, inclusive para domínio customizado).
- A API envia `Strict-Transport-Security: max-age=31536000; includeSubDomains` (helmet) e liga `trust proxy` com 1 salto (#46).
- Verifique na #92: `curl -I http://<dominio>/api/v1/health` redireciona para `https://` ou é recusado; SSL Labs (ou `testssl.sh <dominio>`) sem TLS 1.0/1.1.
- Verifique na #92 o IP que a API enxerga atrás do Render: chame uma rota com limite de requisições a partir de duas redes diferentes e confira no log que o `ip` muda. Se todas as chamadas chegarem com o mesmo IP, ajuste `SALTOS_PROXY_CONFIAVEIS` em `apps/api/src/configurar-app.ts`.

### 1.7 Criptografia em repouso (RNF08)

Pendente de verificação humana: confirme na documentação/contrato do Neon que os dados do plano escolhido são criptografados em repouso e registre aqui a evidência (link e data). O R2 criptografa todos os objetos em repouso por padrão, e os dumps ainda são criptografados no cliente com `age`.

| Data | Evidência (link/print) | Responsável |
| ---- | ---------------------- | ----------- |
|      |                        |             |

## 2. GitHub

### 2.1 Environments (_Settings → Environments_)

| Environment   | Proteção                                                                                                             | Segredos             | Variáveis                           |
| ------------- | -------------------------------------------------------------------------------------------------------------------- | -------------------- | ----------------------------------- |
| `homologacao` | _Deployment branches_: só `main`                                                                                     | `RENDER_DEPLOY_HOOK_URL` | `API_URL` (URL base, sem `/api/v1`) |
| `producao`    | _Required reviewers_: quem aprova deploys (#97); _Deployment branches_: só `main`; recomendado _Prevent self-review_ | `RENDER_DEPLOY_HOOK_URL` | `API_URL`                           |

O job `producao` só roda com a variável de repositório `DEPLOY_PRODUCAO_ATIVO=true` (_Settings → Secrets and variables → Actions → Variables_); cadastre-a quando o serviço de produção existir. Sem aprovação, o job `producao` fica esperando e produção não muda. Para produção totalmente automática (decisão da atlética), basta remover o revisor do environment.

Os jobs de deploy usam concorrência por ambiente: um deploy de produção aguardando aprovação não bloqueia novos deploys de homologação. Se houver dois deploys de produção na fila, rejeite o mais antigo e aprove o mais novo.

### 2.2 Segredos do repositório (_Settings → Secrets and variables → Actions_)

| Segredo                           | Valor                                                        | Usado por                           |
| --------------------------------- | ------------------------------------------------------------ | ----------------------------------- |
| `DATABASE_URL_PRODUCAO_BACKUP`    | URL direta do banco de produção no Neon com `backup_ro` (1.4) | `backup-db.yml`                     |
| `DATABASE_URL_HOMOLOGACAO_BACKUP` | idem, homologação                                            | `backup-db.yml` (semanal)           |
| `R2_BACKUP_ACCOUNT_ID`            | Account ID da Cloudflare                                     | `backup-db.yml`, `restore-test.yml` |
| `R2_BACKUP_ACCESS_KEY_ID`         | token do R2 restrito ao bucket `atletica-backups` (3.2)      | idem                                |
| `R2_BACKUP_SECRET_ACCESS_KEY`     | idem                                                         | idem                                |
| `AGE_PUBLIC_KEY`                  | chave pública `age1...` (seção 4)                            | `backup-db.yml`                     |
| `AGE_PRIVATE_KEY_RESTORE_TEST`    | conteúdo do arquivo da chave privada (`AGE-SECRET-KEY-1...`) | `restore-test.yml`                  |

Os deploy hooks do Render ficam nos environments (2.1), não aqui. Restrinja a lista de administradores do repositório: quem é admin consegue ler indiretamente a chave privada do teste de restauração (decisão técnica do épico, seção 15).

### 2.3 Notificação de falha

Falha de workflow agendado gera e-mail do GitHub para quem editou o cron por último e para quem acompanha o repositório. Os mantenedores devem manter _Settings (perfil) → Notifications → Actions_ com e-mail para execuções com falha. Alertas adicionais: #93.

## 3. Cloudflare R2

### 3.1 Buckets

| Bucket                  | Acesso                                                                   | Ciclo de vida                                                                                       |
| ----------------------- | ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| `atletica-imagens-hml`  | leitura pública (`r2.dev` ou domínio), escrita só por URL pré-assinada   | nenhum (limpeza de órfãos: #56)                                                                     |
| `atletica-imagens-prod` | leitura pública por domínio customizado, escrita só por URL pré-assinada | nenhum                                                                                              |
| `atletica-backups`      | **privado**: sem `r2.dev` e sem domínio público                          | regra 1: prefixo `prod/`, apagar após **30 dias**; regra 2: prefixo `hml/`, apagar após **14 dias** |

As regras ficam em _R2 → atletica-backups → Settings → Object lifecycle rules_. Chaves dos objetos: `prod/atletica-prod-AAAA-MM-DDTHHMMZ.dump.age` e `hml/atletica-hml-AAAA-MM-DDTHHMMZ.dump.age`.

### 3.2 Tokens de API do R2 (menor privilégio)

_R2 → Manage R2 API Tokens_, permissão **Object Read & Write**, restrito a buckets específicos:

- **API de homologação**: só `atletica-imagens-hml` → variáveis `R2_*` do `api` em homologação;
- **API de produção**: só `atletica-imagens-prod` → variáveis `R2_*` do `api` em produção;
- **Backup**: só `atletica-backups` → segredos `R2_BACKUP_*` do GitHub.

## 4. Chaves `age`

1. Num computador confiável, fora da infraestrutura: `age-keygen -o atletica-backup.key` (a linha `# public key: age1...` é a chave pública).
2. Guarde o arquivo da chave privada em **dois** cofres independentes (ex.: cofre de senhas da atlética e do desenvolvedor). **Perder a chave privada = perder todos os backups do R2.**
3. Chave pública → segredo `AGE_PUBLIC_KEY`. Conteúdo do arquivo da chave privada → segredo `AGE_PRIVATE_KEY_RESTORE_TEST`.
4. Apague o arquivo local depois de conferir os dois cofres. A chave privada nunca vai para o Render.

Troca da chave: gere um par novo, atualize os dois segredos e os cofres e **mantenha a chave antiga** nos cofres por 30 dias (os backups antigos ainda dependem dela).

## 5. Validação na #92

| Critério do épico                    | Como validar                                                                                                                                     |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1. homologação automática            | merge na `main` com CI verde → job `homologacao` verde; `curl $API_URL/api/v1/health` mostra o `commit` do merge                                 |
| 2. produção com aprovação            | aprovar o environment `producao` → `/health` de produção com o mesmo `commit`; sem aprovação nada muda                                           |
| 3. migration antes da nova versão    | merge com migration nova → log do deploy no Render com `migrate deploy` antes de a API subir                                                     |
| 4. migration quebrada                | em homologação, migration com SQL inválido → deploy falha no início do contêiner e `/health` segue `200` com o commit anterior                            |
| 6. HTTPS                             | seção 1.6                                                                                                                                        |
| 7. backup criptografado              | `workflow_dispatch` do `backup-db.yml` → `.dump.age` novo em `prod/`; `pg_restore` direto do arquivo falha; 3 dias seguidos de execução agendada |
| 8. ciclo de vida                     | regras da 3.1 configuradas; após 31 dias o primeiro backup some                                                                                  |
| 9. restauração automática            | `workflow_dispatch` do `restore-test.yml` → resumo com sanidade ok e duração                                                                     |
| 10. bucket privado                   | URL pública de um objeto de `atletica-backups` responde `403`/`404`                                                                              |
| 12. token de homologação em produção | access token emitido em homologação, usado contra produção → `401`                                                                               |

## 6. Migração para outro host

A imagem de `apps/api/Dockerfile` roda em qualquer host com Docker (ex.: servidor do NCA, 8.5). Precisa das variáveis da tabela 1.2, de rodar `node node_modules/prisma/build/index.js migrate deploy` antes de cada nova versão e de um proxy TLS na frente (ajuste `SALTOS_PROXY_CONFIAVEIS` se houver mais de um). A ação `deploy-render` é específica do Render; os workflows de backup só dependem da URL do banco.

## 7. Inventário de contas e titulares

| Serviço              | Conta (e-mail) | Titular | Membros com acesso | Cofre da credencial |
| -------------------- | -------------- | ------- | ------------------ | ------------------- |
| Render               |                |         |                    |                     |
| Neon                 |                |         |                    |                     |
| Cloudflare (R2)      |                |         |                    |                     |
| GitHub (organização) |                |         |                    |                     |
| Domínio / DNS        |                |         |                    |                     |
| Chave privada `age`  | —              |         |                    |                     |
