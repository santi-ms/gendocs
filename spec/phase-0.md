# Spec — Fase 0 (Prototipo CLI de calidad)

> Documento de referencia. Define qué construye Fase 0, qué tipos de datos
> produce y consume, y qué decisiones quedan cerradas vs. abiertas. El frontend
> de fases posteriores se diseña contra estos contratos.

---

## 1. Objetivo

Validar, en un entorno local sin SaaS, que un LLM puede:

1. **Generar** documentación técnica decente para un repo arbitrario desde cero.
2. **Actualizar** esa documentación de forma incremental cuando el código cambia,
   tocando solo las secciones afectadas.

Si el output del paso 2 no es de calidad aceptable contra 3 repos de prueba, el
producto no existe y se rediseña la estrategia antes de seguir.

---

## 2. Alcance y no-alcance

**Incluye:**

- CLI en TypeScript con 3 comandos (`init`, `update`, `diff`).
- Modelo de datos completo: `RepoIndex`, `DocMap`, `ChangeSet`, `DocPatch`.
- Schema del archivo `gendocs.config.json`.
- Estados y eventos del job (formato JSON, persistencia local en archivos).
- Pruebas contra 3 repos reales.

**No incluye (queda para fases siguientes):**

- GitHub App / webhooks.
- Multi-tenant, auth, DB.
- Frontend / dashboard.
- Cola de jobs concurrente.
- Embeddings / vector store.
- Billing.

---

## 3. Glosario

| Término         | Definición                                                                           |
| --------------- | ------------------------------------------------------------------------------------ |
| **Repo target** | El repositorio del cliente que recibe la doc. En Fase 0, un path local.              |
| **Doc**         | Archivos `.md` dentro del directorio `output.dir` (default `docs/`) del repo target. |
| **Job**         | Una corrida completa del CLI: clonar/leer → indexar → planear → generar → escribir.  |
| **DocMap**      | La relación código→doc: qué archivos de doc dependen de qué archivos de código.      |
| **ChangeSet**   | El delta entre dos commits + las docs afectadas que se derivan de ese delta.         |
| **DocPatch**    | La salida del job: qué archivos `.md` se crean, editan o borran y por qué.           |

---

## 4. Comandos del CLI

```
gendocs init <repo-path> [--config <path>]
  Genera la doc inicial completa del repo. Si no existe gendocs.config.json,
  arranca con defaults y lo crea. Output: directorio docs/ poblado.

gendocs update <repo-path> --from <sha> --to <sha>
  Detecta cambios entre los dos commits, decide qué doc tocar, escribe los
  cambios. Output: docs/ actualizado + un DocPatch en .gendocs/last-patch.json.

gendocs diff <repo-path> --from <sha> --to <sha> [--dry-run]
  Como update pero sin escribir. Solo imprime el ChangeSet y el DocPatch
  planeado. Sirve para debuggear y para tests.

gendocs config validate [--config <path>]
  Valida el gendocs.config.json contra el schema. Falla con errores claros.
```

Todos los comandos imprimen `JobEvent`s a stdout en formato JSONL si se pasa
`--json`, o human-readable por default.

---

## 5. Modelo de datos

Tipos canónicos en TypeScript. Estos son los contratos que el frontend (fases
posteriores) consume directamente o a través de la API.

### 5.1. RepoIndex

Snapshot del repo después de leerlo. Se persiste en `.gendocs/index.json`.

```ts
type RepoIndex = {
  repoId: string; // hash estable del path/URL del repo
  commitSha: string; // SHA del commit indexado
  generatedAt: string; // ISO 8601
  config: GendocsConfig;
  files: IndexedFile[];
  symbols: Symbol[]; // opcional en Fase 0; vacío si no se extrae
};

type IndexedFile = {
  path: string; // relativo al repo root, con /
  language: string; // 'ts' | 'tsx' | 'js' | 'py' | 'go' | 'md' | ...
  hash: string; // sha256 del contenido
  size: number; // bytes
  exports?: string[]; // top-level exports si el lenguaje lo permite
};

type Symbol = {
  name: string;
  kind: "function" | "class" | "type" | "interface" | "const" | "enum";
  file: string;
  line: number;
  exported: boolean;
};
```

### 5.2. DocMap

La relación código→doc. Se deriva leyendo el frontmatter de cada `.md` en
`output.dir` — el frontmatter es la fuente de verdad, el DocMap es el índice
en memoria.

```ts
type DocMap = {
  generatedAt: string;
  entries: DocEntry[];
};

type DocEntry = {
  docPath: string; // 'docs/auth/sessions.md'
  title: string;
  description?: string;
  source: string[]; // globs: ['src/auth/**', 'src/lib/jwt.ts']
  generated: boolean; // false si el .md fue escrito a mano y se respeta
  lastSync?: {
    sourceCommit: string; // SHA del último commit que disparó update
    docHash: string; // hash del .md al momento de la última escritura
  };
};
```

**Frontmatter esperado en cada `.md` generado:**

```yaml
---
title: "Sessions and JWT handling"
source:
  - "src/auth/**"
  - "src/lib/jwt.ts"
generated: true
lastSync:
  sourceCommit: "a1b2c3d"
  docHash: "sha256:..."
---
```

