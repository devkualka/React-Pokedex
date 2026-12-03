# Plan — Módulo de cartas y precios

Registro vivo del progreso del módulo de cartas reales de Pokémon TCG, sus variantes y sus precios de mercado.

- **Rama:** `feature/cartas-precios`
- **Inicio:** 2026-12-03
- **Estado:** Fases 0–5 completadas (2026-12-03). Listo para revisión y fusión.
- **Base:** `main` (`8759b4f`)

> Actualizar este archivo al terminar cada tarea. Marcar casillas, anotar hallazgos y dejar claro el siguiente paso.

---

## 1. Decisiones cerradas

| Decisión | Valor |
|---|---|
| Fuente principal | TCGdex (gratis, sin API key) |
| Fuente futura | Scrydex, solo si se necesitan grading o historial completo |
| Mercados | Cardmarket EUR (principal) + TCGplayer USD (comparativo) |
| Alcance v1 | Catálogo, búsqueda, ficha y precios |
| Fuera de v1 | Watchlist, alertas, colección, grading y listings reales |
| Ejecución | Local: React + Vite + Bun + Hono + SQLite |
| Coste | 0 €/mes |
| Idioma de la UI | Español |

### Por qué no se usa `pokemontcg.io`

La API clásica está deprecada: no acepta registros nuevos y las claves existentes dejarán de funcionar el **1 de marzo de 2027**. TCGdex cubre la necesidad actual sin coste y Scrydex queda como ruta de migración si hace falta más profundidad.

---

## 2. Alcance de la v1

### Incluido

- [ ] Tercera pestaña **Cartas** junto a Pokédex y Lista.
- [ ] Catálogo completo descargado desde TCGdex.
- [ ] Buscador por nombre con filtros por set, rareza, tipo, legalidad y variante.
- [ ] Listado paginado de 24 cartas.
- [ ] Ficha con imagen, datos, variantes y precios.
- [ ] Precios de Cardmarket EUR y TCGplayer USD.
- [ ] Fecha de actualización y aviso de datos antiguos.
- [ ] Historial propio de precios desde el primer día.
- [ ] Sincronización manual y tarea diaria.

### Excluido de la v1

- Watchlist y alertas de precio.
- Colección personal y valoración del portafolio.
- Cartas graduadas PSA/BGS/CGC.
- Listados reales de vendedores.
- Conversión automática EUR/USD.
- Multiusuario, login o despliegue público.

---

## 3. Arquitectura

```text
React + Vite (3000)
        │ /api
        ▼
Hono (3001, solo 127.0.0.1)
        ├── CatalogService
        ├── PricingService
        ├── SyncService
        └── SQLite  data/pokedex.db
              │
              └── Adaptador TCGdex
```

### Estructura prevista

```text
server/
  index.js
  db/
    index.js
    schema.sql
  providers/
    tcgdex.js
  services/
    catalog.js
    pricing.js
    sync.js
  routes/
    cards.js
    sets.js
    health.js
  jobs/
    sync-catalog.js
    sync-prices.js
    sync-daily.js
    backup.js
scripts/
  dev.js
  tarea-diaria.ps1
  registrar-tarea.ps1
data/            # gitignored
backups/         # gitignored

src/
  servicio/CartasApi.js
  componentes/Cartas.jsx
  componentes/CartaTarjeta.jsx
  componentes/CartaModal.jsx
  componentes/FiltrosCartas.jsx
  componentes/cartaFormato.js
  estilos/cartas.css
  estilos/cartaModal.css
```

### Dependencias nuevas

- `hono`
- `concurrently`
- SQLite mediante `bun:sqlite` (incluido en Bun)

### Scripts previstos

```json
{
  "dev": "concurrently -k \"bun run dev:api\" \"bun run dev:web\"",
  "dev:web": "vite",
  "dev:api": "bun --watch server/index.js",
  "sync:catalog": "bun run server/jobs/sync-catalog.js",
  "sync:prices": "bun run server/jobs/sync-prices.js",
  "sync:daily": "bun run server/jobs/sync-daily.js",
  "db:backup": "bun run server/jobs/backup.js"
}
```

---

## 4. Modelo de datos

### Catálogo

