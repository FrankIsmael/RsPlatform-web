# 🏭 Plataforma Inmobiliaria Industrial, Comercial y Terrenos — PRD (MVP)

> **Fuente:** «Planteamiento — Plataforma inmobiliaria industrial, comercial y terrenos» (plan interno, basado en Doc. 01 *Concepto y definición del producto* y Doc. 02 *Diseño de experiencia y terminología*, más decisiones de Tami del 20 nov 2026).
> **Reemplaza** al PRD anterior «Real Estate Community Platform» (referrals + comisiones). Ver §15 *Cambios vs. PRD anterior*.
>
> **Fuente de verdad:** el Planteamiento. Si este PRD, el plan, un issue o un AGENTS.md lo contradicen, manda el Planteamiento. Un pendiente que no sirve a lo que el Planteamiento pide para el MVP (§5 de este PRD) no es prioridad.
>
> Marcas usadas: **[V]** verificado (está en los docs o es decisión de Tami) · **[P]** propuesta (discutible) · **[?]** por confirmar (no presentar como hecho).

---

## 1. Overview

Buscador y agregador especializado en inmuebles **industriales, comerciales, terrenos y oficinas** que:

* consolida inventario de múltiples fuentes **permitidas**, lo normaliza y lo deduplica;
* permite describir un **requerimiento** con fricción mínima;
* sugiere **coincidencias explicables**;
* convierte el interés en **oportunidades (leads)** con seguimiento hasta el cierre. **[V]**

**Criterio de éxito:** que cierre operaciones — una oportunidad avanza a respuesta → visita → propuesta → cierre. Más anuncios no es éxito. **[V]**

**Base competitiva:** datos trazables = inventario + demanda + calidad + respuesta. Todo dato debe poder responder: de dónde vino, cuándo se obtuvo, quién lo confirmó, con qué permiso se usa y qué confianza tiene. **[V]**

| Sí es | No es |
|---|---|
| Agregador con base propia normalizada, con procedencia, permisos y calidad | Directorio de enlaces ni copia visual de otros portales |
| Motor estructurado de captura de demanda | Formulario largo que exige registro antes de dar valor |
| Matching + seguimiento hasta la oportunidad | Clasificados donde nadie responde |
| Puede evolucionar a marketplace / inteligencia de mercado | ERP inmobiliario masivo ni apropiación de fotos/textos/contactos de terceros |

---

## 2. Alcance

**Entra [V]:** industrial, comercial (locales, centros comerciales, edificios), terrenos, oficinas (como tipo comercial).
**Fuera [V]:** casas, departamentos, todo lo residencial. Si una fuente trae residencial mezclado, **se filtra en la ingesta** y no entra al catálogo.

**Fuera del MVP [V]:** cobertura nacional exhaustiva, «todos los portales» sin permiso, valuaciones automáticas, CRM empresarial completo, pagos/contratos/firmas, app nativa, chat interno, recomendaciones IA opacas, SEO masivo.

**No se programa en el MVP [P] (Planteamiento §9.4):** app móvil nativa; chat interno; automatización multicanal; recomendaciones con IA; valuaciones automáticas; pagos, contratos y firmas; paneles completos por rol; motor de búsqueda dedicado; colas e infraestructura de «escala»; indexación SEO masiva; integraciones con CRMs de terceros (salvo una exportación simple Excel/CSV).

---

## 3. Usuarios y roles

| Rol (sistema) | Quién | Promesa |
|---|---|---|
| `SEEKER` | Comprador, inquilino, logística / expansión | Opciones que realmente puedan funcionar |
| `CORPORATE` | Equipo de empresa con requerimientos privados | Comparar ubicaciones y justificar decisión |
| `BROKER` | Broker que vive de cerrar | Inventario y trabajo convertidos en operaciones |
| `OWNER` | Propietario, arrendador, desarrollador | Demanda entendida y oportunidades relevantes |
| `OPERATOR` | Backoffice interno (humano en el circuito) | Revisa fuentes, duplicados, disponibilidad, retiros |
| `ADMIN` | Administración | Usuarios, permisos, auditoría |

