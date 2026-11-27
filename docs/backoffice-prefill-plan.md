# Backoffice: menos captura manual

Objetivo: que el admin cargue inventario y fuentes sin escribir campo por campo. Métrica piloto: minutos de captura por fuente y por lote de inventario (medir antes y después).

## Hecho

1. **Importar CSV/Excel desde el backoffice.** Se reutiliza `components/panel/csv-import.tsx` (vista previa → confirmar). El API ya permite OPERATOR y ADMIN en `/ingestion`. Sustituye la captura manual de publicaciones.

2. **Sugerencias en el formulario de fuente.** `integration_type`, `robots_status`, `frequency` y `rate_limits` son texto libre en el API (no hay enums). El formulario ofrece `<datalist>` con los valores ya usados en otras fuentes; no fuerza ninguna lista. `GET /sources` ya devuelve estos campos; el web los mapea en `SourceTerms` (`lib/api/backoffice-remote.ts`). No hizo falta cambiar el API.
3. **Copiar términos de una fuente existente.** Un selector reemplaza en el formulario los términos de uso (enlace, robots, rutas, frecuencia, límites, campos, licencia, proceso de retiro). No copia nombre, canal, dueño, contacto ni notas.

## Pendiente

- Revisar en navegador con una fuente real: las sugerencias y la copia solo se probaron con pruebas de unidad.

## Fuera del MVP

- WhatsApp y texto libre con extracción automática: IA asistiva (PRD §6.11, post-MVP). Cuando llegue, los campos extraídos se muestran como «Esto entendimos» y el usuario los confirma antes de guardar.

## Criterios

- Ningún campo nuevo inventa un valor: lo no provisto queda «No proporcionado».
- Las sugerencias y la copia nunca publican nada: la fuente sigue naciendo en revisión.
