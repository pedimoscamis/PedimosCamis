# Agente de catálogo

Añade al catálogo las novedades de `ggjersey.x.yupoo.com` (colección *New arrivals*, `/collections/5179824`).
Corre solo los días 1 y 15 de cada mes (`.github/workflows/update-catalog.yml`) y también a mano.

## Qué hace en cada ejecución
1. Recorre la colección de más nuevo a más viejo hasta llegar a lo ya visto (`data/catalog-agent-state.json`).
2. Clasifica cada título (`parse.js`). **Entra** solo: 5 grandes ligas, selecciones y los clubes europeos de `teams.js` (scope `europa`).
3. **No entra**: entrenamiento/chaquetas/shorts, NBA, clubes fuera de alcance, temporadas futuras (filtraciones) y duplicados. El retro y todas las temporadas sí entran.
4. **Lo dudoso no entra nunca**: equipo no reconocido, sin temporada, varios equipos en el título, resto raro tras el nombre del equipo. Queda en `data/catalog-agent-report.json` (`review`, `unknownTeams`).
5. Por producto nuevo: portada + 3 fotos siguientes (originales de 1200 px) → WebP q92 → R2 `mascamis/{id}_photoN_resultado.webp`.
6. Añade al final de `data/products.json` (nunca modifica lo existente) y lanza el despliegue.

Atributos extraídos del título: liga/selección, temporada (`nuevatemporada` = 26/27), `kids` (incl. bebé 9-12), `women`, manga larga, player version, portero, edición especial, crop. Tallas, `type` y precio siguen las reglas de `categorize.js`.

## Uso
```bash
npm run agent:test   # autotest: el clasificador contra el catálogo real + casos fijos
npm run agent:dry    # simula una ejecución completa (no descarga ni escribe)
npm run agent        # ejecución real (necesita R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY en .env)
```
Opciones: `--max-pages N` · `--max-new N` (freno: aborta si hay más) · `--limit N` · `--since-id ID`.

## Altas manuales
Productos que se pasan a mano (todo lo que no es la importación automática de ggjersey): `node agent/add-manual.js <spec.json> [--dry-run] [--force]`. Usa el mismo clasificador, la misma comprobación de duplicados y las mismas fotos en R2. Formato del JSON y pasos en el skill `.claude/skills/anadir-producto-manual`.

## Mantenimiento
- **Equipo nuevo / ascendido**: una línea en `teams.js`. Los desconocidos aparecen en el resumen de cada ejecución.
- **Tras tocar `teams.js` o `parse.js`**: `npm run agent:test` debe acabar con todos los casos fijos correctos.
- **Fallos de imagen**: el álbum se reintenta en las siguientes ejecuciones (máx. 3) y no se publica a medias.

## Agente de chándals
`agent/update-tracksuits.js` añade los conjuntos (parte de arriba + pantalón) de `dongshanstore.x.yupoo.com`. Categoría según el tipo: media cremallera 半拉 → `chandals`, cremallera completa 长拉 → `chaquetas`, con capucha 长拉帽子 → `chaquetascapucha`, sudadera 半拉帽子 → `sudaderas`; los de niño van en la misma categoría (filtro "Talla"). Corre los días 1 y 15 a las 08:00 UTC (`.github/workflows/update-tracksuits.yml`), en el mismo grupo de concurrencia que el agente de camisetas.

- Recorre enteras las categorías de chándal del proveedor: cremallera completa (长拉), media cremallera (半拉), con capucha (帽子) y niño (童装). Son ~45 páginas, así que no guarda marcador: salta los álbumes cuyo id ya está en el catálogo.
- `tracksuits-parse.js` traduce el título chino: temporada (`2627` → 2026/27), tipo, niño, equipo (diccionario `ZH_TEAMS`, con el alcance de `teams.js`) y colores (`ZH_COLORS`). Nombre resultante: `2026/27 Real Madrid Half-Zip Tracksuit Black / Purple` (o `Jacket & Pants Set`, `Hooded Jacket & Pants Set`, `Hoodie & Pants Set`); si ya existe se añade ` (2)`, ` (3)`… (favoritos y carrito van por nombre).
- Lo dudoso no entra (sudaderas Nike/Jordan/Adidas sin equipo, temporada ilegible): queda en `data/tracksuit-agent-report.json` (`review`).
- 2 fotos por producto → R2 `mascamis/dst{id}_photoN_resultado.webp`. Álbumes de 2 fotos: la limpia (la 2.ª) de portada. Álbumes antiguos: la portada del proveedor (og:image) + la última foto.
- Producto: `cats` con una sola de esas cuatro (sin liga, para no salir en LaLiga/Premier…), liga del equipo en `yupooCategory` (filtro "Liga"), tallas S–2XL o 10–18 niño. Precio y coste los fija `index.html` (normal: `CHANDAL_PRICE_NORMAL` 50 €, `CHAQUETA_PRICE_NORMAL` 60 €, `CAPUCHA_PRICE_NORMAL` 65 €; socio `CHANDAL_PRICE_SOCIO` 40 €; costes en $: `CHANDAL_COST_USD` 35, `CHAQUETA_COST_USD` 40, `CAPUCHA_COST_USD` 45, `TRACKSET_COST_USD` 40), no `priceUsd`.

```bash
npm run agent:chandals:dry   # simula: cuántos entran, cuáles se descartan
npm run agent:chandals       # ejecución real (R2_* en .env). Opciones: --limit N · --max-new N (400)
```
Equipo nuevo en chino: una línea en `ZH_TEAMS` (con el nombre canónico de `teams.js`).
