# Pokédex

Una Pokédex interactiva para explorar Pokémon, consultar sus estadísticas y descubrir sus datos principales. Incluye una vista inspirada en el dispositivo clásico, una lista completa con paginación y tema claro y oscuro.

![Vista principal de la Pokédex](docs/capturas/inicio.png)

## Qué puedes hacer

- **Buscar Pokémon por nombre** desde la pantalla principal.
- **Navegar de uno en uno o de diez en diez** con la cruz direccional, o mostrar uno **aleatorio**.
- **Ver las estadísticas** en el radar y los datos básicos en pantalla.
- **Explorar la lista completa**: 24 Pokémon por página, con navegación a la primera, anterior, siguiente y última.
- **Abrir el detalle de una tarjeta**: tipos, descripción, altura, peso, hábitat, generación, habilidades y estadísticas base.
- **Cambiar entre tema claro y oscuro** con el botón sol/luna. La preferencia se recuerda para la próxima visita.
- **Usarla en móvil, tableta y escritorio**: la interfaz se adapta al tamaño de la pantalla.

## La lista

![Lista de Pokémon con paginación](docs/capturas/lista.png)

## Cómo usarla

1. Abre la pestaña **Pokédex**.
2. Escribe el nombre de un Pokémon (por ejemplo, `pikachu`) y pulsa **Buscar**.
3. Usa la cruz direccional para moverte entre Pokémon y el botón redondo para mostrar uno aleatorio.
4. Cambia a **Lista Pokémon** para ver todos los Pokémon. Las tarjetas se reparten en páginas de 24.
5. Haz clic en cualquier tarjeta para abrir su ficha completa.
6. Pulsa el botón sol/luna de la cabecera para cambiar el tema.

## Ejecutar el proyecto

Necesitas [Bun](https://bun.sh/) (recomendado) o Node.js 20.19 o superior.

```bash
bun install
bun run dev
```

Abre [http://localhost:3000](http://localhost:3000) en el navegador.

Para generar la versión de producción:

```bash
bun run build
bun run preview
```

## Créditos

- Datos e imágenes de [PokéAPI](https://pokeapi.co/).
- Pokémon es una marca de Nintendo, Game Freak y Creatures. Este es un proyecto de fan sin fines comerciales.
