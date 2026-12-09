# Skills del proyecto

| Skill | Cuándo usarla | Origen |
|---|---|---|
| [find-skills](find-skills/SKILL.md) | El leader busca una capacidad concreta con el catálogo o con `npx skills find`. La instalación de una skill elegida tiene alcance de proyecto. | [Vercel, revisión 57217cf](https://github.com/vercel-labs/skills/tree/57217cf86ba38148a57af9e90d14a4c049558330/skills/find-skills) · [MIT](find-skills/LICENSE) |
| [systematic-debugging](systematic-debugging/SKILL.md) | El implementer reproduce un fallo inesperado, reúne evidencia y comprueba su hipótesis. El TDD y la entrega siguen `docs/verification.md`. | [Superpowers, revisión 22f0b46](https://github.com/obra/superpowers/tree/22f0b463e7a5e579904dd6211a520321035526f7/skills/systematic-debugging) · [MIT](systematic-debugging/LICENSE) |
| [docs-readme-sync](docs-readme-sync/SKILL.md) | Sincronizar los mapas de README.md y AGENTS.md cuando cambia una ruta del harness. | Harness SDD |
| [impeccable](impeccable/SKILL.md) | Diagnóstico y mejora de la UI del tablero: `audit`, `critique`, `extract`, `polish` y `harden`, en modo **Operate** (consola operativa). Refinar conserva el look aprobado en #20; un rediseño exige feature y spec. Sin `impeccable login` (con sesión sube los reportes a su servicio) y sin `hooks on` salvo decisión humana. El binario se descarga de los releases de GitHub del autor en el primer uso y se verifica con `scripts/engine-checksums.txt`. Su estado local (`.impeccable/`) está en `.gitignore`. | [pbakaus/impeccable, revisión 446a8aa](https://github.com/pbakaus/impeccable/tree/446a8aa66ce04ca9cfc5290c8b6352507cb57942/.agents/skills/impeccable) · [Apache-2.0](impeccable/LICENSE) · [NOTICE](impeccable/NOTICE.md) |
| [tailwind-design-system](tailwind-design-system/SKILL.md) | Design system con Tailwind v4: tokens en `@theme`, escalas de espaciado y tipografía, variantes de componente y modo oscuro. Se conservan los colores de `apps/web/src/app.css` (no se migran a OKLCH sin spec). | [wshobson/agents, revisión 31c8c6b](https://github.com/wshobson/agents/tree/31c8c6b062bfdd68486c5af0792d050ea0157213/plugins/frontend-mobile-development/skills/tailwind-design-system) · [MIT](tailwind-design-system/LICENSE) |
| [svelte-core-bestpractices](svelte-core-bestpractices/SKILL.md) | El implementer escribe o analiza componentes `.svelte` y módulos `.svelte.ts` con Svelte 5: runes, eventos, snippets y estilos. | [sveltejs/ai-tools, revisión 5c3ad9b](https://github.com/sveltejs/ai-tools/tree/5c3ad9bac30f332e3e539d0a36a2c7822c44def2/tools/skills/svelte-core-bestpractices) · [MIT](svelte-core-bestpractices/LICENSE) |

Las tres últimas se instalaron con `pnpm dlx skills add <repo> -s <skill> -a claude-code --copy -y`
(el `npx` que sugiere `find-skills` falla aquí por el `devEngines` de pnpm). `skills-lock.json`
fija su commit y su hash; `pnpm dlx skills install` las restaura.

### Memoria opcional con Claude-Mem

Si quieres recuperar investigaciones de sesiones anteriores, puedes instalar
Claude-Mem por separado para tu agente siguiendo su [guía de instalación](https://docs.claude-mem.ai/installation).
Es un complemento voluntario. La plantilla funciona por sí sola y las decisiones
aprobadas siguen en `specs/`, con el estado compartido en `feature_list.json` y `progress/`.

## Skills propias

> Claude Code descubre skills en `.claude/skills/<nombre>/SKILL.md`,
> **un solo nivel de profundidad**. Carpetas anidadas por categoría
> (`.claude/skills/<categoria>/<nombre>/SKILL.md`) NO se auto-detectan —
> es una limitación conocida y todavía abierta del propio Claude Code
> (anthropics/claude-code#28266, #40640), no un bug de esta plantilla.

## Convención: nombre plano con prefijo de track

En vez de anidar en subcarpetas, cada skill vive directo bajo `skills/` y
codifica su categoría ("track") como prefijo del nombre de carpeta:

```
.claude/skills/
  docs-readme-sync/SKILL.md
  security-audit/SKILL.md
  security-threat-model/SKILL.md
  frontend-a11y-check/SKILL.md
  git-ops-commit-msg/SKILL.md
```

Para skills propias usa `<track>-<skill-name>/SKILL.md`. Las skills
importadas conservan su nombre de origen.

## Tracks sugeridos

Punto de partida, no obligatorio — edítalo según las skills reales del
proyecto:

| Track | Prefijo | Para qué |
|---|---|---|
| agent-llm | `agent-llm-` | patrones de prompting/uso de Claude propios del proyecto |
| debug | `debug-` | triage y reproducción de bugs |
| security | `security-` | auditoría y modelado de amenazas |
| frontend | `frontend-` | React/UI y accesibilidad |
| testing | `testing-` | convenciones de test del stack elegido |
| refactor | `refactor-` | reescrituras seguras |
| docs | `docs-` | READMEs, changelogs, sincronía de docs |
| data | `data-` | consultas y transformaciones de datos |
| git-ops | `git-ops-` | mensajes de commit, PRs, rebases |

## Cómo añadir una skill nueva

1. Crea `.claude/skills/<track>-<nombre>/SKILL.md`.
2. Frontmatter mínimo:
   ```yaml
   ---
   name: <track>-<nombre>
   description: <una frase — qué hace y cuándo usarla; Claude Code la usa para decidir si aplica>
   ---
   ```
3. Verifica que quedó a un solo nivel: `find .claude/skills -mindepth 3 -name SKILL.md` debe salir vacío.

## Si la skill genera estado o cache local

Algunas skills crean su propia carpeta de estado o cache en la raíz del
proyecto para guardar configuración, logs, o resultados intermedios (por
ejemplo, una skill de diseño de UI que guarda un historial de revisiones).
Esa carpeta es tooling local, no contenido del proyecto:

1. Al instalar una skill así, añade su carpeta a `.gitignore` **en el mismo
   commit** que instala la skill — no lo dejes para después.
2. Si ya se commiteó por accidente: `git rm -r --cached <carpeta>`, añádela
   a `.gitignore`, commitea ambos cambios juntos.
3. Si no estás seguro de si una skill genera este tipo de carpeta, revisa su
   `SKILL.md` o su documentación antes de la primera vez que la uses.