### 5.3. ChangeSet

Lo que cambió entre dos commits + las docs que probablemente haya que tocar.

```ts
type ChangeSet = {
  fromSha: string;
  toSha: string;
  fileChanges: FileChange[];
  affectedDocs: AffectedDoc[]; // cruce de fileChanges con DocMap
};

type FileChange = {
  path: string;
  changeKind: "added" | "modified" | "deleted" | "renamed";
  oldPath?: string; // solo si renamed
  diff: string; // unified diff
  significance?: Significance; // poblado por el step "planning"
};

type Significance = "cosmetic" | "minor" | "significant";

type AffectedDoc = {
  docPath: string;
  triggerFiles: string[]; // archivos de código que la afectan
  action: "update" | "create" | "delete" | "review";
  reason: string; // texto humano: por qué se considera afectada
};
```

### 5.4. DocPatch

La salida final del job. Se persiste en `.gendocs/last-patch.json` y, en fases
posteriores, se traduce a un PR de GitHub.

```ts
type DocPatch = {
  jobId: string;
  fromSha: string;
  toSha: string;
  summary: string; // 1-3 frases, va en la descripción del PR
  changes: DocChange[];
  metadata: {
    tokensUsed: number;
    durationMs: number;
    model: string;
    cost?: number; // estimado en USD si se calcula
  };
};

type DocChange = {
  docPath: string;
  kind: "create" | "update" | "delete";
  before?: string; // null si create
  after?: string; // null si delete
  rationale: string; // por qué cambió este archivo en concreto
};
```

---

## 6. Estados y eventos del job

Cada job atraviesa una secuencia fija de pasos. Cada paso emite eventos.

```
queued → cloning → indexing → mapping → diffing → planning → generating → writing → done
                                                                                    ↘ failed
```

| Paso         | Qué hace                                                            | Outputs                 |
| ------------ | ------------------------------------------------------------------- | ----------------------- |
| `cloning`    | Asegura que el repo está local en el SHA pedido.                    | —                       |
| `indexing`   | Construye `RepoIndex`.                                              | `RepoIndex` persistido. |
| `mapping`    | Lee frontmatter de docs existentes, arma `DocMap`.                  | `DocMap` en memoria.    |
| `diffing`    | Calcula `FileChange[]` entre `fromSha` y `toSha`. Solo `update`.    | Lista de cambios.       |
| `planning`   | Cruza cambios con `DocMap`, evalúa significancia, arma `ChangeSet`. | `ChangeSet` completo.   |
| `generating` | Llama al LLM por cada `AffectedDoc`, produce `DocChange[]`.         | `DocPatch`.             |
| `writing`    | Escribe los cambios al filesystem.                                  | docs actualizados.      |

```ts
type JobEvent = {
  jobId: string;
  step: JobStep;
  status: "started" | "progress" | "completed" | "failed";
  timestamp: string;
  message?: string;
  data?: unknown; // payload específico del paso
  error?: { code: string; message: string; stack?: string };
};

type JobStep =
  | "queued"
  | "cloning"
  | "indexing"
  | "mapping"
  | "diffing"
  | "planning"
  | "generating"
  | "writing"
  | "done"
  | "failed";
```

`init` salta `diffing` y `planning` (genera todo desde cero).

---

## 7. Configuración del cliente

Archivo `gendocs.config.json` en la root del repo target.

```ts
type GendocsConfig = {
  version: 1;
  output: {
    dir: string; // default: 'docs'
    style?: "concise" | "detailed"; // default: 'detailed'
  };
  include: string[]; // globs a indexar (default: ['src/**', 'app/**', 'lib/**'])
  exclude: string[]; // globs a ignorar (default: ['**/node_modules/**', '**/.next/**', '**/dist/**'])
  language: "es" | "en"; // default: 'en'
  pr: {
    strategy: "rolling" | "per-merge"; // default: 'rolling'
    branchName?: string; // default: 'gendocs/auto-update'
    targetBranch?: string; // default: 'main'
  };
  model?: {
    provider: "anthropic";
    name: string; // default: 'claude-sonnet-4-6'
  };
};
```

Validación con un JSON schema generado del tipo. `gendocs config validate`
falla con mensajes de error específicos por campo.

---

## 8. Outputs visibles al usuario

### 8.1. Descripción del PR (Fase 1+)

```markdown
## 📚 Doc update — auto-generated

{summary}

### Changes

| Doc                   | Action  | Why                                    |
| --------------------- | ------- | -------------------------------------- |
| docs/auth/sessions.md | updated | changes in src/auth/sessions.ts        |
| docs/api/users.md     | created | new endpoint in src/api/users/route.ts |

<details>
<summary>Source files that triggered this update (3)</summary>

- src/auth/sessions.ts
- src/api/users/route.ts
- src/lib/jwt.ts
</details>

---

_Generated by gendocs from {fromSha}..{toSha} · {tokensUsed} tokens · {duration}_
```

### 8.2. Output del CLI (Fase 0)