Explorar **no requiere cuenta**. Se piden datos solo ante una acción con valor: guardar alerta, recibir comparación, solicitar visita o contacto. **[V]**

---

## 4. Conceptos núcleo (glosario — usar estas palabras con este significado)

| Término | Definición | Entidad |
|---|---|---|
| Activo / propiedad | Inmueble físico; identidad propia aunque aparezca en varias publicaciones | `Asset` |
| Publicación (listing) | Oferta específica de un broker, propietario, portal o socio | `Listing` |
| Fuente | Sitio, portal, feed, API, CRM, persona o socio del que se origina un dato | `Source` |
| Araña / rastreo | Proceso que visita páginas **permitidas**. Rastrear ≠ permiso para reutilizar | `SourceRun` |
| Ingesta | Incorporar información desde fuentes estructuradas o archivos | `IngestionJob` |
| Normalización | Unidades, moneda, operación, ubicación y terminología al esquema interno | — |
| Deduplicación | Detectar y vincular publicaciones que probablemente son el mismo activo | `DuplicateCandidate` |
| Procedencia | Origen de un dato con fecha, método y permiso | campos `source_id`, `captured_at`, `method` |
| Frescura | Qué tan reciente es la última actualización o confirmación | `AvailabilityStatus` + `last_confirmed_at` |
| Requerimiento | Necesidad estructurada de compra, renta o expansión | `Requirement` |
| Coincidencia (match) | Relación requerimiento ↔ activo/publicación compatible | `Match` |
| Lead / oportunidad | Intención comercial que requiere atención y seguimiento | `Lead` |
| Lista corta | Opciones que una persona/equipo considera viables | `Shortlist` |
| Humano en el circuito | Revisión humana donde el algoritmo puede equivocarse | colas de `OPERATOR` |

**Regla estructural [V]:** `Asset` y `Listing` son entidades separadas. Una nave con 4 publicaciones de 4 brokers = **1 activo** con 4 publicaciones vinculadas, con procedencia y diferencias visibles.

---

## 5. Módulos del MVP

Los docs marcan 11 módulos como esenciales; la propuesta **[P]** recorta a 5 esenciales reales y el resto manual/recortado.

| # | Módulo | Prioridad MVP |
|---|---|---|
| 1 | Catálogo activo/publicación/fuente con procedencia y frescura | **Esencial** |
| 2 | Ingesta limitada: importador Excel/CSV con vista previa y errores + formulario directo | **Esencial** (solo fuentes piloto) |
| 3 | Búsqueda, resultados y ficha con fuente y fecha | **Esencial** |
| 4 | Requerimiento progresivo (8 pasos) y su registro privado | **Esencial** |
| 5 | Leads con estados, trazabilidad y backoffice mínimo | **Esencial** |
| 6 | Matching por reglas con explicación y veredicto | Básico |
| 7 | Confirmación de disponibilidad en un clic (link sin cuenta) | Básico |
| 8 | Registro de fuentes (ficha + permiso) | Esencial desde día 1 (puede ser solo backoffice) |
| 9 | Deduplicación: propone; humano decide dudosos | Básico |
| 10 | Portal broker/propietario | Mínimo: ver coincidencias y confirmar disponibilidad |
| 11 | Inteligencia / analítica avanzada | **Fase posterior** |

**Se construye primero, en este orden [P] (Planteamiento §9.4):**

1. Modelo activo/publicación/fuente con procedencia y frescura.
2. Carga y limpieza de inventario piloto (importador Excel/CSV con vista previa y errores).
3. Búsqueda, resultados y ficha con fuente y fecha.
4. Requerimiento en pasos y su registro privado.
5. Matching por reglas con explicación y veredicto.
6. Lead con estados y confirmación de disponibilidad en un clic.

Todo lo demás espera. Además, desde el primer endpoint público: los eventos de §10 y las 5 cifras semanales de §11 («si un evento no se registra desde el inicio, después no se puede reconstruir la historia»).

