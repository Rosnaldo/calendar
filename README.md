# Agenda de Equipes

Calendário para gestão de múltiplas equipes com tarefas ao longo do dia, drag-and-drop e validação de overlap de horários.

Next.js 16 (App Router), React 19, Tailwind CSS 4, Zustand, Drizzle ORM e Postgres.

## Rodar localmente

Requer Node.js e Docker.

```bash
npm install
cp .env.example .env.local   # ajuste se necessário
npm run db:up                # Postgres local (Docker)
npm run db:migrate           # cria as tabelas
npm run db:seed              # opcional: dados de exemplo
npm run dev                  # http://localhost:3000
```

| Comando | O que faz |
|---|---|
| `npm run db:up` / `db:down` | Sobe / para o Postgres local |
| `npm run db:generate` | Gera uma migration após mudar `src/db/schema.ts` (faça commit da pasta `drizzle/`) |
| `npm run db:migrate` | Aplica as migrations pendentes |
| `npm run db:seed` | Insere equipes, clientes, empregados e tarefas de exemplo |
| `npm run db:studio` | Interface web para ver o banco |
| `npm run build` | Aplica migrations e gera o build de produção |
| `npm run lint` / `npm test` | TypeScript / Jest |

## Deploy na Vercel

1. Importe o repositório em vercel.com → **Add New → Project**.
2. No projeto: **Storage → Create Database → Neon** e conecte ao projeto (cria `DATABASE_URL` e `DATABASE_URL_UNPOOLED`).
3. Adicione `GOOGLE_MAPS_PLATFORM_KEY` em **Settings → Environment Variables** (opcional).
4. Faça deploy. O build roda `drizzle-kit migrate` antes do `next build`, criando/atualizando as tabelas.

A API ainda não tem autenticação: ative **Settings → Deployment Protection** até o login existir.

## API

Todas as rotas aceitam e retornam JSON. Erros: `{ "error": "...", "issues"?: {...} }`.

| Recurso | Coleção | Item |
|---|---|---|
| Clientes | `/api/clients` | `/api/clients/:id` |
| Empregados | `/api/employees` | `/api/employees/:id` |
| Equipes | `/api/teams` | `/api/teams/:id` |
| Tarefas | `/api/tasks` | `/api/tasks/:id` |
| Tarefas recorrentes | `/api/recurrent-tasks` | `/api/recurrent-tasks/:id` |
| Histórico de tarefas | `/api/task-history` | `/api/task-history/:id` |
| Escala por dia (TeamsPerDay) | `/api/teams-per-day` | `/api/teams-per-day/:date` |
| Histórico de escala (TeamsPerDayHistory) | `/api/teams-per-day-history` | `/api/teams-per-day-history/:date` |

- Coleção: `GET` lista, `POST` cria (201). Item: `GET`, `PATCH` (atualização parcial), `DELETE` (204).
- Filtros em `GET /api/tasks` e `/api/task-history`: `?date=YYYY-MM-DD`, `?from=&to=`, `?teamId=`. Em `/api/recurrent-tasks`: `?teamId=`.
- Tarefas aceitam `employees: [{ id }]` e respondem com os empregados completos.
- Escala por dia: o item é a data (`YYYY-MM-DD`). Corpo: `{ "date", "teams": [{ "slug", "employees": [{ "id" }] }] }`. `PUT` substitui o dia inteiro; `PATCH` altera só as equipes enviadas (e cria o dia se não existir). Um empregado só pode estar em uma equipe por dia (409).
- Histórico de escala: retrato congelado de um dia encerrado, com os empregados completos (`{ "id", "name", ... }`), sem vínculo com as tabelas de equipes/empregados. `PUT` cria ou substitui o dia; `PATCH` substitui só as equipes enviadas (por slug) e exige que o dia exista.
- Excluir um cliente exclui suas tarefas e tarefas recorrentes. O histórico é um retrato congelado e não é afetado.

## Como o frontend usa a API

- **Carga:** ao abrir, `src/app/DataLoader.tsx` busca todas as entidades com `useQuery` (`src/queries/`) e coloca nos stores do Zustand.
- **Gravação:** cada store registra como salvar sua coleção (`registerCollection` no fim de cada arquivo em `src/store/`). O motor em `src/store/sync.ts` observa os stores e, 400 ms depois da última alteração, compara com o último estado salvo e envia só a diferença (POST/PATCH/PUT para criados e alterados, DELETE para removidos), na ordem das dependências (clientes antes das tarefas, etc.).
- **Erro ao salvar:** aparece um aviso e os dados são recarregados do servidor.
- Nada é salvo no localStorage. Dias concluídos e a data de "hoje" são calculados a partir do histórico salvo no banco; exclusões de ocorrências ficam dentro da tarefa recorrente (`exceptions.exclusions`). O log de avisos vale só para a sessão.
- Na primeira carga, dados antigos que existiam só no localStorage (escalas, histórico de escala, exclusões, dias concluídos) são enviados ao banco e as chaves são apagadas.

## Estrutura

- `src/app/` — páginas (`/`, `/clients`, `/employees`) e rotas da API (`src/app/api/`)
- `src/views/` — telas de cada página
- `src/db/` — schema Drizzle e conexão
- `src/server/` — validação (zod), acesso a dados e tratamento de erros da API
- `drizzle/` — migrations SQL
- `src/components/`, `src/context/`, `src/store/` — UI e estado do frontend
