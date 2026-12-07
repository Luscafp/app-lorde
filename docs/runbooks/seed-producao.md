# Runbook — seed de produção

Execução **única**, manual, na implantação (épico #4 §8, #92). Cria a Atlética Lorde, o administrador inicial e as modalidades básicas (`apps/api/README.md`, Seed). O seed é idempotente, mas nunca roda no deploy automático, e as variáveis `SEED_ADMIN_*` **não** ficam cadastradas no Render.

## Pré-requisitos

- Primeiro deploy de produção concluído (as migrations são aplicadas no início do serviço).
- _Connection string_ direta do banco de produção no Neon (`infra-render-neon-r2.md`, 1.4): o seed roda na sua máquina.
- Node 24 e pnpm.
- Repositório na `main` atualizada, com `pnpm install` e `pnpm --filter @atletica/shared build`.
- E-mail e nome do administrador inicial definidos pela diretoria.

## Passos

```bash
export SEED_ADMIN_EMAIL='admin@dominio-da-atletica'
export SEED_ADMIN_NOME='Nome do Administrador'
read -rs SEED_ADMIN_SENHA && export SEED_ADMIN_SENHA   # não fica no histórico do shell

read -rs DATABASE_URL && export DATABASE_URL           # cole a connection string direta do Neon

APP_ENV=producao pnpm --filter api prisma:seed

unset SEED_ADMIN_EMAIL SEED_ADMIN_NOME SEED_ADMIN_SENHA DATABASE_URL
```

- A senha precisa seguir o `senhaSchema` (o seed valida antes de gravar). `SEED_DEMO` **não** deve ser definida; o `APP_ENV=producao` do comando faz o seed recusá-la.
- A saída esperada é `Seed concluído: atlética <id>; administrador criado; 8 modalidade(s) criada(s)`.

## Depois

1. Entre no app de produção com o administrador e troque a senha se ela foi compartilhada.
2. Confira `GET <API_URL>/api/v1/atletica` (nome e cores da Lorde).
3. Registre a execução abaixo. Para homologação, o mesmo roteiro vale com a `DATABASE_URL` de homologação e `APP_ENV=homologacao` (lá `SEED_DEMO=true` é permitido).

| Data | Ambiente | Commit da `main` | Responsável | Observações |
| ---- | -------- | ---------------- | ----------- | ----------- |
|      |          |                  |             |             |
