# Convenções do projeto (00-convencoes)

> Documento de referência para **todas** as issues. As issues citam suas seções como "convenções §N". Quando uma issue e este documento divergirem, **vale este documento** — em especial a §11 (decisões de reconciliação). Quando este documento e o schema da #3 divergirem sobre o banco, vale a §11; fora dela, a #3 é a fonte de verdade do modelo de dados.
>
> Versão: 2026-10-03.

---

## §1. Como usar as issues

1. **A issue no GitHub é a especificação.** Os arquivos `docs/issues/NN-*.md` citados no rodapé das specs antigas não existem; ignore essa referência. Só este arquivo vive em `docs/issues/`.
2. **Épicos e sub-issues.** Issues grandes foram convertidas em **épicos** (label `epico`). O épico guarda a especificação completa; o trabalho é feito nas **sub-issues**, cada uma com escopo de um PR. Nunca implemente um épico diretamente. Ao implementar uma sub-issue, leia o épico inteiro, mas entregue só o escopo da sub-issue.
3. **Marcadores das specs:**
   - `[Definido — X]`: vem do Documento de Requisitos; não mude sem decisão do PO.
   - `[Decisão técnica]`: decisão já tomada; implemente.
   - `[Sugestão]`: **adote**, salvo decisão contrária registrada na issue de decisões (label `decisao`) ou neste documento.
   - `[Esclarecer]`: se houver recomendação, **implemente a recomendação** e deixe-a fácil de trocar. Os poucos `[Esclarecer]` que bloqueiam código estão listados na issue de decisões pendentes (§12).
4. **Tarefas humanas** (contas em serviços externos, segredos, DNS, proteção de branch, testes em aparelho físico, aceite) **não** fazem parte do DoD das issues de código. Estão nas issues com label `humano` (§12). Uma issue de código fica pronta quando o código, os testes e a documentação estão prontos e a CI está verde. A validação no ambiente real é feita na issue humana correspondente.
5. **Dependências.** Cada issue tem `Depende de` / `Bloqueia`. Se uma dependência ainda não foi entregue, **não** implemente o pedaço dela "provisoriamente": pare e sinalize, a menos que a issue diga explicitamente como fazer um stub.
6. **Recursos compartilhados têm um dono único** (§11.6). Nunca "quem chegar primeiro cria".

## §2. Git, PR e qualidade

- Branch a partir de `main`: `feature/<numero-da-issue>-<slug>` (ex.: `feature/42-api-login`). Correções: `fix/<numero>-<slug>`.
- Commits: Conventional Commits em português (`feat(auth): cadastro e login`). [Sugestão]
- PR: um por sub-issue/issue, com `Closes #N` e checklist: testes 401/403/404 (§9), migration (se houver), auditoria (§7), eventos de domínio (§8), Swagger atualizado.
- A `main` é protegida (issue humana de GitHub): sem push direto, CI obrigatória.
- TypeScript `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`; ESLint 9 flat config (`recommended-type-checked`, `no-floating-promises` = erro, `no-console` = erro na API); Prettier `singleQuote`, `semi: false`, `printWidth: 100`.
- Idioma: **português** em arquivos, classes, funções, rotas, campos, enums, códigos de erro e mensagens. Exceções: contrato de presign (`uploadUrl`, `key`, `publicUrl`, `expiresAt`) e de tokens (`accessToken`, `refreshToken`).
- Formatos de nome: códigos de erro `MAIUSCULAS_COM_UNDERSCORE`; eventos de domínio `entidade.verboParticipio` (`usuario.sessaoEncerrada`); jobs `dominio.acao-kebab` (`notificacao.confirmacao-pendente`); migrations em snake_case (`add_presenca_registrada_por`).

## §3. Estrutura de pastas

### Monorepo
pnpm workspaces, Node 24 LTS, `packageManager` fixado (Corepack), sem Turborepo.

```
apps/api          NestJS (pacote "api")
apps/mobile       Expo + expo-router (pacote "mobile")
packages/shared   @atletica/shared (tsup: CJS + ESM + .d.ts; condição "react-native" → fonte TS)
```

### `apps/api/src`
```
main.ts                   prefixo global api/v1; importa instrument.ts na 1ª linha (#5)
instrument.ts             Sentry (#5)
app.module.ts
config/                   env.schema.ts (Zod, único), config.module.ts
common/erros/             ErroNegocio
common/filtros/           excecao-global.filter.ts
common/pipes/             ZodValidationPipe global
infra/prisma/             prisma.module.ts, prisma.service.ts (db / semEscopo), extensao-atletica.ts, modelos-com-escopo.ts (#3)
infra/contexto/           contexto-atletica.service.ts (nestjs-cls) (#3)
infra/senha/              senha.service.ts, senha.config.ts (Argon2id) (#3 — seed)
infra/logs/               logger.config.ts, request-id.middleware.ts (#5)
infra/sentry/             sentry.ts (#5)
infra/eventos/            EventEmitterModule, mapa tipado de eventos, helper aposCommit (#8)
infra/agendador/          ScheduleModule (@nestjs/schedule) (#10)
infra/fila/               pg-boss (#36)
infra/email/              EmailService + providers Resend/Fake/Log (#11)
generated/prisma/         client Prisma
modules/<modulo>/         um módulo Nest por domínio
```

Módulos (`modules/*`) e donos:

