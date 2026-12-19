# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Qué es

PedimosCamis? (`pedimoscamis.com`): tienda de camisetas de fútbol/NBA como SPA en JavaScript vanilla, sin build ni framework. El README la describe como proyecto personal/portfolio; solo la portada es indexable (`robots.txt` + `sitemap.xml`); el catálogo (`/data/`) queda fuera de los buscadores. Idioma de trabajo: español (commits, comentarios, UI).

## Comandos

```bash
npm start                  # node server.js → http://localhost:3000 (también: preview "pedimoscamis-dev" en .claude/launch.json)
node scraper.js            # Fase 1+2: scrapea Yupoo → data/products-raw.json (caché, gitignored)
node categorize.js         # products-raw.json → data/products.json (cats, tallas, precio)
node scripts/build-share-pages.js _site   # genera p/<id>.html con Open Graph (solo se hace en el deploy)
```

No hay tests ni linter. La comprobación mínima tras editar `index.html` es sintaxis del `<script>` y abrirlo en el preview (consola sin errores). Hay un one-liner de `node -e` con `new Function(src)` ya permitido en `.claude/settings.local.json`.

## Arquitectura

- **`index.html` (~14.200 líneas)** contiene TODO el frontend: CSS, HTML y JS en un solo archivo. Carga `data/products.json` por fetch (`PRODUCTS_URL`) y renderiza filas/rejilla/modales/carrito en cliente. Constantes de negocio al principio del bloque JS: `DISCOUNT_CODES`, `SOCIO_CODES`, `NORMAL_PRICES`/`NORMAL_JERSEY`/`NORMAL_RETRO`, `SHIPPING_*`, `EUR_RATE`, `UCL_DISCOUNT`, `SUPER_FLASH_*`, `WEBHOOK_URL`, `NOMBRE_TRANSLATIONS`.
  - Dos modos de precio: **normal** (precios fijos en € por tipo: camiseta, retro, niño, mujer, NBA, cortavientos) y **socio** (código de acceso; `priceUsd` × `EUR_RATE`). Cambiar precios exige tocar `index.html` Y revisar `apps-script/` (envío gratis a partir de N camisetas). **Costes**: todos en $ en `index.html` (`COST_USD_*`: camiseta 9 $, +3 Player, +6 retro, +3 manga larga, +3 dorsal, +1 parche; NBA 18 $, shorts 7 $, chándals `CHANDAL_COST_USD` 35 $, chaquetas `CHAQUETA_COST_USD` 40 $, chaquetas con capucha `CAPUCHA_COST_USD` 45 $, resto de conjuntos `TRACKSET_COST_USD` 40 $, envío real `SHIPPING_REAL_COST_USD` 5 $, tax aduana `HOME_DELIVERY_EXTRA_COST_USD` 3 $). La web manda `costeUsd` y `doPost` lo pasa a € con el cambio del momento (`obtenerCambioUsdEur`: GOOGLEFINANCE → BCE/frankfurter → último guardado); guarda en `pedidos` N = coste en $ y O = cambio aplicado.
  - Los nombres se traducen solo al mostrarlos (`NOMBRE_TRANSLATIONS`); `nameEn` en `products.json` no se toca. `scripts/build-share-pages.js` extrae ese array de `index.html` con una regex, así que mantén la forma `const NOMBRE_TRANSLATIONS = [ ... \n];`.
  - Hero "El Vestuario" (`VESTUARIO_DATA`): camisetas recortadas sin fondo en `img/hero/{id}.webp` (+ `{id}_back.webp` si permite "Ponle tu nombre", con la posición del nombre/dorsal en `back`). Van en el repo, no en R2, y el deploy copia `img/hero`. Para añadir una: recortar la foto del proveedor (p. ej. `@imgly/background-removal-node`), quitar restos flotantes y exportar webp con alfa de ~900 px de alto.
  - Piezas de UI recientes (buscar por estos nombres en `index.html`): `PROMO`/`PROMO_TEXT` (campaña con fecha de fin; `QTY_DISCOUNT` arranca al acabar), ficha por pasos `#buy-flow` (`buyFlow*`/`buyStep*`), filtros en chips `#filter-chips` + `UISheet`, barra de categorías `html.nav-v2` (`CATBAR_V2_PC`), portada de liga `#league-hub` (`LEAGUE_HUB`, `renderLeagueHub`), fondo por equipo `#page-backdrop`/`syncBackdrop`, tarjeta «¿No está la que buscas?» `.req-card`, `HERO_IMG_V` (subirlo si salen fotos rotas del hero por caché del CDN).
  - Portada **Matchday** (`MATCHDAY_V = 1`; a 0 vuelve la portada antigua): clases `html.md-on`, prefijo `md-`, código en bloques propios hasta `// ═══ /MATCHDAY`, ganchos `mdSync`/`mdHeroSync`/`mdBagSync`/`mdFlyToBag`. Un script en `<head>` añade `md-on md-loading` antes del primer pintado.
  - Conjuntos niño+adulto fusionados: `kidsVariant {id, sizes, yupooUrl}` en el artículo adulto y selector Adulto/Niño (`#kid-seg`, `setKidMode`); `?p=<kidId>` abre en Niño.
  - Enlace compartible `?p=<id>` abre el producto; `/p/<id>.html` son páginas estáticas con OG que redirigen a `../?p=<id>`.