| Tabla | Contenido |
|---|---|
| `sets` | id, serie, nombre, fecha, número de cartas, logo, símbolo, JSON bruto |
| `cards` | id canónico, set, número local, nombre, categoría, rareza, tipos, HP, etapa, `dexId`, legalidad, marca de regulación, imagen, ilustrador, JSON bruto |
| `printings` | carta, idioma, variante (`normal`, `reverse`, `holo`, `firstEdition`), subtipo, sello, tamaño, base del precio |
| `provider_refs` | proveedor, entidad, ID externo, confianza del mapeo |

El ID canónico será `tcgdex:<id>`, por ejemplo `tcgdex:swsh3-136`.

La identidad física real es el **printing**:

```text
carta + idioma + variante
```

### Precios

`price_quotes` es **append-only**:

```sql
CREATE TABLE price_quotes (
  id INTEGER PRIMARY KEY,
  printing_id INTEGER NOT NULL REFERENCES printings(id),
  market TEXT NOT NULL,           -- cardmarket | tcgplayer
  currency TEXT NOT NULL,         -- EUR | USD
  condition TEXT NOT NULL DEFAULT 'NM',
  metric TEXT NOT NULL,           -- low, trend, avg7, market, ...
  value REAL NOT NULL,
  source_updated_at TEXT NOT NULL,
  fetched_at TEXT NOT NULL,
  raw_json TEXT,
  UNIQUE (printing_id, market, metric, source_updated_at)
);
```

Reglas:

- Si `source_updated_at` no cambió, no se inserta nada.
- Nunca se actualiza un precio antiguo: se añade una observación nueva.
- Los agregados de 1/7/30 días se guardan como métricas separadas.
- La UI consulta la última observación por `printing + market + metric`.

### Búsqueda

```sql
CREATE VIRTUAL TABLE cards_fts USING fts5(
  name, name_en, set_name, local_id,
  tokenize = 'unicode61 remove_diacritics 2'
);
```

Así `pokemon` encuentra `Pokémon` y `pikachu` encuentra `Pikachu`.

---

## 5. Fases

### Fase 0 — Validación

**Estado:** COMPLETADA — 2026-12-03

**Objetivo:** confirmar qué significa cada precio y qué limitaciones tiene TCGdex antes de escribir la integración.

- [x] Crear rama de trabajo.
- [x] Crear `PLAN.md`.
- [x] Identificar 13 cartas representativas de distintas eras.
- [x] Comparar precios en `/v2/es/` y `/v2/en/`.
- [x] Documentar variantes e IDs de Cardmarket/TCGplayer.
- [x] Validar imágenes `low` y `high`.
- [x] Medir latencia y errores con una tanda de peticiones.
- [x] Confirmar la etiqueta de precio: referencia de mercado o específico de idioma.
- [x] Escribir el ADR con las conclusiones.
- [x] Actualizar este plan con los hallazgos.

**Criterio de salida:** existe un documento con la semántica de precios, el mapeo de variantes y las limitaciones conocidas.

**Resultados:**

- 13/13 cartas con precios; 37 variantes detalladas, 35 con precio.
- Precios idénticos en ES y EN: se usarán como **referencia de mercado**, no como precio específico de idioma.
- Las variantes vintage exigen `subtype`, `stamp` y `size` además de `variant`.
- 12/13 cartas con imagen; 4 usan la imagen inglesa como fallback; 1 energía no tiene imagen.
- 6/13 cartas comparten `idProduct` de Cardmarket entre variantes.
- Latencia con ritmo conservador: 216 ms de media, 282 ms P95, 0 errores.
- Una corrida previa con pausas más cortas provocó 503: el sync necesitará backoff y circuit breaker.
- Evidencia: `docs/fase-0/validacion.md` y `docs/fase-0/validacion.json`.
- Decisión: `docs/adr/0001-cartas-precios.md`.

### Fase 1 — Backend y catálogo

**Estado:** COMPLETADA — 2026-12-03

- [x] Crear `server/` con Hono.
- [x] Configurar SQLite, WAL y claves foráneas.
- [x] Crear migraciones y esquema inicial.
- [x] Implementar adaptador TCGdex.
- [x] Normalizar sets, cartas, printings y precios.
- [x] Sembrar el catálogo completo.
- [x] Endpoints de sets, búsqueda, ficha y precios.
- [x] Tests del normalizador con fixtures reales.
- [x] Añadir proxy de Vite y scripts de desarrollo.
- [x] Excluir los sets digitales de Pokémon TCG Pocket.