**Se deja manual al inicio (humano en el circuito) [P]:** revisión de duplicados dudosos; limpieza de PDFs y correos de brokers; confirmación telefónica o por WhatsApp de las fichas que reciben contacto; calificación de los primeros leads; corrección de datos reportados; reclamos y retiros. El backoffice del MVP es una lista de trabajo ordenada para una persona, no un sistema de automatización.

**La prueba del programador único [P]:** si una función no está en la lista «se construye primero» y nadie puede decir qué métrica del piloto mueve, no entra al MVP. Cada función nueva entra con nombre, la métrica que debe mover y el trabajo manual que reemplaza.

**MVP listo cuando:** inventario piloto real cargado; búsqueda + ficha + requerimiento + lead funcionando en móvil; confirmación en un clic operando; y las 5 cifras semanales medibles. La prueba de aceptación son las tres tareas de Tami en su teléfono: buscar una nave por zona y m², crear un requerimiento completo y confirmar la disponibilidad de una ficha desde el enlace de un clic.

---

## 6. Requisitos funcionales

### 6.1 Fuentes (`Source`)

Orden de preferencia de canales **[V]**:

1. APIs y feeds XML/CSV (contrato/licencia)
2. Alianzas con portales, CRMs, redes (acuerdo escrito)
3. Envío directo broker/propietario (formulario, captura manual, Excel/CSV) — con confirmación de facultad y licencia sobre materiales
4. Importación asistida de PDF/correo/Excel entregados legítimamente — validar antes de publicar
5. Datos abiertos (contexto geográfico) — verificar licencia
6. Araña/crawler — **último**, solo donde el uso esté permitido y documentado

Ficha de fuente: responsable/contacto, tipo de integración, permiso revisado, términos, estado robots.txt, rutas autorizadas, frecuencia, límites, campos y medios permitidos, proceso de retiro, fecha de revisión. **Sin ficha aprobada no hay ingesta.**

Estados: `IN_REVIEW → APPROVED → PAUSED → BLOCKED/RETIRED`. Una fuente `IN_REVIEW` **no alimenta el catálogo público**.

Reglas no negociables de la araña **[V]**: no evadir CAPTCHAs/auth/bloqueos/rate limits; no republicar fotos/descripciones/bases sin licencia; robots.txt no autoriza reutilización por sí solo; cada ficha atribuye y enlaza a la fuente; si un dominio no permite el uso → enlazar, excluir o buscar acuerdo; nunca forzar.

### 6.2 Pipeline de ingesta

`Registro de fuente → Descubrimiento → Extracción (solo campos permitidos) → Normalización → Validación → Deduplicación → Actualización (historial) → Retiro`.

* Se guarda registro de fuente y fecha de captura; contenido bruto con retención limitada.
* Validación detecta valores imposibles, faltantes, coordenadas dudosas, contradicciones. **Nunca se infiere un dato técnico sin evidencia.**
* Que una publicación siga en línea no significa que siga disponible.

### 6.3 Catálogo: atributos por tipo

Campos ausentes en la fuente → «No proporcionado» / «Por confirmar». La IA puede extraer de un PDF, **no puede completar por suposición** (en especial uso de suelo, niveles, capacidad eléctrica). **[V]**

**Comunes:** tipo, operación (renta, venta, BTS, subarrendamiento), ubicación (dirección aprox., coordenadas, corredor), superficie, precio + moneda, mantenimiento, disponibilidad, fecha de confirmación.

**Industrial [V]:** superficie terreno/construida/rentable, expansión; altura libre, andenes, rampas, patio de maniobras, carga de piso; capacidad eléctrica, agua, gas, drenaje, telecom, protección contra incendios; acceso tráiler, restricciones de tránsito, estacionamiento, oficinas; uso de suelo reportado, permisos, fecha disponibilidad, adecuaciones; precio, mantenimiento, impuestos/cargos, depósito, gracia, aumentos.

**Comercial [V]:** subtipo (local, centro comercial, edificio, terreno), superficie, frente; visibilidad, posición en centro, acceso, estacionamiento; afluencia solo con fuente verificable; anclas/giros cercanos; restricciones de giro, horarios, reglamento; renta, mantenimiento, guante/traspaso, depósito, gracia, plazo, aumentos; adecuaciones (extracción, gas, carga/descarga, anuncios, terraza, drive-thru).

