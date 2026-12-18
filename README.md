# Gendocs

**Documentación técnica que se actualiza sola.** Gendocs lee un repositorio de GitHub, genera una
carpeta `/docs` en Markdown y, cada vez que el código cambia, abre un Pull Request que actualiza solo
las secciones afectadas.

> Estado: beta privada. El producto corre como GitHub App + dashboard web, y también como CLI local.

---

## Cómo funciona

```
push a GitHub ──▶ webhook (GitHub App) ──▶ job en Inngest ──▶ runner ──▶ Pull Request con /docs
                                                               │
                                     clonar → indexar → planear → generar (Claude) → escribir
```

1. El usuario instala la GitHub App en sus repos y elige idioma y perfil de documentación.
2. Cada push dispara un webhook. La web lo valida y encola un job en Inngest.
3. El **runner** clona el repo, arma un índice del código y un `DocMap` (qué doc depende de qué
   archivo), calcula el `ChangeSet` entre commits y le pide al LLM solo los parches necesarios.
4. El resultado (`DocPatch`) se escribe en una rama y se abre o actualiza un PR en el repo del
   usuario. La doc vive en su repo, en Markdown, sin hosting ni lock-in.

El diseño de los contratos de datos está en [`spec/phase-0.md`](spec/phase-0.md).

## Funcionalidades

- Generación inicial de la documentación (`init`) y actualización incremental por rango de commits
  (`update`), con vista previa sin escribir (`diff`).
- Login con GitHub OAuth (vía la misma GitHub App), sesiones propias y protección CSRF.
- Dashboard: repos, historial de jobs con detalle por paso, actividad y uso de LLM.
- Ejecución manual ("Run now"), pausa por repo e idioma de la doc por repo (con detección automática
  desde el README).
- Planes Free / Pro / Max con capacidad mensual, códigos de canje y panel de administración.
- Notificaciones por email (Resend), opcionales.
- Modo mock del LLM: sin `ANTHROPIC_API_KEY` el runner usa un cliente determinístico, útil para
  desarrollo y pruebas.

## Stack

| Capa          | Tecnología                                                              |
| ------------- | ----------------------------------------------------------------------- |
| Monorepo      | pnpm workspaces + Turborepo, TypeScript estricto                        |
| Web           | Next.js 15 (App Router), React 19, Tailwind CSS 4, Motion, lucide-react |
| Base de datos | PostgreSQL (Supabase) con Drizzle ORM                                   |
| Jobs          | Inngest                                                                 |
| GitHub        | GitHub App con Octokit (webhooks, OAuth, PRs)                           |
| LLM           | Anthropic Claude (`@anthropic-ai/sdk`)                                  |
| CLI           | cac + picocolors                                                        |
| Deploy        | Railway (Nixpacks, Node 22) y GitHub Actions para migraciones           |

## Estructura

```
apps/
  web/        Next.js: landing, dashboard, API (webhooks, auth, admin) y funciones de Inngest
  cli/        CLI `gendocs` para correr el pipeline contra un repo local
packages/
  core/       Tipos compartidos: RepoIndex, DocMap, ChangeSet, DocPatch, JobEvent, config
  runner/     Pipeline de generación: clone, map, diff, plan, generate, write + cliente LLM
  tsconfig/   Configuraciones base de TypeScript
spec/         Especificación de la fase 0
```

## Correrlo en local

**Requisitos:** Node 22 (ver `.nvmrc`), pnpm 10 (`corepack enable`) y una base PostgreSQL.

```bash
pnpm install
cp apps/web/.env.example apps/web/.env.local   # completar los valores
```

### CLI (sin base de datos ni GitHub App)

```bash
# Sin ANTHROPIC_API_KEY corre en modo mock
pnpm --filter @gendocs/cli dev init /ruta/a/mi-repo --dry-run
pnpm --filter @gendocs/cli dev diff /ruta/a/mi-repo --from <sha> --to <sha>
ANTHROPIC_API_KEY=... pnpm --filter @gendocs/cli dev update /ruta/a/mi-repo --from <sha> --to <sha>
```

Todos los comandos aceptan `--json` para emitir los eventos del job como JSONL.

### Web

```bash
# 1. Crear el esquema base y aplicar las migraciones SQL
pnpm --filter @gendocs/web db:push
for f in apps/web/lib/db/migrations/*.sql; do psql "$DATABASE_URL" -f "$f"; done

# 2. Orquestador de jobs local (en otra terminal)
npx inngest-cli@latest dev

# 3. App
pnpm dev   # http://localhost:3000
```

Para el flujo completo hace falta una GitHub App propia con permisos de contenido y pull requests,
el webhook apuntando a `/api/github/webhook` y el callback OAuth en `/api/auth/callback`. Las
variables están documentadas en [`apps/web/.env.example`](apps/web/.env.example).

## Scripts

| Comando             | Qué hace                                      |
| ------------------- | --------------------------------------------- |
| `pnpm dev`          | Levanta todos los paquetes en modo desarrollo |
| `pnpm build`        | Build de producción con Turborepo             |
| `pnpm typecheck`    | Chequeo de tipos en todo el monorepo          |
| `pnpm lint`         | Lint de la app web                            |
| `pnpm format`       | Formatea con Prettier                         |
| `pnpm format:check` | Verifica el formato sin modificar archivos    |

## Deploy

- **Railway:** `railway.json` y `nixpacks.toml` buildean y sirven `@gendocs/web` con Node 22.
- **Migraciones:** el workflow [`db-migrate`](.github/workflows/db-migrate.yml) aplica los `.sql`
  en orden contra la base configurada en el secret `DATABASE_URL`.

## Autor

Santino Martins · [github.com/santi-ms](https://github.com/santi-ms)