**Criterio de salida:** `/api/cards?q=pikachu` devuelve cartas normalizadas y precios de una carta concreta.

**Resultados:**

- Backend Hono en `127.0.0.1:3001`, SQLite en `data/pokedex.db`.
- Catálogo: **160 sets revisados**, **11 sets de TCG Pocket excluidos**, **14.864 cartas físicas indexadas**.
- Búsqueda FTS5 con filtros por set, rareza, tipo, legalidad y variante.
- Ficha con printings, variantes vintage, precios Cardmarket/TCGplayer y frescura.
- Precios bajo demanda con caché de detalle de 12 horas.
- Fallback de imagen española a inglesa y placeholder si no existe.
- Sincronización con backoff, pausas y registro en `sync_runs`.
- **14 tests** de normalización y API, **0 fallos**.
- Verificado a través del proxy de Vite (`/api`).
- `bun run build` correcto.
- La base de datos local está en `.gitignore`; en un clon nuevo hay que ejecutar `bun run sync:catalog`.

### Fase 2 — UI de consulta

**Estado:** COMPLETADA — 2026-12-03

- [x] Añadir pestaña Cartas en `src/App.jsx`.
- [x] Ajustar la cabecera para que no desborde a 320 px.
- [x] Crear buscador con debounce y filtros.
- [x] Crear grid paginado de 24 cartas.
- [x] Crear ficha con variantes y mercados.
- [x] Mostrar frescura y estados de error.
- [x] Verificar tema claro/oscuro y responsive.
- [x] Añadir endpoint de facetas para rarezas y tipos.
- [x] Hidratar precios de la página en segundo plano.
- [x] Fallback de imagen y reintento de carga.

**Criterio de salida:** se puede buscar, abrir una carta y comparar variantes y mercados.

**Resultados:**

- Pestaña **Cartas** con montaje diferido, como la lista existente.
- Buscador con debounce de 300 ms y filtros por set, rareza, tipo, legalidad y variante.
- Grid de 24 cartas por página con precios de Cardmarket y TCGplayer.
- Ficha accesible con imagen, datos, variantes, selector de mercado y enlaces externos.
- Indicadores de frescura y aviso de confianza del mapeo.
- Cabecera sin desbordes entre 320 y 1280 px; en móviles estrechos se oculta el texto de marca.
- Verificado en 1000, 360 y 320 px, en tema claro y oscuro.
- Sin errores de consola tras corregir las claves de listas.
- `bun test`: 15 tests, 0 fallos.
- `bun run build` correcto.

### Fase 3 — Historial y resiliencia

**Estado:** COMPLETADA — 2026-12-03

- [x] Sincronización diaria de sets recientes y cartas consultadas.
- [x] Gráfico de historial propio.
- [x] Indicadores de frescura.
- [x] Fallback a datos cacheados.
- [x] Panel de salud de la sincronización.
- [x] Backups automáticos de SQLite.
- [x] Retención de las 7 copias más recientes.
- [x] Deduplicación diaria de cotizaciones.
- [x] Scripts para programar la tarea diaria en Windows.

**Criterio de salida:** la herramienta sigue siendo útil con el proveedor caído.

**Resultados:**

- `sync:daily` descubre sets nuevos, refresca los sets de los últimos 90 días y actualiza precios de las cartas vistas en los últimos 7 días.
- Prueba real: 3 sets recientes refrescados, 332 cartas reindexadas y 50 cartas con precios actualizados.
- La ficha incluye un gráfico de historial propio por variante y mercado.
- El gráfico muestra un aviso de “acumulando historial” mientras haya menos de 2 observaciones.
- Verificado con 7 observaciones de prueba en escritorio y a 320 px; los datos de prueba se eliminaron después.
- El panel de salud muestra cartas, sets, fichas, precios, pendientes, antigüedad, cotizaciones, tamaño de la base y últimas sincronizaciones.
- El backend conserva la última copia si el proveedor falla.
- Se detectó que TCGdex puede devolver el mismo precio con timestamps distintos: se guarda una observación por día y métrica.
- Compactación aplicada a la base local: 1.477 cotizaciones duplicadas eliminadas.
- Una segunda sincronización de la misma carta no incrementó el número de cotizaciones.
- Base local tras compactar: 15.864 cartas, 2.671 cotizaciones y 9,2 MB.
- `db:backup` crea copias con retención configurable; probado con retención 7.
- Scripts añadidos: `scripts/tarea-diaria.ps1` y `scripts/registrar-tarea.ps1`.
- La tarea de Windows no se ha registrado automáticamente; se activa con `bun run tarea:instalar`.
- `bun test`: 15 tests, 0 fallos.
- `bun run build` correcto.

