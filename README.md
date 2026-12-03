# Pokédex

Una Pokédex interactiva para explorar Pokémon y consultar cartas reales de Pokémon TCG con sus precios de mercado. Incluye la vista clásica del dispositivo, una lista completa con paginación, una pestaña de cartas con búsqueda y filtros, y tema claro y oscuro.

![Vista principal de la Pokédex](docs/capturas/inicio.png)

## Qué puedes hacer

- **Buscar Pokémon por nombre** desde la pantalla principal.
- **Navegar de uno en uno o de diez en diez** con la cruz direccional, o mostrar uno **aleatorio**.
- **Ver las estadísticas** en el radar y los datos básicos en pantalla.
- **Explorar la lista completa**: 24 Pokémon por página, con primera, anterior, siguiente y última.
- **Abrir la ficha de un Pokémon**: tipos, descripción, altura, peso, hábitat, generación, habilidades y estadísticas base.
- **Buscar cartas reales** por nombre y filtrarlas por set, rareza, tipo, legalidad y variante.
- **Consultar precios de Cardmarket y TCGplayer** en su moneda nativa.
- **Cambiar entre tema claro y oscuro** con el botón sol/luna. La preferencia se recuerda.

## La lista de Pokémon

![Lista de Pokémon con paginación](docs/capturas/lista.png)

## Cartas y precios

La pestaña **Cartas** trabaja con el catálogo de TCGdex y muestra precios de referencia de Cardmarket (EUR) y TCGplayer (USD).

![Catálogo de cartas con filtros y precios](docs/capturas/cartas.png)

Cada carta abre una ficha con:

- Imagen, set, número, rareza, tipos y legalidad.
- Selector de variante: normal, reversa, holo, 1.ª edición y variantes vintage.
- Precios por mercado, mínimo, tendencia, medias de 7/30 días y confianza del mapeo.
- Historial propio de precios, que se construye con las sincronizaciones diarias.
- Enlaces para buscar la carta en Cardmarket o abrirla en TCGplayer.

![Detalle de una carta con precios e historial](docs/capturas/carta-detalle.png)

## Cómo usarla

1. Abre la pestaña **Pokédex** para buscar un Pokémon por nombre.
2. Usa la cruz direccional para moverte entre Pokémon y el botón redondo para mostrar uno aleatorio.
3. Cambia a **Lista Pokémon** para ver todos los Pokémon en páginas de 24.
4. Cambia a **Cartas** para buscar cartas reales. Puedes filtrar por set, rareza, tipo, legalidad y variante.
5. Haz clic en una carta para abrir su ficha y comparar variantes y mercados.
6. Pulsa el botón sol/luna de la cabecera para cambiar el tema.

## Ejecutar el proyecto

### Requisitos

- [Bun](https://bun.sh/) 1.4 o superior. El backend usa `bun:sqlite`, así que el módulo de cartas necesita Bun.
- Navegador moderno.

### Primera puesta en marcha

```bash
bun install
bun run sync:catalog
bun run dev
```

`bun run sync:catalog` descarga el catálogo de sets y cartas. Tarda un par de minutos y necesita conexión a Internet. Después, abre:

[http://localhost:3000](http://localhost:3000)

`bun run dev` arranca la web y la API local a la vez. Los precios de las cartas que abras se descargan bajo demanda y se guardan en `data/pokedex.db`.

### Sincronización y mantenimiento

| Comando | Qué hace |
|---|---|
| `bun run sync:catalog` | Descarga o refresca el catálogo completo |
| `bun run sync:prices` | Actualiza precios de cartas vistas recientemente |
| `bun run sync:daily` | Descubre sets nuevos, refresca sets recientes y actualiza precios vistos |
| `bun run db:compact-quotes` | Elimina cotizaciones duplicadas del mismo día |
| `bun run db:backup` | Crea una copia de seguridad de SQLite |
| `bun run db:purge-pocket` | Elimina sets digitales de Pokémon TCG Pocket |
| `bun run tarea:instalar` | Registra la sync diaria y el backup en el Programador de tareas de Windows |
| `bun run test` | Ejecuta todos los tests: backend y frontend |
| `bun run test:backend` | Ejecuta solo los tests del backend |
| `bun run test:ui` | Ejecuta solo los tests de componentes y servicios |
| `bun run test:watch` | Ejecuta Vitest en modo vigilancia |

La tarea programada puede requerir permisos de administrador. Si prefieres ejecutarla manualmente, usa `scripts/tarea-diaria.ps1`.

### Tests

La suite cubre normalización de cartas, precios, catálogo, sincronización, API, componentes, filtros, modal, panel de salud y cliente de datos.

```bash
bun run test
```

Actualmente son **70 tests**: 38 de backend y 32 de frontend.

### Versión de producción

```bash
bun run build
```

El frontend se genera en `dist/`. Para que las cartas funcionen, la API debe estar disponible por separado; `bun run dev` es la forma recomendada de usar la aplicación completa en local.

## Fuentes y limitaciones

- **PokéAPI** proporciona especies, sprites y datos de los Pokémon.
- **TCGdex** proporciona el catálogo de cartas, variantes e imágenes.
- **Cardmarket** y **TCGplayer** son la referencia de precios de mercado.

Ten en cuenta:

- Los precios son **referencias de mercado**, no tasaciones. La condición base es Near Mint (NM).
- TCGdex no ofrece precios específicos por idioma. Una carta española puede venderse distinto que una inglesa; la ficha lo indica como referencia de mercado.
- Cardmarket puede usar el mismo producto para varias variantes. La ficha muestra la confianza del mapeo (`alta`, `media` o `baja`).
- Algunas cartas no tienen imagen o precio disponible. La aplicación usa un placeholder y lo indica.
- El historial se construye con una observación propia por día. Al principio puede aparecer “Acumulando historial”.
- Los sets digitales de Pokémon TCG Pocket se excluyen intencionadamente.
- TCGdex no tiene SLA. Si falla, se conserva la última copia guardada y se muestra la fecha de actualización.

## Créditos

- Datos e imágenes de [PokéAPI](https://pokeapi.co/).
- Catálogo y precios de [TCGdex](https://tcgdex.dev/).
- Mercados de referencia: [Cardmarket](https://www.cardmarket.com/) y [TCGplayer](https://www.tcgplayer.com/).
- Pokémon es una marca de Nintendo, Game Freak y Creatures. Este es un proyecto de fan sin fines comerciales.