**Terrenos [P][?]:** superficie, frente/fondo, precio total y por m², corredor, geometría/polígono, uso de suelo y potencial (niveles, COS/CUS) solo si la fuente lo documenta, servicios con evidencia, régimen/situación documental como «reportado, sin verificar».

**Oficinas [P][?]:** superficie rentable y por planta, renta, mantenimiento, piso, estacionamiento, elevadores, estado de entrega (obra gris / acondicionada / amueblada), uso permitido, horarios y servicios.

> Implementación sugerida: columnas comunes tipadas + `attributes JSONB` validado por esquema por tipo; cada atributo con `{ value, status: PROVIDED|NOT_PROVIDED|TO_CONFIRM, source_id }`.

### 6.4 Búsqueda y ficha

* Inicio: «¿Qué tipo de propiedad necesitas?», selector Renta/Compra y Comercial/Industrial/Terreno/Oficina, ubicación con autocompletado, ruta «Describe lo que necesitas».
* Resultados: chips removibles; orden por relevancia/precio/superficie/actualización; **lista por defecto en móvil**, mapa secundario; filtros dinámicos por tipo. Tarjeta: tipo/operación, zona, precio, superficie, 3–4 atributos decisivos, **fuente y última actualización**.
* Ficha: precio y ubicación primero; disponibilidad con fecha sin afirmar de más; atributos agrupados; galería solo con imágenes propias/licenciadas (si no, enlace a fuente); fuente y atribución; «Reportar error»; **un solo CTA dominante**; similares y comparación.
* Ficha compartible de una sola liga (WhatsApp) **[P]**.
* Sin SEO al lanzamiento: fichas y resultados se indexan solo cuando una ficha puede sostener públicamente lo que afirma (permiso de exhibición y frescura probada por fuente). **[P]**

### 6.5 Requerimientos (`Requirement`)

8 pasos **[V]**: 1 Tipo · 2 Zona · 3 Superficie · 4 Presupuesto · 5 Esenciales vs deseables · 6 Tiempos · 7 Contacto (correo/WhatsApp, nombre mínimo) · 8 Privacidad (consentimiento, opción confidencial).

* Búsqueda rápida: basta tipo + zona + superficie. Siempre permitir «Todavía no lo sé» / «Por determinar».
* Una pregunta por bloque, progreso visible, explicar por qué se pide cada dato, confirmación clara.
* Requerimientos corporativos **privados por defecto**, acceso por roles, registro de acceso, **nunca indexados**.

Estados: `DRAFT → CAPTURED → QUALIFYING → ACTIVE → MATCHED → VISITS_NEGOTIATION → CLOSED | CANCELLED`.

### 6.6 Matching (`Match`)

* **Restricciones duras** excluyen o marcan; **preferencias** solo ordenan.
* Cada coincidencia explica: qué cumple (confirmado), qué es desconocido, qué no cumple. Formato «Cumple 4 de 5 criterios obligatorios» — **nunca «95 %» sin explicación**.
* MVP = reglas transparentes + ponderaciones configurables. ML solo con datos suficientes.
* Veredicto obligatorio al rechazar **[P]**: precio, zona, superficie, atributo faltante, ya no busca, dato incorrecto.
* Alertas por canal/frecuencia elegidos, con baja clara; alertas de **cambio** (baja de precio, cambio de disponibilidad, dato confirmado) **[P]**. Entran en la Fase 2 (Liquidez), no en la lista «se construye primero».

### 6.7 Leads (`Lead`)

Estados: `NEW → CONTACTED → QUALIFIED → VISIT → PROPOSAL → NEGOTIATION → WON | LOST | NOT_VIABLE`.

Trazabilidad obligatoria **[V]**: fuente, acción que lo generó, activo/publicación o requerimiento, **versión de la publicación**, finalidad, fecha, canal, responsable, estado, consentimiento. Es la base de la protección de la oportunidad y de la resolución de disputas de atribución.