### Fase 4 — Pulido y documentación

**Estado:** COMPLETADA — 2026-12-03

- [x] Tests de endpoints.
- [x] Revisión de accesibilidad.
- [x] Revisión responsive 320/360/768/1280.
- [x] Documentar fuentes y limitaciones en README.
- [x] Revisar build de producción.
- [x] Actualizar capturas de la aplicación.

**Criterio de salida:** build correcto, sin errores de consola y con limitaciones documentadas.

**Resultados:**

- Tests ampliados a **19**, todos correctos: health, filtros, detalle de set, historial por variante y deduplicación.
- Lighthouse: **100** en accesibilidad, buenas prácticas y SEO en Pokédex, Lista y Cartas; sin fallos.
- Corregidos contraste del botón Buscar y nombres accesibles de tarjetas y paginación.
- Responsive verificado en **320, 360, 768 y 1280 px**, sin desbordes.
- README reescrito con uso, puesta en marcha, sincronización, backups, fuentes y limitaciones.
- Capturas actualizadas: inicio, lista, catálogo de cartas y detalle de carta.
- `bun run build` correcto.
- **Fase 4 completada.** El módulo queda listo para revisión y fusión.

### Fase 5 — Suite de tests

**Estado:** COMPLETADA — 2026-12-03

- [x] Tests de normalización, precios y catálogo.
- [x] Tests de sincronización con proveedor simulado.
- [x] Tests de la API: salud, filtros, sets, historial y deduplicación.
- [x] Configurar Vitest con jsdom y Testing Library.
- [x] Tests de servicios del frontend.
- [x] Tests de tarjetas, filtros, modal, panel de salud y página de cartas.
- [x] Scripts `test`, `test:backend`, `test:ui` y `test:watch`.

**Resultados:**

- **38 tests de backend** con `bun test`: normalización, precios, catálogo, sincronización, API y fallback.
- **32 tests de frontend** con Vitest: formato, tarjetas, filtros, modal, panel, página de cartas y cliente API.
- **70 tests en total, 0 fallos.**
- `bun run test` ejecuta toda la suite.
- La sincronización se prueba con un proveedor falso, sin llamadas reales a TCGdex.
- Se cubre la conservación de datos cuando el proveedor falla y la deduplicación de cotizaciones.

**Criterio de salida:** suite automatizada que cubre backend, frontend y flujo de sincronización.

---

## 6. API interna prevista

| Endpoint | Uso |
|---|---|
| `GET /api/health` | Estado del servidor, base de datos y última sync |
| `GET /api/sets` | Lista de sets con contadores y fechas |
| `GET /api/cards?q=&set=&rarity=&type=&legal=&variant=&page=1` | Búsqueda paginada |
| `GET /api/cards/facets` | Rarezas, tipos y variantes para los filtros |
| `GET /api/cards/:id` | Ficha completa con variantes y últimos precios |
| `GET /api/cards/:id/prices?market=cardmarket&variant=normal&days=90` | Serie histórica propia |

Reglas:

- Paginación de 24.
- Búsqueda con FTS5 y fallback a `LIKE`.
- Últimos precios con `ROW_NUMBER()`.
- Errores con `{ error, code, detail }`.
- Sin endpoints de escritura en v1.

---

## 7. Riesgos

| Riesgo | Mitigación |
|---|---|
| TCGdex no tiene SLA | Adaptador, caché, historial propio y fallback |
| Precio mal mapeado a una rareza | Mostrar variante, confianza y fecha |
| Precio no específico del idioma español | Etiquetar como referencia de mercado |
| Cardmarket comparte `idProduct` entre variantes | Usar métricas por variante y marcar confianza baja si no se puede aislar |
| Picos de 503 bajo carga | Ritmo conservador, backoff y circuit breaker |
| Cartas sin imagen | Fallback a inglés y placeholder |
| Sets nuevos y rotaciones | Sync por diferencias y legalidad desde la API |
| Pérdida de la base de datos | Backups diarios con `VACUUM INTO` |
| Cambio de proveedor | Interfaz de adaptador y JSON bruto archivado |
| Scope creep | v1 solo consulta y precios |

