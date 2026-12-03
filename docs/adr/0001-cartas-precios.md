# ADR 0001 — Fuente de datos y semántica de precios de cartas

- **Estado:** Aceptado
- **Fecha:** 2026-12-03
- **Fase:** 0 — Validación
- **Rama:** `feature/cartas-precios`

## Contexto

El módulo de cartas necesita mostrar cartas reales de Pokémon TCG, sus variantes y sus precios de mercado sin quedar atado a un proveedor que pueda desaparecer o cambiar.

La API clásica `pokemontcg.io` está deprecada: no acepta registros nuevos y las claves existentes dejarán de funcionar el **1 de marzo de 2027**. Por eso no se usa como base.

Se evaluaron dos alternativas:

- **TCGdex:** gratuita, sin API key, datos en español, precios de Cardmarket y TCGplayer, variantes detalladas e IDs de mercado. Sin SLA y con errores de mapeo conocidos.
- **Scrydex:** sucesora de Pokémon TCG API, de pago (desde 29 USD/mes), con precios raw y graded, historial completo, webhooks y listings.

## Evidencia de la validación

Se analizaron 13 cartas de distintas eras con el script `scripts/spike-tcgdex.js`. El informe completo está en `docs/fase-0/validacion.md` y los datos en `docs/fase-0/validacion.json`.

Resultados principales:

- **160 sets** disponibles en español.
- **13/13** cartas con bloque `pricing`.
- **13/13** con los mismos IDs de mercado en ES y EN.
- **13/13** con los mismos valores de precio en ES y EN, ignorando `updated`.
- **37 variantes detalladas**, de las cuales **35** tienen bloque de precio.
- **6/13** cartas comparten `idProduct` de Cardmarket entre variantes.
- **6/13** cartas comparten `productId` de TCGplayer entre variantes.
- **12/13** cartas con imagen; **4** usan la imagen inglesa porque la española no existe.
- **1/13** sin imagen en ningún idioma: una energía básica.
- Latencia con ritmo conservador: **216 ms de media**, **282 ms P95**, **0 errores**.
- `Cache-Control: no-cache, no-store, must-revalidate`; no hay cabeceras de rate limit.
- En una corrida previa más agresiva (pausas de 100–140 ms) se observaron **503**. La API no publica un límite duro, pero conviene un ritmo conservador y backoff.

## Decisiones

### 1. TCGdex como fuente principal

Se usa TCGdex para catálogo, datos de carta, variantes y precios. No requiere API key y cubre Cardmarket y TCGplayer.

Scrydex queda como adaptador futuro para grading, historial completo o listings. La UI no debe depender de campos específicos de TCGdex.

### 2. Dos mercados, dos monedas

- **Cardmarket:** EUR, métrica principal `trend`.
- **TCGplayer:** USD, métrica principal `marketPrice`.

No se convierten monedas en la v1. Cada mercado muestra su moneda nativa y su fecha. No se promedian EUR y USD.

### 3. Los precios son referencias de mercado

La validación confirma que TCGdex devuelve los mismos precios para `/es/` y `/en/`. Por tanto, el precio **no es específico del idioma de la carta**.

En la v1 se etiqueta como **“referencia de mercado”** y se guarda con `price_basis = market_default`. No se presenta como el precio exacto de una carta española.

La condición base es **Near Mint (NM)**. Se indicará en la ficha y no se aplicarán multiplicadores de condición inventados.

### 4. La identidad de variante es más rica que normal/reverse/holo

Las cartas vintage tienen dimensiones adicionales:

- `subtype`: por ejemplo `ilimitado`, `sin sombra`, `mejilla roja sin sombras`, `Símbolo de expansión faltante`.
- `stamp`: por ejemplo `1ra Edición`, `PokeTour 1999`, `player-rewards-program`.
- `size`: por ejemplo `estándar`, `jumbo`.

Por eso el modelo guarda un **printing** con:

```text
carta + idioma + variante + subtipo + sello + tamaño
```

No se colapsan las variantes vintage en un único “holo”. Si una variante no tiene precio propio, se muestra “sin datos” en lugar de reutilizar el precio de otra.

### 5. Los IDs de mercado no siempre identifican la variante

- El `idProduct` de Cardmarket es a nivel de carta/producto. La variante se deduce de las métricas (`trend`, `trend-holo`, etc.).
- El `productId` de TCGplayer puede ser de grupo. El precio específico vive dentro de `normal`, `reverse-holofoil` u `holofoil`.

Se guardan los IDs en `provider_refs` y se añade una **confianza** al mapeo. Si no se puede aislar el precio de una variante, se marca como referencia y no como precio exacto.

### 6. Historial propio append-only

TCGdex ofrece agregados de 1, 7 y 30 días, no una serie diaria completa. Para no perder valor si el proveedor cambia, la aplicación guarda sus propias observaciones en `price_quotes`, sin sobrescribir las anteriores.

El gráfico usa las observaciones propias. Mientras haya pocas, muestra los agregados como referencias y un aviso de “acumulando historial”.

### 7. Imágenes con fallback

- Primero se usa la imagen española.
- Si no existe, se usa la imagen inglesa del mismo ID.
- Si no existe en ningún idioma, se usa un placeholder con nombre, set y número.

La falta de imagen no bloquea la ficha.

### 8. Sincronización conservadora

- Catálogo: sets y cartas desde TCGdex.
- Precios: bajo demanda y con caché; no se descargan 20.000 cartas a diario.
- Ritmo conservador, concurrencia baja, backoff exponencial y circuit breaker.
- Si el proveedor falla, se conserva lo último guardado y se marca como `stale`.

## Consecuencias

### Positivas

- Coste 0 €/mes.
- Datos en español.
- Dos mercados con monedas nativas.
- Variantes vintage preservadas.
- Historial propio independiente del proveedor.
- Ruta clara a Scrydex si hace falta más profundidad.

### Negativas y limitaciones

- TCGdex no tiene SLA.
- El precio no es específico del idioma español.
- Cardmarket no siempre distingue la variante por ID de producto.
- Hay cartas sin imagen y variantes sin precio.
- No hay historial diario completo desde el primer día; se construye con el tiempo.
- La API puede devolver 503 bajo carga; requiere backoff.

### Mitigaciones

- Adaptador de proveedor y JSON bruto archivado.
- Etiquetas de confianza y fecha en cada precio.
- Placeholder de imagen.
- Caché, backoff y circuit breaker.
- Scrydex como segundo adaptador cuando el producto lo justifique.

## Referencias

- `docs/fase-0/validacion.md`
- `docs/fase-0/validacion.json`
- `scripts/spike-tcgdex.js`
- TCGdex Markets & Prices: https://tcgdex.dev/markets-prices
- TCGdex FAQ: https://tcgdex.dev/faq
- Deprecación de Pokémon TCG API: https://docs.pokemontcg.io/
- Scrydex: https://scrydex.com/pricing

## Próximo paso

Fase 1: esquema SQLite, adaptador TCGdex y endpoints de catálogo/precios.