### 6.8 Disponibilidad y frescura

Estados: `UNCONFIRMED → REPORTED → CONFIRMED_BY_ADVERTISER → ON_OFFER_RESERVED → LEASED_SOLD → UNKNOWN`.

* Nunca etiquetar «verificado»/«disponible» sin evidencia, fecha y responsable.
* Confirmación en un clic **[P]**: link firmado por WhatsApp/correo → «Sí / Ya no / Cambió el precio», actualiza ficha + historial sin cuenta.
* Semáforo de frescura **[P]**: verde (confirmado en plazo) / amarillo (reportado) / gris (sin confirmar). Plazo por tipo **[?]**. Resume, no sustituye fecha y responsable.

### 6.9 Publicaciones (`Listing`)

Estados: `DETECTED → INGESTED → VALIDATED → PUBLISHABLE | IN_REVIEW → UPDATED → EXPIRED | WITHDRAWN`.

Reclamo / corrección / solicitud de retiro por propietario, broker o fuente → se atiende y deja auditoría.

### 6.10 Backoffice (`OPERATOR`)

Lista de trabajo ordenada para una persona: fuentes en revisión, duplicados dudosos, errores de importación, confirmaciones pendientes de fichas con contacto, primeros leads a calificar, reportes de error, retiros.

### 6.11 IA asistiva — fase posterior, no entra al MVP [P]

El Planteamiento (§9.4) deja fuera del MVP las recomendaciones con IA y deja manual la limpieza de PDFs y correos. Cuando se habilite (texto libre → requerimiento, importación asistida de PDF/correo), aplican estas reglas:

1. La IA extrae; la persona confirma. Ningún dato extraído llega al catálogo o a un requerimiento activo sin confirmación humana.
2. Cada valor extraído guarda evidencia (fragmento de origen) y método `AI_EXTRACTED`; sin evidencia es `TO_CONFIRM`. Nunca completa uso de suelo, niveles, capacidad eléctrica u otro valor técnico que no esté literalmente en el documento.
3. La IA no ordena, puntúa ni recomienda propiedades; el matching es por reglas (§6.6).
4. Proveedor con términos de no-entrenamiento; mínimo de datos personales; prompts y salidas auditados.
5. Si la IA falla, el flujo sigue con el formulario manual.

---

## 7. Reglas de negocio (para AGENTS.md)

1. Solo industrial, comercial, terrenos, oficinas. Residencial se descarta en ingesta.
2. `Asset` ≠ `Listing`. El catálogo muestra 1 registro lógico por activo.
3. Ninguna fuente alimenta el catálogo público sin estado `APPROVED`.
4. Todo dato de catálogo guarda procedencia (`source_id`, `captured_at`, método).
5. Ningún valor técnico se infiere; faltante = `NOT_PROVIDED` / `TO_CONFIRM`.
6. Disponibilidad «confirmada» exige evidencia + fecha + responsable. Quién puede confirmar qué → **[?]** decisión #8.
7. Deduplicación automática **propone**; los casos dudosos los decide un humano.
8. Requerimientos corporativos privados por defecto; nunca indexados; acceso auditado.
9. Todo lead guarda origen completo; el origen no se sobrescribe.
10. Explorar no requiere cuenta.
11. Matching siempre explicado; sin porcentaje opaco.
12. Imágenes/textos de terceros solo con licencia; si no, enlace a la fuente.

---

## 8. Requisitos no funcionales

* **Móvil primero**: una mano, botones grandes, formularios cortos.
* **Accesibilidad**: contraste, foco visible, teclado, etiquetas; ningún estado solo por color.
* **Privacidad (México)**: aviso de privacidad, finalidades, consentimiento, derechos ARCO, cifrado, retención/eliminación, respuesta a incidentes. LFPDPPP (DOF 20-mar-2025) — **revisar con abogado** antes de encender fuentes o publicar aviso.
* **Auditoría**: accesos a requerimientos, cambios de disponibilidad, retiros, decisiones de dedup.
* **Arquitectura [P]**: monolito modular; PostgreSQL + **PostGIS**; búsqueda en Postgres (FTS + índices) al inicio; almacenamiento tipo S3; tareas programadas simples para conectores. Sin microservicios, sin motor de búsqueda dedicado, sin colas hasta que el volumen lo exija.
* **Comprar/integrar, no programar**: auth, mapas/geocoding, correo/WhatsApp (APIs oficiales), monitoreo, analítica, pagos (solo al primer cobro recurrente).