- **NBA agrupado**: los álbumes NBA que solo cambian de jugador y dorsal son UN artículo con `variants: [{id, name, number}]` (`scripts/group-nba-variants.js`; manifiesto en `data/nba-merge-manifest.json`). El modal sustituye el dorsal de pago por un selector gratuito y obligatorio de jugador; la personalización NBA no suma coste. Máximo 2 fotos por artículo NBA. Los `id` de los álbumes fusionados siguen abriendo su artículo en `?p=<id>`.
- **`data/products.json` (~12.700 productos tras la limpieza y fusión niño+adulto del 18 dic)** es la "base de datos". Campos: `id` (id de álbum Yupoo, string), `nameEs/nameEn`, `cats[]`, `type`, `priceUsd`, `img`, `gallery[]`, `photos`, `sizes[]`, `supplier`, `yupooUrl`, `addedAt`. `products.json.bak` es copia manual.
- **Pipeline de catálogo**: Yupoo → `scraper.js` → `products-raw.json` → `categorize.js` → `products.json`. El workflow `update-catalog.yml` ya no usa el scraper: lo ejecuta el **agente de catálogo** (`agent/`, ver `agent/README.md`) los días 1 y 15 de cada mes. Añade solo lo nuevo de ggjersey (5 ligas, selecciones y clubes europeos de `agent/teams.js`), nunca modifica productos existentes ni deja `img: null`; las fotos van a R2 como `mascamis/{id}_photoN_resultado.webp` (portada + 3). Necesita los secretos `R2_ACCESS_KEY_ID`/`R2_SECRET_ACCESS_KEY`. Tras tocar `agent/teams.js` o `agent/parse.js` ejecuta `npm run agent:test`. Los **conjuntos con pantalón** (categorías `chandals`, `chaquetas`, `chaquetascapucha`, `sudaderas`; proveedor dongshan) los añade otro agente, `agent/update-tracksuits.js` (workflow `update-tracksuits.yml`, mismos días); precio/coste en las constantes `CHANDAL_*` de `index.html`.
- **Nuevo proveedor** (flujo en etapas, cada una lee/escribe `data/newsupplier-*.json`): `scraper-newsupplier-list.js` → `compare-newsupplier.js` (solo grandes ligas; actual por equipo+tipo, retro por equipo+temporada) → `import-newsupplier.js` (entra SIN imágenes, reutiliza la lógica copiada de `categorize.js`) → `download-newsupplier-images.js` (portada + 1 foto, a webp, sube a R2; reanudable, checkpoint cada 25).
- **Imágenes**: viven en Cloudflare R2 (bucket `pedimoscamis`) y se sirven por `https://img.pedimoscamis.com/...` (dominio propio; no uses `pub-*.r2.dev` ni Yupoo en `products.json`: Yupoo da 567 sin Referer y un Worker intermedio ya se revirtió por caerse). Rutas: raíz `{id}.webp` o `mascamis/{id}_photoN_resultado.webp`. Cloudinary es el CDN anterior (`upload-/apply-/fix-cloudinary.js`, `data/cloudinary-progress.json`); legado. Los scripts `r2-upload*.js` y `migrate-yupoo-hotlinks.js` son reanudables (HEAD antes de PUT; `data/r2-uploaded-keys.json`).
- **`server.js`**: Express estático + `/proxy?url=` solo para dominios Yupoo (desarrollo). No se despliega.
- **`apps-script/`**: backend serverless en Google Apps Script (`codigo-principal.gs` = `doPost` de pedidos → Sheet + correos; `cuentas.gs` = códigos de acceso y "Mi cuenta"). Se pega a mano en el editor de Apps Script (no hay clasp); tras cambiarlo hay que redesplegar la web app y, si cambia la URL, actualizar `WEBHOOK_URL` en `index.html`.

## Deploy

`push` a `main` → `.github/workflows/deploy.yml` construye `_site` (copia `index.html`, `robots.txt`, `sitemap.xml`, manifest, iconos, `data/products.json` y `CNAME`; genera `p/`) y publica en **GitHub Pages** (dominio `pedimoscamis.com`). Solo las **imágenes** viven en Cloudflare (R2 → `img.pedimoscamis.com`); la web no se despliega en Cloudflare. Solo esos archivos llegan a producción: cualquier asset nuevo que el HTML necesite debe añadirse al paso "Preparar sitio estático". Los push hechos por el agente de catálogo (GITHUB_TOKEN) no disparan el deploy, por eso el workflow lo lanza con `gh workflow run deploy.yml`. Se trabaja directo sobre `main` con commits en español descriptivos.

## Cuidado

- Las claves de R2 ya NO están en el código: los scripts leen `R2_ACCESS_KEY_ID`/`R2_SECRET_ACCESS_KEY` de `.env` (las antiguas siguen en el historial de git; el repo es público). Nunca escribas claves en archivos ni commits; para scripts nuevos léelas de `.env` (`dotenv` ya es dependencia). En `apps-script/`, todo dato del cliente se sanea con `_h`/`_t`/`_urlImg` antes de ir a correos o al Sheet. Las rutas de entrada de varios scripts son locales de Windows (`C:/Users/Alfonso/Downloads/...`, `H:\...`).
- `cloudflare.txt` (sin versionar) contiene credenciales; no lo subas.
- `data/products.json` se edita a menudo con `node -e`; haz copia o revisa `git diff --stat` antes de escrituras masivas, y no dejes `img: null` en productos que ya tenían imagen.
- `.claude/launch.json` usa la ruta de Node de Windows (`C:/Program Files/nodejs/node.exe`).

## Skills del proyecto

En `.claude/skills/`: `verificar-sitio`, `desplegar-sitio`, `anadir-productos`, `anadir-producto-manual` (altas a mano con `agent/add-manual.js`), `subir-imagenes-r2`, `precios-y-pedidos`. Úsalas para esos flujos en lugar de redescubrirlos.