| Módulo | Conteúdo | Dono |
|---|---|---|
| `health` | `GET /health` | #4 |
| `atleticas` | `GET /atletica`, `AtleticaPadraoService`, atléticas adversárias | #6, #16 |
| `auth` | token, guards, decorators (#7); cadastro/login/refresh/logout, `SessaoService`, `RateLimitService` (#10); senha (#11); `auth/verificacao-email/` (#31) | #7, #10, #11, #31 |
| `auditoria` | `AuditoriaService` (#8); `AuditoriaController` (#39) | #8, #39 |
| `uploads` | presign, `UploadsService`, limpeza de órfãos | #9 |
| `usuarios` | `/me` (#13), conta (#12), gestão de usuários e `regras-papel.ts` (#27), cargos (#28) | #12, #13, #27, #28 |
| `modalidades` | | #15 |
| `times` | times, elenco, capitão, `ElencoService` | #16 (+ #34) |
| `solicitacoes` | | #18 |
| `eventos` | escrita (#19), séries (#20), status/resultado (#21), leitura (#22) | #19–#22 |
| `participacoes` | confirmação (#24), presença e estatísticas (#35) | #24, #35 |
| `noticias` | leitura (#25), painel (#26), tags (#32) | #25, #26, #32 |
| `banners` | | #33 |
| `notificacoes` | dispositivos, envio, ouvintes (#36), preferências (#37), avisos (#38) | #36–#38 |
| `diagnostico` | `GET /diagnostico/erro` (erro forçado para testar o Sentry, #93); não é registrado com `APP_ENV=producao` | #48 |

Testes: `apps/api/test/setup/` (global-setup, limpar-banco, criar-app), `apps/api/test/fabricas/*.ts`. Unitários `src/**/*.spec.ts`; integração `test/**/*.e2e-spec.ts`.

Uso de `prisma.semEscopo` permitido só em `src/modules/auth/**`, `src/modules/usuarios/conta*.ts`, `src/modules/health/**`, `src/infra/**`, `prisma/seed*.ts` (regra de lint da #3).

### `apps/mobile`
Rotas (expo-router) — **grupos oficiais: `(publico)` e `(app)/(abas)`** (§11.1):

```
app/_layout.tsx                         providers, splash, Stack.Protected (#6)
app/(publico)/_layout.tsx               só sem sessão
app/(publico)/login.tsx, cadastro.tsx   (#10)
app/(publico)/recuperar-senha/...       (#11)
app/termos.tsx, app/privacidade.tsx     públicas, fora de grupo (#10)
app/(app)/_layout.tsx                   só com sessão (Stack com abas + telas de detalhe)
app/(app)/(abas)/_layout.tsx            Tabs: Início, Agenda, Times, Perfil, Painel
app/(app)/(abas)/index.tsx              Início (#25)
app/(app)/(abas)/agenda/...             (#22, #23)
app/(app)/(abas)/times/...              (#17)
app/(app)/(abas)/perfil/...             (#13, #14, #12, #37)
app/(app)/(abas)/painel/...             Painel (nível ≥ DIRETOR) e todas as telas de gestão
app/(app)/eventos/[id].tsx              detalhe do evento (#22) — alvo de deep link
app/(app)/noticias/index.tsx, [id].tsx  (#25)
app/(app)/verificar-email.tsx           modal (#31)
app/(app)/ativar-notificacoes.tsx       (#36)
app/+native-intent.tsx                  guarda o deep link protegido aberto sem sessão (#51)
app/+not-found.tsx
```

Regra de tradução para specs antigas: `app/(auth)/X` → `app/(publico)/X`; `app/(tabs)/X` → `app/(app)/(abas)/X`; telas autenticadas fora de grupo (`app/eventos/...`, `app/noticias/...`, `app/verificar-email.tsx`, `app/ativar-notificacoes.tsx`) → `app/(app)/...`. Uma aba pode ser arquivo (`agenda.tsx`) ou pasta com `_layout.tsx`/`index.tsx`.

`apps/mobile/src`:
```
infra/api/            cliente.ts (fetch + ApiErro + single-flight), renovar-sessao.ts (#6)
infra/sessao/         store.ts (zustand + SecureStore) (#6); logoutPendente (#10)
infra/query/          query-client.ts, chaves.ts, use-acao-online.ts (#6); persistencia.ts (#29)
infra/rede/           online.ts (NetInfo → onlineManager) (#6)
infra/sentry.ts       (#5)
config/features.ts    feature flags (§10.7)
components/estado/    Esqueleto, EstadoVazio, EstadoErro, FaixaOffline, TelaDados (#6)
components/ui/        Botao, Texto, Cartao, Campo, toast.ts (#6)
components/imagem/    SeletorImagem, Imagem (#9)
components/markdown/  ConteudoMarkdown (#25)
features/<modulo>/    hooks, componentes e schemas de tela por domínio
```
Alias `@/` → `src/`. **Não existe `src/lib/`** (specs antigas que citam `src/lib/query/*` usam `src/infra/query/*`).

### `packages/shared/src`
```
enums/        enums com paridade ao Prisma (objeto as const + tipo união; teste de paridade)
utils/        datas.ts (FUSO_PADRAO, formatarDataHora, localParaUtc, chaveDiaLocal...), paginacao.ts
<dominio>/    um diretório por domínio: auth/ (papeis.ts), atletica/, uploads/, usuarios/, modalidades/,
              times/, solicitacoes/, eventos/, participacoes/, noticias/, banners/, auditoria/,
              notificacoes/, legal/
index.ts
```
Cada domínio expõe `schemas.ts` (Zod de entrada), `dtos.ts` (tipos de resposta) e utilitários próprios. Specs que citam `src/schemas/x.ts` ou `src/x.ts` na raiz usam `src/<dominio>/`. O mobile e o shared **não** importam o cliente Prisma.

## §4. API

### 4.1 Formato de erro
```json
{ "statusCode": 400, "code": "VALIDATION_ERROR", "message": "Dados inválidos.", "details": [{ "field": "titulo", "message": "..." }] }
```
`details` é `[]` quando vazio; `field` em notação de ponto (`tags.0`). Exceções de negócio com `ErroNegocio(statusCode, code, message, details?)`. Filtro global (#1):

| Origem | HTTP | code |
|---|---|---|
| Zod | 400 | `VALIDATION_ERROR` |
| `ErroNegocio` | informado | informado |
| `UnauthorizedException` sem code | 401 | `UNAUTHENTICATED` |
| `ForbiddenException` sem code | 403 | `FORBIDDEN` |
| `NotFoundException` / rota inexistente | 404 | `NOT_FOUND` |
| corpo > 100 kB | 413 | `PAYLOAD_TOO_LARGE` |
| Prisma P2002 / P2025 / P2003 / CHECK 23514 | 409 / 404 / 409 / 422 | `REGISTRO_DUPLICADO` / `NOT_FOUND` / `REGISTRO_EM_USO` / `ESTADO_INVALIDO` |
| demais | 500 | `INTERNAL_ERROR` "Ocorreu um erro inesperado. Tente novamente." |

Regras:
- **401 é exclusivo da autenticação.** Senha errada dentro de rota autenticada é `400 SENHA_INCORRETA`.
- 429 sempre com `Retry-After` e code `RATE_LIMITED`.
- 500 nunca expõe stack, SQL ou mensagem interna. Sentry só recebe 5xx.
- Services capturam P2002/CHECK e relançam com code específico; o mapeamento genérico é rede de segurança.

### 4.2 Códigos de erro
Lista consolidada (novos códigos são adicionados pela issue que os cria, seguindo o padrão):

`VALIDATION_ERROR` 400 · `SENHA_INCORRETA` 400 · `SENHA_IGUAL_ATUAL` 400 · `CODIGO_INVALIDO` 400 · `CODIGO_EXPIRADO` 400 · `ORDEM_INCOMPLETA` 400 ·
`UNAUTHENTICATED` 401 · `TOKEN_EXPIRED` 401 · `CONTA_DESATIVADA` **401** · `CREDENCIAIS_INVALIDAS` 401 · `REFRESH_INVALIDO` 401 · `REFRESH_JA_ROTACIONADO` 401 · `SESSAO_REVOGADA` 401 ·
`FORBIDDEN` 403 · `NAO_MEMBRO_DO_ELENCO` 403 · `NIVEL_INSUFICIENTE` 403 · `ALVO_PROPRIO` 403 ·
`NOT_FOUND` 404 · `MEMBRO_NAO_ENCONTRADO` 404 ·
`REGISTRO_DUPLICADO` · `REGISTRO_EM_USO` · `EMAIL_JA_CADASTRADO` · `TERMOS_DESATUALIZADOS` · `EMAIL_JA_VERIFICADO` · `ULTIMO_ADMINISTRADOR` · `MODALIDADE_DUPLICADA` · `MODALIDADE_COM_DEPENDENCIAS` · `TIME_DUPLICADO` · `ATLETICA_DUPLICADA` · `TIME_COM_EVENTOS` · `TIME_COM_DEPENDENCIAS` · `JA_E_MEMBRO` · `SOLICITACAO_PENDENTE` · `SOLICITACAO_CANCELADA` · `SOLICITACAO_JA_AVALIADA` · `EVENTO_COM_PARTICIPACOES` · `EVENTO_COM_DEPENDENCIAS` · `CONFLITO_STATUS` · `USUARIO_EXCLUIDO` · `SUBSTITUICAO_NECESSARIA` · `USUARIO_DESATIVADO` · `CONFLITO_CONCORRENTE` · `LIMITE_BANNERS_ATIVOS` · `NAO_E_MEMBRO` — todos **409** ·
`PAYLOAD_TOO_LARGE` 413 ·
`ESTADO_INVALIDO` · `UPLOAD_INVALIDO` · `UPLOAD_NAO_ENCONTRADO` · `MODALIDADE_INATIVA` · `TIME_ADVERSARIO` · `CAPITAO_FORA_DO_ELENCO` · `TIME_INATIVO` · `TIME_INVALIDO` · `ADVERSARIO_INVALIDO` · `MODALIDADES_DIFERENTES` · `EVENTO_CANCELADO` · `EVENTO_FINALIZADO` · `EVENTO_JA_CANCELADO` · `SERIE_SEM_OCORRENCIAS` · `EVENTO_SEM_SERIE` · `TRANSICAO_INVALIDA` · `EVENTO_NAO_FINALIZADO` · `EVENTO_NAO_E_JOGO` · `EVENTO_NAO_AGENDADO` · `EVENTO_JA_INICIADO` · `CAPA_OBRIGATORIA` · `CONTEUDO_OBRIGATORIO` · `EVENTO_STATUS_INVALIDO` · `ATLETA_FORA_DO_ELENCO` · `TIME_INVALIDO_AVISO` — todos **422** ·
`RATE_LIMITED` 429 · `INTERNAL_ERROR` 500 · `ARMAZENAMENTO_INDISPONIVEL` 503.

Só no app: `SEM_CONEXAO`, `TEMPO_ESGOTADO` (timeout 15 s).

### 4.3 Validação
Zod via `nestjs-zod` (`ZodValidationPipe` global, `createZodDto(schemaDoShared)`); o mesmo schema do shared alimenta o formulário (React Hook Form + `zodResolver`, modo `onBlur`). Toda entrada `.strict()`. PATCH: `partial().strict()` com ao menos um campo. Id não-UUID → 400; inexistente → 404. Env da API validada por Zod em `config/env.schema.ts` (a API não sobe com env inválida); cada issue que cria variável a acrescenta ao schema.

### 4.4 Paginação
Query `page` ≥ 1 (padrão 1), `limit` 1–50 (padrão 20) — `paginacaoQuerySchema` em `shared/utils/paginacao.ts`. Resposta `RespostaPaginada<T> = { items, page, limit, total }`. Offset; o app deduplica por `id` ao concatenar páginas. Exceções sem paginação (resposta `{ items }`): `GET /modalidades`, `GET /times/:id/elenco` (`{ items, total }`), `GET /banners`, `GET /eventos/:id/presencas`.

### 4.5 Datas e fuso
- API trafega ISO-8601 UTC com milissegundos e `Z`. Banco `timestamptz(3)`.
- Datas locais: `@db.Date` (`"2026-10-05"`), horário `"HH:mm"`, `diasSemana` 0 (domingo)–6.
- `FUSO_PADRAO = 'America/Fortaleza'` em `shared/utils/datas.ts`; nunca offset fixo `-03:00`.
- Limites de dia (hoje, `de`/`ate`) são calculados **no servidor**; o app só formata. Exibição `dd/mm/aaaa HH:mm`.

### 4.6 Outras regras
- Prefixo `/api/v1`; `helmet`; CORS desligado; corpo ≤ 100 kB; Swagger em `/api/docs` fora de produção; `trust proxy` ligado.
- Headers `X-Request-Id` (UUID v4, devolvido) e `X-App-Version`. `Cache-Control: no-store` nas rotas autenticadas.
- Imagens guardadas por **chave** (`fotoKey`, `imagemCapaKey`, `imagemKey`); a API expõe `fotoUrl`, `imagemCapaUrl`, `imagemUrl` (`R2_PUBLIC_BASE_URL/key`).
- Ações como sub-rotas `POST .../cancelar|aprovar|rejeitar|publicar|despublicar|sair`.
- Permissões calculadas no backend e devolvidas no DTO quando a tela precisa (`permissoes { ... }`).
- Valores calculados (`resultado`, `podeResponder`, URLs) nunca vêm do cliente.
- Rate limit: **sempre** via `RateLimitService` (tabela `TentativaAcesso`, §11.3). Não usar `@nestjs/throttler`.

### 4.7 Mapa de rotas (prefixo `/api/v1`)
"Papel mínimo" = `@PapelMinimo`; "autenticado" = sem decorator (qualquer papel); "público" = `@Publico()`. Exclusões exigem `PRESIDENTE` (nível 3, inclui Vice); cargos exigem `ADMINISTRADOR`. O dono do prefixo é quem cria o controller; outras issues só acrescentam campos/filtros onde indicado.

| Método | Rota | Papel mínimo | Dona |
|---|---|---|---|
| GET | `/health` | público | #4 |
| GET | `/atletica` | público | #6 |
| POST | `/uploads/presign` | autenticado (NOTICIA/BANNER exigem DIRETOR no service) | #9 |
| POST | `/auth/cadastro`, `/auth/login`, `/auth/refresh`, `/auth/logout` | público | #10 |
| POST | `/auth/senha/esqueci`, `/auth/senha/verificar-codigo`, `/auth/senha/redefinir` | público | #11 |
| POST | `/auth/verificar-email/enviar`, `/auth/verificar-email` | autenticado | #31 |
| GET, PATCH | `/me` | autenticado | #13 |
| PUT, DELETE | `/me/foto` | autenticado | #13 |
| PUT | `/me/senha` | autenticado | #13 |
| DELETE | `/me/conta` | autenticado | #12 |
| GET | `/me/estatisticas` | autenticado | #35 |
| POST | `/me/dispositivos`; DELETE `/me/dispositivos/:id` | autenticado | #36 |
| GET, PATCH | `/me/preferencias-notificacao` | autenticado | #37 |
| GET | `/modalidades` | autenticado | #15 |
| POST, PATCH | `/modalidades`, `/modalidades/:id` | DIRETOR | #15 |
| DELETE | `/modalidades/:id` | PRESIDENTE | #15 |
| GET, POST, PATCH | `/atleticas-adversarias[/:id]` | DIRETOR | #16 |
| GET | `/times`, `/times/:id` (+ `minhaSituacao` da #18) | autenticado | #16 |
| POST, PATCH | `/times`, `/times/:id` | DIRETOR | #16 |
| DELETE | `/times/:id` | PRESIDENTE | #16 |
| GET | `/times/:id/elenco` | autenticado | #16 |
| DELETE | `/times/:id/elenco/:usuarioId` | DIRETOR | #16 |
| PUT | `/times/:id/capitao` | DIRETOR | #16 |
| POST | `/times/:id/sair` | autenticado | #34 |
| POST | `/times/:id/solicitacoes` | autenticado | #18 |
| GET | `/solicitacoes` | DIRETOR | #18 |
| POST | `/solicitacoes/:id/cancelar` | autenticado (só o próprio) | #18 |
| POST | `/solicitacoes/:id/aprovar`, `/solicitacoes/:id/rejeitar` | DIRETOR | #18 |
| GET | `/eventos`, `/eventos/:id` | autenticado | #22 |
| POST | `/eventos` (+ `recorrencia` da #20) | DIRETOR | #19 |
| PATCH | `/eventos/:id` (+ `escopo` da #20) | DIRETOR | #19 |
| POST | `/eventos/:id/cancelar` (+ `escopo` da #20) | DIRETOR | #19 |
| DELETE | `/eventos/:id` | PRESIDENTE | #19 |
| PATCH | `/eventos/:id/status` | DIRETOR | #21 |
| PUT | `/eventos/:id/resultado` | DIRETOR | #21 |
| PUT | `/eventos/:id/participacao` | autenticado (elenco no service) | #24 |
| GET, PUT | `/eventos/:id/presencas` | DIRETOR | #35 |
| GET | `/noticias` (+ `tagId` da #32), `/noticias/:id` | autenticado | #25 |
| GET, POST, PATCH | `/painel/noticias[/:id]` (+ `tags` da #32) | DIRETOR | #26 |
| POST | `/painel/noticias/:id/publicar`, `/despublicar` | DIRETOR | #26 |
| DELETE | `/painel/noticias/:id` | PRESIDENTE | #26 |
| GET | `/tags` | autenticado | #32 |
| GET | `/banners` | autenticado | #33 |
| GET, POST, PATCH | `/painel/banners[/:id]`; PUT `/painel/banners/ordem` | DIRETOR | #33 |
| DELETE | `/painel/banners/:id` | PRESIDENTE | #33 |
| GET | `/usuarios`, `/usuarios/:id` (+ `estatisticas` da #35) | PRESIDENTE | #27 |
| PATCH | `/usuarios/:id/status` | PRESIDENTE | #27 |
| PUT | `/usuarios/:id/papel` | ADMINISTRADOR | #28 |
| POST | `/avisos`; GET `/avisos/alcance` | DIRETOR | #38 |
| GET | `/auditoria`, `/auditoria/:id` | PRESIDENTE | #39 |
| GET | `/diagnostico/erro` (fora de produção) | autenticado | #48 |

Rotas rejeitadas (não criar): `GET /home`, `GET /placar`, `GET /eventos/proximos`, `GET /eventos/resumo-resultados`, `POST /tags`, `GET /usuarios/:id/estatisticas`. Qualquer rota pública nova precisa de justificativa no PR.

## §5. Autenticação e autorização

- **Access token** JWT HS256, TTL 15 min, tolerância de relógio 10 s, segredo `JWT_ACCESS_SECRET` (≥ 32 caracteres). Payload `{ sub, atl, sid, iat, exp, iss: 'atletica-api', aud: 'atletica-app' }`. O **papel não vai no token**.
- **Refresh token** opaco `<sessaoId>.<segredo>` (32 bytes base64url), 30 dias deslizantes, rotacionado a cada uso; no banco só `sha256(segredo)` (tabela `Sessao`). Detecção de reuso com janela de 30 s.
- **Hierarquia** (`shared/auth/papeis.ts`, #7): `ATLETA=1 < DIRETOR=2 < PRESIDENTE=VICE_PRESIDENTE=3 < ADMINISTRADOR=4`; `temNivelMinimo`, `podeAgirSobre` (`>` estrito), `ehDiretoria`, `ehPresidencia`, `ehAdministrador`, `ROTULO_PAPEL`.
- **Leitura por requisição** (#7): `JwtAuthGuard` global faz **uma** consulta (sessão + usuário + vínculo da atlética `atl`) via `semEscopo`, sem cache. Desativação, revogação de sessão e mudança de cargo valem na requisição seguinte. Mudança de cargo **não** revoga sessões; o app recarrega `['me']` ao voltar ao primeiro plano e ao receber 403.
- **Falhas**: token ausente/inválido, sessão revogada/expirada/inexistente, usuário excluído ou `Usuario.ativo=false` → `401 UNAUTHENTICATED`; `exp` vencido → `401 TOKEN_EXPIRED`; `VinculoAtletica.ativo=false` → `401 CONTA_DESATIVADA`.
- **Decorators** (#7): `@Publico()`, `@PapelMinimo(Papel.X)`, `@UsuarioAtual()`, `@AtleticaAtual()`. O `usuarioId` vem sempre do token, nunca do corpo. Regras dependentes do recurso (posse, `podeAgirSobre`) ficam no service.
- **Contrato de login, cadastro e refresh** (§11.2): resposta `200/201 { accessToken, refreshToken, accessTokenExpiraEm, usuario: { id, nome, email, fotoUrl, papel, atleticaId } }`.
- **App**: tokens em `expo-secure-store` (`auth.accessToken`, `auth.refreshToken`); tokens nunca entram no cache persistido.
- **Senha**: Argon2id via `@node-rs/argon2` (`memoryCost=19456`, `timeCost=2`, `parallelism=1`), `SenhaService` em `infra/senha` (#3, usado pelo seed e pela #10).
- **Limites** (via `RateLimitService`): login 5 falhas/15 min por e-mail+IP; recuperação 3 envios/h por e-mail e 5 tentativas por código; confirmação de senha 5/15 min; presign 30/h por usuário.

## §6. Multi-atlética

- O filtro por atlética é aplicado pela **extensão Prisma** (#3), nunca à mão. `prisma.db` = com escopo (padrão); `prisma.semEscopo` = sem escopo, uso restrito (§3).
- Contexto em `nestjs-cls`: `ContextoAtletica.definir()`, `atleticaId()`, `usuarioId()`, `requestId()`, `executarComAtletica(atleticaId, fn)` (login, cadastro, jobs, seed, rotas públicas).
- Registro de outra atlética → **404**, idêntico ao inexistente. Services não transformam "não encontrado" em 403. Variações documentadas: `timeId` alheio na criação de evento → `422 TIME_INVALIDO`; upload alheio → `422 UPLOAD_INVALIDO`; ids alheios em presenças → `422 ATLETA_FORA_DO_ELENCO`; `tagId` alheio → lista vazia.
- **Com escopo**: `VinculoAtletica`, `MembroTime`, `SolicitacaoEntrada`, `Evento`, `SerieRecorrencia`, `Participacao`, `Noticia`, `Tag`, `Banner`, `RegistroAuditoria`, `Time` (regra especial).
- **Sem escopo** (pertencem à conta ou são globais): `Usuario`, `Atletica`, `Modalidade`, `PreferenciaNotificacao`, `DispositivoPush`, `CodigoVerificacao`, `AceiteTermos`, `TentativaAcesso`, `NoticiaTag` e `Sessao` (tem `atleticaId`, mas é lida/gravada via `semEscopo` pelo guard e pela #10, conforme a #3).
- **Exceção `Time`**: leitura com `atleticaId = atl OR atletica.usaAplicativo = false` (adversários visíveis). Elenco, capitão, treino e solicitação só em time da atlética ativa (services #16, #18, #19).
- **Atlética padrão**: a única `Atletica` com `usaAplicativo = true` (`AtleticaPadraoService`, #6). A API não sobe se houver zero ou mais de uma.
- Nada da Lorde fixo no código ou nos templates: nome, sigla, cores e contato vêm de `GET /atletica` / `Atletica`.
- Advisory lock de papéis por atlética: `pg_advisory_xact_lock(hashtext('papeis:' || atleticaId))` (helper em `usuarios/regras-papel.ts`, §11.6).

## §7. Auditoria

- `AuditoriaService.registrar(tx, { acao, entidade, entidadeId, dados, usuarioId? })` **dentro da transação** da alteração; `registrarVarios(tx, entradas[])` para lote (máx. 500). Sem interceptor HTTP. Se a auditoria falha, a alteração é desfeita.
- **Ator** = campo `usuarioId` (do CLS). `null` explícito só em jobs (exibido como "Sistema"). O filtro da API de consulta (#39) também se chama `usuarioId`.
- **`dados`** = `{ antes, depois, contexto? }`: criação → `antes: null`; exclusão → `depois: null`; alteração → só os campos alterados (helper `diferenca`; diferença vazia não grava). `contexto` guarda ids auxiliares (ex.: `{ timeId, usuarioId, capitaniaRemovida, participacoesRemovidas }`, `{ serieId, escopo }`, `{ totalOcorrencias }`). Só ids e valores de domínio — **nunca** nome, e-mail, hashes, tokens, `fotoKey`, IP ou user-agent (função `sanitizar`).
- Registros são imutáveis (extensão rejeita update/delete).
- Enums em `shared/auditoria/`: `AcaoAuditoria` e **`EntidadeAuditoria`** (catálogos TS, colunas `VarChar(40)`, sem migration para nova ação). Rótulos (`ROTULOS_ACAO`, `ROTULOS_ENTIDADE`, `ROTULOS_CAMPO`) também no shared (#39 cria; quem adiciona ação adiciona o rótulo).
- **Catálogo único de ações** (nomes específicos no particípio, §11.7):

| Entidade | Ações | Issue |
|---|---|---|
| `Modalidade` | `MODALIDADE_CRIADA`, `MODALIDADE_ALTERADA`, `MODALIDADE_ATIVADA`, `MODALIDADE_DESATIVADA`, `MODALIDADE_EXCLUIDA` | #15 |
| `Atletica` (adversária) | `ATLETICA_ADVERSARIA_CRIADA`, `ATLETICA_ADVERSARIA_ALTERADA` | #16 |
| `Time` | `TIME_CRIADO`, `TIME_ALTERADO`, `TIME_ATIVADO`, `TIME_DESATIVADO`, `TIME_EXCLUIDO`, `CAPITAO_DEFINIDO`, `CAPITAO_REMOVIDO` | #16 |
| `MembroTime` | `MEMBRO_ADICIONADO` (#18), `MEMBRO_REMOVIDO` (#16), `MEMBRO_REMOVIDO_EXCLUSAO_CONTA` (#12), `MEMBRO_SAIU` (#34) | |
| `SolicitacaoEntrada` | `SOLICITACAO_APROVADA`, `SOLICITACAO_REJEITADA` | #18 |
| `Evento` | `EVENTO_CRIADO`, `EVENTO_ALTERADO`, `EVENTO_CANCELADO`, `EVENTO_EXCLUIDO` (#19); `EVENTO_STATUS_ALTERADO`, `RESULTADO_REGISTRADO`, `RESULTADO_CORRIGIDO` (#21) | |
| `SerieRecorrencia` | `SERIE_CRIADA`, `SERIE_ALTERADA`, `SERIE_DIVIDIDA` | #20 |
| `Participacao` (entidadeId = eventoId) | `PRESENCAS_REGISTRADAS` | #35 |
| `Noticia` | `NOTICIA_CRIADA`, `NOTICIA_ALTERADA`, `NOTICIA_PUBLICADA`, `NOTICIA_DESPUBLICADA`, `NOTICIA_EXCLUIDA` | #26 |
| `Banner` | `BANNER_CRIADO`, `BANNER_ALTERADO`, `BANNER_REORDENADO`, `BANNER_EXCLUIDO` | #33 |
| `VinculoAtletica` | `USUARIO_DESATIVADO`, `USUARIO_REATIVADO` (#27), `CARGO_ALTERADO` (#28) | |
| `Usuario` | `CONTA_EXCLUIDA` (um registro por atlética da conta) | #12 |
| `Aviso` (sem tabela; id gerado) | `AVISO_ENVIADO` | #38 |

A #8 cria o enum com **todas** essas ações de uma vez (a lista é fechada aqui). Sem auditoria: perfil (#13), participação do atleta (#24), preferências (#37), consulta (#39), criação/cancelamento de solicitação pelo atleta (#18). Operação sem mudança responde 200 sem registro.
- Na leitura (#39), o autor excluído aparece como "Usuário excluído"; ator `null` como "Sistema".

## §8. Eventos de domínio

- `@nestjs/event-emitter` (módulo em `infra/eventos/`, dono **#8**), com mapa tipado `EventosDominio` (nome → payload) em `apps/api/src/infra/eventos/eventos-dominio.ts`. Toda issue emissora acrescenta seu evento ao mapa.
- Emitidos **depois do commit**, nunca dentro da transação. A #8 fornece `TransacaoService.executar(fn)` (guarda no CLS os callbacks de pós-commit e suporta transação aninhada) e `EventosDominioService.emitirAposCommit(nome, payload)`. **Toda operação que emite evento usa `TransacaoService.executar` em vez de `prisma.db.$transaction` direto.** Nada é emitido em rollback, 4xx ou operação sem mudança. Um evento por operação, mesmo em lote.
- Ouvintes `@OnEvent('x', { async: true })`; erros vão ao Sentry e não afetam a requisição. Perda em queda do processo é aceita (sem outbox).
- **Todo payload tem `atleticaId` (quando aplicável) e `autorId: string | null`** (quem executou; `null` = sistema) — §11.8.

| Evento | Payload | Emissores | Ouvintes |
|---|---|---|---|
| `usuario.cadastrado` | `{ usuarioId, atleticaId, autorId }` | #10 | #31 |
| `usuario.sessaoEncerrada` | `{ usuarioId, sessaoIds: string[], motivo, autorId }` | #10 (logout, reuso), #11 (recuperação), #12 (exclusão), #13 (troca de senha), #27 (desativação) | #36 (remove `DispositivoPush` com `sessaoId` em `sessaoIds`) |
| `usuario.papelAlterado` | `{ atleticaId, usuarioId, papelAnterior, papelNovo, autorId }` | #28 (um por vínculo alterado) | #36 |
| `solicitacao.criada` | `{ atleticaId, solicitacaoId, timeId, autorId }` | #18 | #36 |
| `solicitacao.avaliada` | `{ atleticaId, solicitacaoId, timeId, usuarioId, status, autorId }` | #18 | #36 |
| `evento.criado` | `{ atleticaId, eventoId, timeId, serieId?, autorId }` (série: um evento, `eventoId` = 1ª ocorrência) | #19, #20 | #36 |
| `evento.alterado` | `{ atleticaId, eventoIds, timeId, campos, autorId }` com `campos ⊆ ["inicio","local","status"]` | #19, #20, #21 (`["status"]`) | #36 (notifica só se `campos ∩ {inicio, local} ≠ ∅`) |
| `evento.cancelado` | `{ atleticaId, eventoIds, timeId, autorId }` | #19, #20, #21 | #36 |
| `evento.resultadoRegistrado` | `{ atleticaId, eventoId, autorId }` (só no primeiro registro) | #21 | #36 |
| `noticia.publicada` | `{ atleticaId, noticiaId, autorId }` (só na primeira publicação) | #26 | #36 |

Não emitem: #15, #16, #24, #34, #35. Não existe `evento.excluido` (exclusão só é permitida sem participações).

## §9. Testes

- **Toda rota protegida** tem testes de integração: sem token → 401; papel insuficiente → 403; registro de outra atlética → 404. Exceções documentadas na issue: rotas `/me/*` e `/auth/verificar-email` (sem 403/404); rotas que qualquer papel acessa (sem 403); `Modalidade` (global, sem 404 de atlética).
- **Utilitários** (`apps/api/test/`): `limparBanco()` (TRUNCATE ... CASCADE no `beforeEach`), `criarApp()` (AppModule real + Supertest), `criarAtletica()`, `criarUsuario({ papel })` — donos: **sub-issue de infraestrutura de testes da #2**. `tokenPara(usuario, { atleticaId?, sessao? })` — dono: **#7**. Demais fábricas: `test/fabricas/<dominio>.ts`, criadas pela issue do domínio.
- Integração roda com `--runInBand` no Postgres de teste (porta 5433, tmpfs). Sem transação por teste.
- Fakes: `FakeEmailProvider.ultimos()` (#11), cliente S3 mockado (#9), Expo Push fake/`nock` + pg-boss real (#36), relógio falso quando houver regra de tempo.
- Cobertura ≥ 70% (lines/statements/functions) e ≥ 60% (branches) em `src/modules/**/*.service.ts`.
- Recorrentes: concorrência com `Promise.all`; mass assignment; fuso; rollback da auditoria; evento emitido só após commit (spy no `EventEmitter2`); logs sem senha/token.
- App: Jest + `jest-expo` + RNTL; cliente HTTP mockado; NetInfo mockado. E2E (Maestro) fica para a R2 e não é DoD do MVP.
- Testes que exigem aparelho físico, conta externa real ou ambiente de homologação são **tarefas humanas** (§12).

## §10. App

### 10.1 Abas e Painel
Abas Início, Agenda, Times, Perfil e **Painel** (só `temNivelMinimo(papel, DIRETOR)`; para os demais `href: null` e deep link redireciona ao Início). Fonte do papel: `['me']`. Itens do Painel: gestão (nível ≥ 2); botões Excluir, Usuários, Auditoria (≥ 3); Cargos (= 4). A proteção real é sempre no backend.

### 10.2 Estados de tela (#6)
`TelaDados({ consulta, vazio, children })`: carregando sem dados → `Esqueleto`; erro sem dados → `EstadoErro` ("Não foi possível carregar." + "Tentar novamente"); vazio → `EstadoVazio`; com dados → conteúdo + `FaixaOffline` se offline. `TelaErroFatal` no ErrorBoundary (#5). Cada seção de tela composta tem estado próprio.

### 10.3 Offline (#6 + #29)
Toda tela de dados tem estado offline: dados em cache + `FaixaOffline` com o texto **"Modo offline · dados de dd/mm/aaaa HH:mm"** (prop `atualizadoEm`; sem data: "Modo offline"). Offline sem cache: "Sem conexão. Conecte-se à internet para carregar os dados." + "Tentar novamente". Persistência do cache é da #29.

### 10.4 TanStack Query
`staleTime` 60 s; `gcTime` 24 h (7 dias com persistência); `retry` ≤ 2 só para `SEM_CONEXAO`, `TEMPO_ESGOTADO` e 5xx; `refetchOnReconnect`; `focusManager` ↔ `AppState`; `onlineManager` ↔ NetInfo.

**Chaves canônicas** (fábrica única em `src/infra/query/chaves.ts`, criada **inteira** pela #52 com todas as entradas abaixo; as issues de tela só a usam; nunca escrever arrays literais nas telas):

| Fábrica | Chave | Endpoint | Persistida (#29) |
|---|---|---|---|
| `chaves.atletica()` | `['atletica']` | `GET /atletica` | sim |
| `chaves.me()` | `['me']` | `GET /me` | sim (sem e-mail) |
| `chaves.me.estatisticas()` | `['me','estatisticas']` | `GET /me/estatisticas` | sim |
| `chaves.me.preferencias()` | `['me','preferencias-notificacao']` | | não |
| `chaves.modalidades(f?)` | `['modalidades', f]` | `GET /modalidades` | sim |
| `chaves.times.lista(f)` | `['times','lista', f]` | `GET /times` | sim |
| `chaves.times.detalhe(id)` | `['times','detalhe', id]` | `GET /times/:id` | sim |
| `chaves.times.elenco(id)` | `['times','detalhe', id, 'elenco']` | `GET /times/:id/elenco` | sim |
| `chaves.eventos.lista(f)` | `['eventos','lista', f]` | `GET /eventos` (Agenda, Placar, Home, treinos do time: só muda `f`) | sim |
| `chaves.eventos.detalhe(id)` | `['eventos','detalhe', id]` | `GET /eventos/:id` | sim |
| `chaves.eventos.presencas(id)` | `['eventos','detalhe', id, 'presencas']` | | não |
| `chaves.noticias.lista(f)` | `['noticias','lista', f]` | `GET /noticias` | sim |
| `chaves.noticias.detalhe(id)` | `['noticias','detalhe', id]` | `GET /noticias/:id` | sim |
| `chaves.tags(f)` | `['tags', f]` | `GET /tags` | sim |
| `chaves.banners()` | `['banners']` | `GET /banners` | sim |
| `chaves.solicitacoes(f)` | `['solicitacoes', f]` | `GET /solicitacoes` | não |
| `chaves.painel.*` | `['painel', <recurso>, ...]` | rotas `/painel/*`, gestão | não |
| `chaves.usuarios.lista(f)` / `.detalhe(id)` | `['usuarios','lista', f]` / `['usuarios','detalhe', id]` | `/usuarios` | não |
| `chaves.auditoria(f)` | `['auditoria', f]` | `/auditoria` | não |

Invalidação por prefixo (`['eventos']` invalida lista e detalhes).

### 10.5 Mutações
- **Toda mutação usa `useAcaoOnline`** (`src/infra/query/use-acao-online.ts`, dono **#6**): offline não chama a `mutationFn` e mostra "Sem conexão. Conecte-se à internet para concluir esta ação."; botões com `disabled={!online || isPending}`. Nenhum `useMutation` direto em `features/*`. Única exceção: logout (funciona offline com `logoutPendente`, #10).
- `onError` global mostra toast com `ApiErro.message`; sucesso é toast da própria tela. Erros de campo via `aplicarErrosDaApi(form, erro)`. Atualização otimista com rollback onde a issue pedir.

### 10.6 Cliente HTTP e sessão (#6)
Regra de ouro: o app **só encerra a sessão quando `POST /auth/refresh` responde 401** (qualquer code). Rede/timeout/5xx não encerram. Single-flight no refresh; repete a requisição original uma vez. Rotas `/auth/*` nunca disparam refresh. Mensagem do encerramento: `CONTA_DESATIVADA` → "Sua conta está desativada. Procure a diretoria."; demais → "Sua sessão expirou. Entre novamente.". Store de sessão (zustand, #6): `iniciarSessao({ accessToken, refreshToken, accessTokenExpiraEm, usuario })`, `atualizarUsuario(parcial)`, `encerrarSessao({ motivo })`; status `'carregando' | 'autenticado' | 'anonimo'`.

### 10.7 Feature flags
`apps/mobile/src/config/features.ts` (constante versionada no código, sem config remota): `notificacoes` (ligada pela #88; controla o bloco de permissão/registro de push na tela de preferências), `avisosHabilitados` (ligada pela #38). Não há flag `treinosDoTime` (§11.10). O item "Notificações" da tela de Configurações é acrescentado pela #37 (a #14 não o exibe).

### 10.8 UI
Tema: `GET /atletica` define `--cor-primaria`/`--cor-secundaria` (NativeWind); fallback `#6B7280` e "Atlética". Componentes `Botao` (`carregando`), `Texto`, `Cartao`, `Campo`. Toque ≥ 44 px. Cor nunca é a única pista. Imagens sempre via `Imagem` (`expo-image`, `memory-disk`). Links externos via `expo-web-browser`. Markdown via `ConteudoMarkdown` (`react-native-markdown-display`, sem HTML, só links `https://`) — dono #25. Toasts `react-native-toast-message` com `toast.sucesso/erro/info`.

---

## §11. Decisões de reconciliação (2026-10-03)

Decisões que resolvem contradições entre issues. As issues foram editadas para refletir isto. Em caso de dúvida, vale esta seção.

### 11.1 Rotas do app
Grupos `(publico)` e `(app)/(abas)` da #6 (ver §3). As specs com `(auth)`/`(tabs)` seguem a regra de tradução da §3.

### 11.2 Login, refresh e conta desativada (#6, #7, #10, #27)
- `CONTA_DESATIVADA` é **401** em todo lugar: guard (#7), login com senha correta (#10), refresh (#10). Com senha errada, o login responde `401 CREDENCIAIS_INVALIDAS` (não revela a desativação).
- Login, cadastro e refresh respondem `{ accessToken, refreshToken, accessTokenExpiraEm, usuario: { id, nome, email, fotoUrl, papel, atleticaId } }`. Não existe `expiresIn`.
- Erros do refresh, todos **401**: `REFRESH_INVALIDO` (formato, inexistente, expirado), `SESSAO_REVOGADA` (revogada ou reuso), `REFRESH_JA_ROTACIONADO` (janela de 30 s), `CONTA_DESATIVADA`. O app encerra a sessão em qualquer 401 do refresh (§10.6).
- A #10 usa a store da #6 (`iniciarSessao`/`encerrarSessao`); não cria `useSessao` próprio. Acrescenta apenas `logoutPendente` em `infra/sessao/`.
- Rotação grava `rotacionadaEm`; **não existe** `Sessao.ultimoUsoEm`.
- `motivoRevogacao` (VarChar 30): `LOGOUT | TROCA_SENHA | RECUPERACAO_SENHA | CONTA_DESATIVADA | CONTA_EXCLUIDA | REUSO_REFRESH` (valores da #3).
- `iss`/`aud` são obrigatórios na assinatura (#10) e na verificação (#7).

### 11.3 `TentativaAcesso` e rate limit (#3, #9, #10, #11, #12, #13)
Modelo da #10, incorporado à #3: `TentativaAcesso { id, tipo VarChar(30), chave VarChar(300), criadoEm }`, índices `(tipo, chave, criadoEm DESC)` e `(criadoEm)`. `tipo` é catálogo TS em `RateLimitService` (`LOGIN_FALHA`, `CADASTRO`, `RECUPERACAO_ENVIO`, `CODIGO_TENTATIVA`, `SENHA_CONFIRMACAO_FALHA`, `PRESIGN`, `VERIFICACAO_ENVIO`, `AVISO_ENVIO`...). `RateLimitService.verificar/registrar/limpar(tipo, chave, limite)` é criado pela #10 (sub-issue de API de login) e é o **único** mecanismo de limite (inclusive o presign da #9).

### 11.4 Schema (#3 é a fonte; estes ajustes já estão na #3)
- `TentativaAcesso` conforme 11.3.
- **Exclusão física** para `Modalidade`, `Time` e `Banner` sem dependências (#15, #16, #33): esses modelos **não** têm `excluidoEm`; os índices únicos não são parciais (`modalidade_nome_unico ON lower(nome)`, `time_nome_unico ON (atleticaId, modalidadeId, lower(nome))`). Desativar = `ativa/ativo = false`. **Exclusão lógica** (`excluidoEm`) para `Evento`, `Noticia` e `Usuario`.
- `Noticia.titulo VarChar(120)` (3–120); `conteudo Text @default("")` (rascunho pode estar vazio; publicar exige 1–10.000 caracteres após `trim`).
- Presidente/Vice únicos **independentemente de `ativo`** (#28): `vinculo_presidente_unico ... WHERE papel = 'PRESIDENTE'` e `vinculo_vice_unico ... WHERE papel = 'VICE_PRESIDENTE'`. Um Presidente desativado continua ocupando o cargo até o Administrador trocá-lo.
- `SerieRecorrencia` guarda `local`, `observacoes`, `criadoPorId` e `canceladaEm` (modelo da #3; a #20 segue).
- Constraints e índices citados por issues de domínio já existem na #3 com os nomes da #3. As issues de domínio **verificam** que existem; só criam migration para o que é realmente novo e está explicitamente listado como novo na própria issue (ex.: faixa 0–999 do placar e `evento_resultado_coerente` na #21).
- Tags: tabela explícita `NoticiaTag` e `Tag.nomeNormalizado` = trim + espaços colapsados + minúsculas + **sem acentos**.
- `DispositivoPush.sessaoId`, `CodigoVerificacao.tentativas`, `Participacao.presencaRegistradaPorId` e `confirmado Boolean?` já existem; nenhuma "migration condicional" é necessária.

### 11.5 Uploads (#9, #13, #26, #33)
Formatos de chave da #9: `usuarios/{usuarioId}/perfil/{uuid}.{ext}`, `atleticas/{atleticaId}/noticias/{usuarioId}/{uuid}.{ext}`, `atleticas/{atleticaId}/banners/{usuarioId}/{uuid}.{ext}`. Validação só por `UploadsService.validarKey({ key, finalidade, usuarioId, atleticaId })`, chamada apenas quando a chave muda. Não existe `UploadsService.confirmar` nem `validarChave`. Componente de seleção: `SeletorImagem` (não `ImagePicker`). Recortes: PERFIL 1:1; NOTICIA e BANNER 16:9.

### 11.6 Donos únicos de recursos compartilhados
| Recurso | Dono |
|---|---|
| `SenhaService` (Argon2id) em `infra/senha` | #3 (sub-issue do seed) |
| `EventEmitterModule`, mapa `EventosDominio`, `aposCommit` | #8 |
| `ScheduleModule` (`@nestjs/schedule`) | #10 (sub-issue de sessão/refresh) |
| pg-boss (`infra/fila`) | #36 (sub-issue de fila) |
| `EmailService` (`infra/email`) | #11 (sub-issue do módulo de e-mail) |
| `RateLimitService` | #10 (sub-issue de API de login) |
| `garantirNaoUltimoAdministrador`, `bloquearPapeis(tx, atleticaId)` em `usuarios/regras-papel.ts` | **#27** (usado por #12 e #28) |
| `podeAlterarPapel`/`ehUltimoAdministrador` (cálculo de `permissoes`) | #27 calcula; #28 só consome |
| `ElencoService.encerrarVinculo` | #16 (sub-issue de elenco); #12 e #34 o usam |
| `ConteudoMarkdown` e componente de detalhe de notícia | #25 (sub-issue de notícias); a prévia da #26 o reutiliza |
| `chaves.ts` (todas as fábricas), `useAcaoOnline`, `useOnline` | #52 |
| `FaixaOffline`, `TelaDados` e demais estados | #53 |
| helper `toast` e montagem do Toast no layout raiz | #51 |
| `senhaSchema` (shared) | #45 (a #57 reutiliza) |
| `TERMOS_VERSAO` (`shared/src/legal/versao.ts`) | #57 (a #59 entrega textos e telas) |
| utilitário de código de verificação (HMAC + `CODIGO_PEPPER`) em `infra/email/codigo-verificacao.ts` | #61 |
| componente `CampoCodigo` | #62 (a #31 reutiliza) |
| `SessaoService.revogarTodas` — **devolve os `sessaoIds` revogados** (para `usuario.sessaoEncerrada`) | #58 |
| `EventoCard` | #76 (#24, #67, #72, #79 reutilizam) |
| `NoticiasModule` e `test/fabricas/noticias.ts` | #78 (#80 estende) |
| `test/fabricas/eventos.ts` | #70 |
| `rotaNotificacao()` (shared) | #87 |
| `TransacaoService.executar` / `emitirAposCommit` | #8 |
| `tokenPara` | #7 |
| fábricas base e setup de testes | #2 (sub-issue de infra de testes) |

### 11.7 Auditoria
Catálogo único da §7 (nomes específicos). O catálogo de verbos genéricos da #8 (`CRIAR`, `ATUALIZAR`...) foi descartado. Enum `EntidadeAuditoria` (não `EntidadeAuditada`). Ator = `usuarioId`. Formato `{ antes, depois, contexto? }` para todos os registros.

### 11.8 Eventos de domínio
Tabela da §8. Em particular: `usuario.sessaoEncerrada` sempre com `sessaoIds` (lista das sessões revogadas, nunca vazia; troca de senha envia só as revogadas, preservando o aparelho atual); `solicitacao.avaliada` com `timeId`; `autorId` em todos os payloads (a #36 não notifica o autor da ação); `usuario.cadastrado` é firme (emitido pela #10).

### 11.9 Notícias (#25, #26)
Conteúdo em **Markdown restrito**, renderizado por `ConteudoMarkdown` (#25). Capa **obrigatória para publicar** (#26); a #25 mantém placeholder defensivo. Leitura filtra `status = PUBLICADA` e `excluidoEm IS NULL`.

### 11.10 Divisões de escopo entre issues
- "Meus próximos eventos" no Perfil é da **#24** (que depende da #13). #22 e #24 não bloqueiam a #13.
- Próximos treinos na tela do time saem da #17 e viram issue própria, dependente da API de leitura de eventos (#22). Sem feature flag.
- A lista de eventos do Painel (#19) depende da API de leitura da #22.
- O filtro "Resultado pendente" da #21 depende da API de leitura da #22.
- Testes em aparelho, builds e validações em ambiente real de #1, #14, #29, #30, #33, #36 e #38 foram movidos para issues humanas (§12).
- Notificação de mudança de status: a #36 **não** notifica mudança de status (só `inicio`/`local` e cancelamento). O texto da preferência "Alterações e cancelamentos" (#37) é "Mudança de data, horário ou local e cancelamentos".
- `NotificacoesService.contarElegiveis(filtro)` faz parte do contrato da #36 (usado pela #38).

### 11.11 Ambientes e nomes de build
- `APP_ENV`, `EXPO_PUBLIC_AMBIENTE`, canais OTA e `environment` do Sentry usam **`development | homologacao | producao`** (no backend, `local` também é aceito em `APP_ENV`).
- Perfis do `eas.json` (#82): `development`, `preview` (homologação), `apresentacao` (homologação apontando para a API do Render, canal OTA próprio `apresentacao`), `production`, `production-apk`.

### 11.12 Auditoria do elenco
`ElencoService.encerrarVinculo({ timeId, usuarioId, motivo, executorId })` (#64) grava `dados = { antes: { saidaEm: null }, depois: { saidaEm }, contexto: { timeId, usuarioId, capitaniaRemovida, participacoesRemovidas } }`; `motivo` ∈ `REMOVIDO_PELA_DIRETORIA | SAIU | EXCLUSAO_CONTA` → ações `MEMBRO_REMOVIDO | MEMBRO_SAIU | MEMBRO_REMOVIDO_EXCLUSAO_CONTA`; `executorId` é o ator.

---

## §12. Tarefas humanas e decisões pendentes
- Issues com label **`humano`**: contas e credenciais de serviços externos, segredos, DNS, proteção de branch, builds na EAS, testes em aparelho físico, teste de carga contra homologação, aceite da diretoria. Nenhum agente as executa; elas validam no ambiente real o que as issues de código entregaram.
- Issue com label **`decisao`**: `[Esclarecer]` que bloqueiam código ou mudam critérios de aceitação. Enquanto não houver resposta, vale a recomendação da issue.
- O mapa épico → sub-issues e a lista das issues humanas estão na §13.

## §13. Mapa de épicos, sub-issues e issues humanas

| Épico | Sub-issues (implementar estas) |
|---|---|
| #2 CI | #41 workflow de CI · #42 infraestrutura de testes de integração |
| #3 Schema Prisma | #43 schema e migration · #44 PrismaService, CLS e extensão · #45 SenhaService e seed |
| #4 Deploy | #46 Dockerfile e /health · #47 workflows de deploy/backup/restauração |
| #5 Observabilidade | #48 API · #49 app |
| #6 App base | #50 API /atletica e datas · #51 rotas, sessão e tema · #52 cliente HTTP, Query, chaves, useAcaoOnline · #53 kit de UI |
| #9 Uploads | #54 API de presign · #55 app · #56 limpeza de órfãos |
| #10 Auth | #57 API cadastro/login · #58 API sessão/refresh/logout · #59 telas login/cadastro · #60 logout no app |
| #11 Recuperação de senha | #61 módulo de e-mail · #62 fluxo de recuperação |
| #16 Times | #63 API times/adversárias · #64 API elenco/capitão · #65 telas times/adversárias · #66 tela de elenco |
| #17 App Times | #67 próximos treinos na tela do time (o restante é feito na própria #17) |
| #18 Solicitações | #68 solicitar/cancelar · #69 avaliar no Painel |
| #19 Eventos avulsos | #70 API de escrita · #71 formulário e detalhe no Painel · #72 lista no Painel |
| #21 Status e resultado | #73 API · #74 telas do Painel |
| #22 Agenda | #75 API de leitura · #76 aba Agenda · #77 detalhe do evento |
| #25 Home e notícias | #78 API e telas de notícias · #79 Home |
| #26 Gestão de notícias | #80 API · #81 telas do Painel |
| #30 Release | #82 EAS/OTA · #83 carga (k6) e checklist |
| #35 Presença e estatísticas | #84 presença · #85 estatísticas |
| #36 Notificações push | #86 fila pg-boss · #87 núcleo de envio · #88 app · #89 gatilhos imediatos · #90 lembretes |

Issues sem divisão (implementar diretamente): #1, #7, #8, #12, #13, #14, #15, #20, #23, #24, #27, #28, #29, #31, #32, #33, #34, #37, #38, #39.

Issues humanas (label `humano`): #91 branch e repositório · #92 Render/Neon, R2, segredos, domínio, backup · #93 Sentry e uptime · #94 Resend e domínio de e-mail · #95 Expo/Play, builds, aparelho, carga, aceite do MVP · #96 Firebase/FCM e push em aparelho.

Decisões pendentes do PO: #97.