---

## 9. Experiencia y lenguaje

Principios **[V]**: valor primero/registro después · una decisión por paso · transparencia de datos · comparabilidad (mismas unidades/etiquetas/orden) · lenguaje de la persona («nave industrial», «bodega», «local comercial», «terreno», «Quiero que alguien me contacte»).

En UI pública **sí**: propiedad, publicación, requerimiento, coincidencia, «disponibilidad confirmada el…», fuente de la publicación, guardar búsqueda, solicitar contacto, «información por confirmar».
En UI pública **no**: activo, ID de publicación, puntuación sin explicar, «nulo», «campo faltante».

Microcopy: «Encuentra el espacio que tu operación necesita» · «Cuéntanos lo que necesitas. Solo te pediremos la información necesaria» · «Tu requerimiento puede permanecer privado y compartirse solo con las personas involucradas en atenderlo».

Sistema visual preliminar **[P]**: verde bosque `#315C43` (encabezados, nav, CTA) · verde lima `#A6CE39` (acentos/positivos, nunca texto chico) · marfil `#F3F0E7` (fondos) · arena `#D6B98C` · tinta `#24332B` (texto) · gris `#68756D` (secundario). Tipografía Inter / Source Sans 3. Validar contraste y marca antes de cerrar.

### Áreas

| Área | Contenido MVP |
|---|---|
| Pública | Inicio/búsqueda, resultados, mapa, fichas, guía de requerimiento, ayuda, aviso de privacidad |
| Cuenta de quien busca | Búsquedas guardadas, alertas, favoritos, requerimientos, solicitudes de contacto |
| Panel empresa | (recortado) requerimientos privados, coincidencias, lista corta comparable |
| Panel broker/propietario | (recortado) ver coincidencias, confirmar disponibilidad, leads asignados |
| Backoffice | Fuentes, ingesta, duplicados, disponibilidad, retiros, auditoría |

---

## 10. Analítica: eventos desde el día uno [V]

`search_submitted`, `result_viewed`, `property_viewed`, `requirement_started`, `requirement_completed`, `match_shown`, `match_saved`, `contact_requested`, `whatsapp_opened`, `visit_requested`, `lead_assigned`, `lead_contacted`, `availability_confirmed`, `listing_updated`, `source_paused`.

`listing_updated` = cambio de precio, estado o disponibilidad de la oferta. Mover una publicación a otra propiedad al deduplicar no lo emite.

## 11. KPIs

| Dimensión | Métrica |
|---|---|
| Cobertura | Activos/publicaciones por zona y tipo; % con precio, superficie y ubicación; fuentes activas |
| Calidad/frescura | Tasa de duplicados, campos críticos faltantes, días desde última verificación, disponibilidad confirmada |
| Demanda | Búsquedas, requerimientos, búsquedas sin resultados, campos más pedidos |
| Conversión | Visita → ficha → contacto; ficha → requerimiento; inicio → fin de flujo |
| Matching | Tiempo a primera coincidencia, aceptadas/rechazadas + motivos |
| Servicio | Tiempo a primera respuesta, % leads atendidos, visitas, avance por etapa |
| Negocio | Transacciones atribuidas, ingresos por segmento, CAC |

**5 cifras semanales del piloto [P]:** fichas con disponibilidad confirmada en plazo · requerimientos nuevos · coincidencias con veredicto · tiempo a primera respuesta · leads que avanzaron de etapa.

---

## 12. Monetización (orden propuesto) [P] — montos [?]

