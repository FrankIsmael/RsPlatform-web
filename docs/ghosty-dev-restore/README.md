# Restaurar el flujo completo de ghosty-dev

Instantánea tomada el 2026-11-26, antes de pasar a hooks locales y CI mínimo.

- Código: tag `ghosty-dev-full-2026-11-26` (último `main` con el flujo completo).
- Restaurar archivos: `git checkout ghosty-dev-full-2026-11-26 -- .github AGENTS.md` y abrir un PR a `main`.
- `main-protection.json`: protección de rama de `main` en esa fecha. No había checks requeridos (`contexts: []`); `ghosty-dev/evidencia` no era obligatorio en GitHub.
- `workflows.txt`: workflows del repo. Al guardarlo ya estaban desactivados a mano para cortar el gasto; antes estaban activos. Volver a activarlos con `gh workflow enable <nombre>`.
- `secrets.txt`: nombres de los secretos del repo (sin valores). No borrar `API_REPO_TOKEN` (web) mientras el flujo esté en pausa.
- `rulesets.json` / `ruleset-main.json` (API): ruleset «Main branch protection», desactivado; incluye la revisión de Copilot.