`stdout` legible por default, `--json` emite `JobEvent`s en JSONL.
`stderr` solo para errores. Exit code 0 = ok, 1 = error de uso, 2 = error
ejecutando el job.

---

## 9. Decisiones — cerradas y abiertas

### 9.1. Cerradas (defaults configurables)

| Decisión           | Valor por default                    | Razón                                                                      |
| ------------------ | ------------------------------------ | -------------------------------------------------------------------------- |
| Mapeo código→doc   | Frontmatter `source: [globs]`        | Debuggable, sin pipeline de embeddings, el cliente ve la regla.            |
| Estrategia de PR   | `rolling` (1 branch siempre abierto) | Evita ruido de PRs en repos activos.                                       |
| Trigger            | `push` a default branch              | Más simple que `pull_request`; `pr.opened` queda para Fase 2 como premium. |
| Modelo default     | `claude-sonnet-4-6`                  | Buen balance calidad/costo. Opus para repos grandes.                       |
| Idioma default     | `en`                                 | Audiencia inicial global.                                                  |
| Persistencia local | `.gendocs/` en el repo               | Sin DB, sin servicio. Rebuilds reproducibles.                              |

### 9.2. Abiertas — Fase 0 las cierra

| Pregunta                                         | Por qué importa                                                   | Cómo se resuelve                                                                                                                              |
| ------------------------------------------------ | ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| ¿Cómo se decide la `Significance` de un cambio?  | Cambios cosméticos no deberían disparar regeneración.             | Probar 2 enfoques: heurístico (líneas tocadas, archivo, tipo de cambio) vs. LLM call corta. Comparar costo/precisión.                         |
| ¿Cuánto contexto se pasa al LLM en `generating`? | Pasar el repo entero es caro; pasar solo el diff pierde contexto. | Probar 3 niveles: solo archivos cambiados / archivos cambiados + sus dependencias / capítulo de doc + archivos linkeados.                     |
| ¿Indexamos `Symbol`s o solo `IndexedFile`s?      | Símbolos mejoran calidad pero suman complejidad.                  | Empezar sin símbolos, agregarlos solo si la calidad del output lo pide.                                                                       |
| ¿Qué hacemos con `.md` sin frontmatter?          | Pueden ser docs escritas a mano o legacy.                         | Default: ignorar (no las tocamos). Comando `gendocs adopt` después que sugiere frontmatter, queda para Fase 1.                                |
| ¿Cómo se representan dependencias entre docs?    | Cambiar un símbolo puede afectar varias docs.                     | En Fase 0 cada doc se procesa independiente. Si los tests muestran inconsistencias entre docs, agregar paso de "consistency review" al final. |

---

## 10. Repos de prueba

Tres repos open-source, ejecución manual del CLI, evaluación cualitativa del
output.

| Repo                                     | Tamaño | Por qué                                           |
| ---------------------------------------- | ------ | ------------------------------------------------- |
| Uno chico (lib utilitaria, ~20 archivos) | XS     | Caso ideal, baseline de calidad.                  |
| Uno mediano (Next.js app real)           | M      | Caso target, similar a clientes esperados.        |
| Uno con código feo / legacy              | L      | Stress test: ¿el modelo se rompe o produce ruido? |

(Los nombres concretos se eligen al arrancar la implementación.)

**Criterio de aceptación de Fase 0:** sobre los 3 repos, el output del comando
`update` te parecería aceptable como PR si fueras el cliente. Sí o no, honesto.

---

## 11. Estructura del proyecto Fase 0

```
gendocs-cli/
├── package.json
├── tsconfig.json
├── src/
│   ├── cli.ts              # entrypoint, parsing de args
│   ├── commands/
│   │   ├── init.ts
│   │   ├── update.ts
│   │   ├── diff.ts
│   │   └── config-validate.ts
│   ├── steps/
│   │   ├── clone.ts
│   │   ├── index.ts        # construye RepoIndex
│   │   ├── map.ts          # construye DocMap
│   │   ├── diff.ts         # construye FileChange[]
│   │   ├── plan.ts         # construye ChangeSet
│   │   ├── generate.ts     # LLM calls, produce DocPatch
│   │   └── write.ts
│   ├── types/
│   │   ├── repo-index.ts
│   │   ├── doc-map.ts
│   │   ├── change-set.ts
│   │   ├── doc-patch.ts
│   │   ├── config.ts
│   │   └── job-event.ts
│   ├── llm/
│   │   ├── client.ts       # wrapper Anthropic SDK con prompt caching
│   │   └── prompts.ts
│   └── lib/
│       ├── git.ts          # simple-git wrapper
│       ├── globs.ts
│       └── frontmatter.ts
└── tests/
    └── fixtures/           # repos chicos para tests determinísticos
```

---

## 12. Próximos pasos

Una vez aceptada esta spec, el orden de implementación es:

1. Tipos (`src/types/*`) — los contratos primero.
2. `index` step (lectura del repo) — base para todo lo demás.
3. `map` step (lectura de frontmatter de docs).
4. Comando `init` end-to-end con prompts iniciales.
5. `diff` y `plan` steps.
6. Comando `update` end-to-end.
7. Pruebas contra los 3 repos. Iterar prompts según resultados.