1. Servicio de búsqueda atendida contra requerimiento real (desde piloto).
2. Participación en operación cerrada nacida en la plataforma — **solo con acuerdo previo escrito** y registro de origen como evidencia.
3. Suscripción broker/propietario — solo tras valor medible.
4. Reportes de demanda/brecha por corredor (sin datos personales).
5. Visibilidad destacada, etiquetada como pagada, sin alterar matching.

No se cobra al inicio: buscar, ver fichas, crear requerimiento, subir inventario básico, confirmar disponibilidad, leads no calificados.

> El MVP **no** incluye motor de comisiones ni pagos. Solo `Deal`/cierre atribuido (`Lead.status = WON` + monto opcional) para medir «transacciones atribuidas».

---

## 13. Fases y puertas

| Fase | Cierra con | Puerta |
|---|---|---|
| 0 Descubrimiento | Fuentes autorizadas (≥2), piloto manual con 5–10 brokers, prototipo sin backend probado, dedup medida en muestra etiquetada, cotización comparable | «Seguir» escrito de Tami |
| 1 Base del producto | Lista «se construye primero» con inventario piloto real | Aceptación contra historias con casos reales |
| 2 Liquidez | Matching + alertas con veredicto, leads atendidos en compromiso de respuesta, primeros cobros 1º–2º | Métricas de matching/servicio mejoran |
| 3 Expansión de fuentes | Conectores uno por uno con costo conocido | Tami autoriza cada fuente |
| 4 Inteligencia | Reportes de demanda/brecha | Solo con volumen que los haga honestos |

**Control semanal de Tami [P]:** demo en vivo con la plataforma y datos reales (nunca láminas), las tres tareas de §5 en su teléfono y las 5 cifras semanales. Aprueba antes de que salga: pantallas (en prototipo), textos públicos, cada fuente antes de encenderla, el aviso de privacidad y cualquier cambio en qué datos se piden o a quién se muestra un requerimiento. Toda petición nueva entra a una sola lista con prioridad; nada se construye «de pasada».

---

## 14. Decisiones abiertas [?] (bloqueantes)

1. Nombre final y relación con Humana / 67 Inmuebles.
2. 1–2 corredores piloto.
3. Fuentes a perseguir primero y quién negocia.
4. Modelo de monetización a probar primero.
5. Política de confidencialidad de requerimientos: quién ve qué, cuándo se revela contacto, asignación de leads.
6. Qué acciones atiende la plataforma vs. anunciante original.
7. Atributos obligatorios/opcionales por tipo (incl. terrenos y oficinas).
8. Qué estados de disponibilidad puede confirmar cada rol.
9. Quién opera el backoffice al inicio.
10. Titularidad de código, infraestructura, cuentas, datos y plan de salida.

Faltantes señalados por el plan **[P]**: regla anti-salto y asignación de leads; compromiso de respuesta (quién, qué, en cuánto tiempo); criterios numéricos para elegir corredor.

---

## 15. Cambios vs. PRD anterior (Community / Referrals)

| Antes | Ahora |
|---|---|
| Compra/renta genérica (incl. residencial) | Solo industrial, comercial, terrenos, oficinas |
| Núcleo = referral system + comisiones | Núcleo = catálogo trazable + demanda + matching + seguimiento |
| `Property` única creada por owner | `Asset` + `Listing` + `Source` con procedencia y frescura |
| Roles USER / PROPERTY_OWNER / REFERRER / ADMIN | SEEKER / CORPORATE / BROKER / OWNER / OPERATOR / ADMIN |
| `Referral`, `Commission` (5 %, 20/80) | Eliminados del MVP; atribución vía trazabilidad del `Lead` |
| Lead solo vía `?ref=` | Lead desde contacto, visita, requerimiento o match, con origen completo |
| Deal → Commission | Cierre atribuido para KPI; cobro por acuerdo fuera del sistema |
| Admin aprueba propiedades | Operador aprueba **fuentes**, revisa duplicados y disponibilidad |
| Sin requerimientos ni matching | Requerimiento en 8 pasos + matching explicado |
| IA asistiva dentro del MVP (solo PRD web) | IA asistiva en fase posterior (§6.11) |

«First referral wins» sobrevive conceptualmente como **origen inmutable del lead** (regla 9).