---

## 8. Bitácora

### 2026-12-03

- Se crea la rama `feature/cartas-precios`.
- Se crea este `PLAN.md` como registro de progreso.
- Se inicia la Fase 0: validación de TCGdex con cartas reales.
- Se valida TCGdex con 13 cartas de vintage, Espada y Escudo, Escarlata y Púrpura, promo, energía y Megaevolución.
- Se confirma que los precios son idénticos en ES y EN y se decide etiquetarlos como referencia de mercado.
- Se descubre que las variantes vintage necesitan `subtype`, `stamp` y `size`.
- Se implementa fallback de imagen a inglés para cartas vintage.
- Se documenta el 503 bajo carga y la necesidad de backoff.
- Se escribe `docs/adr/0001-cartas-precios.md`.
- **Fase 0 completada.** Próximo paso: Fase 1 (esquema SQLite, adaptador TCGdex y endpoints).
- Se implementa el backend Hono + SQLite con esquema, WAL y claves foráneas.
- Se crea el adaptador TCGdex con reintentos y backoff.
- Se normalizan sets, cartas, printings vintage, refs de Cardmarket/TCGplayer y quotes.
- Se siembra el catálogo: 160 sets revisados, 11 sets de TCG Pocket excluidos, 14.864 cartas físicas.
- Se añaden endpoints de sets, búsqueda, ficha, precios y health.
- Se añaden 14 tests de normalización y API; todos pasan.
- Se verifica el proxy de Vite y `bun run dev`.
- **Fase 1 completada.** Próximo paso: Fase 2 (UI de consulta).
- Se añade la pestaña Cartas con montaje diferido.
- Se implementan buscador con debounce, filtros y paginación de 24.
- Se crea la ficha de carta con variantes, mercados, precios y enlaces.
- Se añade hidratación de precios en segundo plano y fallback de imágenes.
- Se corrige la cabecera para 3 pestañas entre 320 y 480 px.
- Se verifica en claro/oscuro y en 1000, 360 y 320 px.
- Se corrigen warnings de claves de React; consola limpia.
- **Fase 2 completada.** Próximo paso: Fase 3 (historial y resiliencia).
- Se añade la sync diaria con descubrimiento de sets nuevos y refresco de sets recientes.
- Se añade el gráfico de historial propio por variante y mercado.
- Se añade el panel de salud con contadores, frescura y últimas sincronizaciones.
- Se amplía `/api/health` con pendientes, fichas antiguas, precios y tamaño de la base.
- Se añade retención de backups y scripts para el Programador de tareas.
- Se prueba `sync:daily`: 3 sets recientes y 50 cartas con precios.
- Se detectan duplicados por timestamps del proveedor y se añade deduplicación diaria.
- Se compactan 1.477 cotizaciones duplicadas en la base local.
- Se prueba el backup con retención 7.
- Se verifica el gráfico con datos de prueba y se eliminan después.
- **Fase 3 completada.** Próximo paso: Fase 4 (pulido y documentación).
- Se amplían los tests a 19 casos, incluyendo deduplicación y detalle de sets.
- Lighthouse: 100 en accesibilidad, buenas prácticas y SEO en las tres vistas, sin fallos.
- Se corrige el contraste de los botones Buscar y los nombres accesibles de tarjetas y paginación en Pokédex, Lista y Cartas.
- Se revisa el responsive en 320, 360, 768 y 1280 px.
- Se actualiza README con uso, backend, sincronización, backups, fuentes y limitaciones.
- Se actualizan las capturas de inicio, lista, cartas y detalle.
- **Fase 4 completada.** El módulo queda listo para revisión y fusión.
- Se añaden tests unitarios de precios, catálogo y sincronización con proveedor simulado.
- Se configura Vitest con jsdom y Testing Library.
- Se añaden tests de tarjetas, filtros, modal, panel de salud, página de cartas y cliente API.
- Se separan los scripts `test:backend` y `test:ui`; `test` ejecuta ambos.
- **70 tests en total, 0 fallos.**
