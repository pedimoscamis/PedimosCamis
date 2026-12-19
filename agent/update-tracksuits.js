#!/usr/bin/env node
'use strict';
/**
 * Agente de chándals (dongshanstore.x.yupoo.com → products.json, categoría 'chandals').
 *
 * Cada ejecución:
 *   1. Recorre entero el listado de las categorías de chándal del proveedor
 *      (son ~45 páginas: más fiable que fiarse de un marcador de "último visto").
 *   2. Clasifica cada título (agent/tracksuits-parse.js). Solo entran los
 *      equipos en alcance de agent/teams.js; lo dudoso va al informe (`review`).
 *   3. Salta los álbumes que ya están en el catálogo (mismo id).
 *   4. Por producto nuevo: 2 fotos (la limpia de portada + la de tallas) → WebP → R2.
 *   5. Añade al final de data/products.json (nunca modifica lo existente).
 *
 * Uso:
 *   node agent/update-tracksuits.js --dry-run   (clasifica y cuenta; no descarga ni escribe)
 *   node agent/update-tracksuits.js             (ejecución real; necesita R2_* en .env)
 *   Opciones: --max-new N (freno, 400) --limit N (procesa como mucho N)
 */
const fs = require('fs');
const path = require('path');
const { parseTracksuitTitle, buildTracksuitProduct, CATEGORY_KIND } = require('./tracksuits-parse');
const { sleep, listCategoryPage, albumPhotosOf } = require('./yupoo');

const ROOT = path.join(__dirname, '..');
const PRODUCTS_FILE = path.join(ROOT, 'data', 'products.json');
const STATE_FILE = path.join(ROOT, 'data', 'tracksuit-agent-state.json');
const REPORT_FILE = path.join(ROOT, 'data', 'tracksuit-agent-report.json');

const SHOP = 'https://dongshanstore.x.yupoo.com';
const SHOP_SLUG = 'dongshanstore';

const argv = process.argv.slice(2);
const flag = n => argv.includes(`--${n}`);
const opt = (n, d) => { const i = argv.indexOf(`--${n}`); return i === -1 ? d : argv[i + 1]; };

const CFG = {
  dryRun: flag('dry-run'),
  maxNew: +opt('max-new', 400),
  limit: +opt('limit', Infinity),
  maxPages: 40,                       // por categoría
  priceEur: 55,                       // precio normal (lo aplica index.html)
  maxAttempts: 3,
};

const log = (...a) => console.log(...a);
const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
function writeJsonAtomic(file, data) {
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, file);
}

/** Nombre único: si ya existe, "(2)", "(3)"… (favoritos y carrito van por nombre). */
function uniqueName(name, taken) {
  if (!taken.has(name)) return name;
  for (let n = 2; ; n++) if (!taken.has(`${name} (${n})`)) return `${name} (${n})`;
}

/**
 * 2 fotos por producto (portada + 1).
 *  - Álbum de 2 fotos (lo actual): primero va la de texto (tallas) y luego la
 *    limpia → la limpia de portada.
 *  - Álbumes antiguos (10-50 fotos): empiezan por primeros planos de detalles;
 *    las fotos completas están al final. Portada = la que eligió la tienda
 *    (og:image) y la segunda = la última del álbum.
 */
function pickPhotos(all, coverId) {
  if (all.length <= 2) return all.length === 2 ? [all[1], all[0]] : all;
  const cover = all.find(p => p.id === coverId) || all[all.length - 1];
  const last = all[all.length - 1] !== cover ? all[all.length - 1] : all[all.length - 2];
  return [cover, last];
}

async function main() {
  const started = new Date();
  const products = readJson(PRODUCTS_FILE, null);
  if (!Array.isArray(products) || products.length < 1000) {
    throw new Error('products.json ilegible o sospechosamente pequeño — abortando sin tocar nada');
  }
  const existingIds = new Set(products.flatMap(p => [String(p.id), ...(p.kidsVariant ? [String(p.kidsVariant.id)] : [])])); // los kids fusionados (kidsVariant) cuentan como ya existentes
  const takenNames = new Set(products.map(p => p.nameEn));
  const state = readJson(STATE_FILE, {});
  const retry = state.retry || {};
  const given = new Set(state.givenUp || []);   // álbumes descartados tras varios fallos de imagen
  log(`Catálogo: ${products.length} productos · conjuntos: ${products.filter(p => p.supplier === 'dongshan').length}`);
  if (CFG.dryRun) log('MODO DRY-RUN: no se descarga nada ni se escribe nada.\n');

  // ── 1) Listado completo de las categorías de chándal ──────────────────────
  const albums = [];
  const seen = new Set();
  let crawlOk = true;
  for (const cat of Object.keys(CATEGORY_KIND)) {
    let pages = 0;
    for (let page = 1; page <= CFG.maxPages; page++) {
      let items;
      try { items = await listCategoryPage(`${SHOP}/categories/${cat}?isSubCate=false`, page); }
      catch (e) { log(`✗ Categoría ${cat} página ${page}: ${e.message}`); crawlOk = false; break; }
      const fresh = items.filter(a => !seen.has(a.id));
      if (!fresh.length) break;           // Yupoo repite la última página al pasarse
      for (const a of fresh) { seen.add(a.id); albums.push({ ...a, cat }); }
      pages++;
      await sleep(400);
    }
    log(`Categoría ${cat}: ${pages} páginas`);
  }
  log(`Álbumes en el proveedor: ${albums.length}`);
  if (albums.length < 500) throw new Error(`Solo ${albums.length} álbumes: el listado ha cambiado o falla — abortando`);

  // ── 2) Clasificación ──────────────────────────────────────────────────────
  const tally = { include: 0, skip: 0, review: 0, duplicate: 0 };
  const skipReasons = {};
  const review = [];
  const toAdd = [];
  for (const a of albums) {
    if (existingIds.has(a.id)) { tally.duplicate++; continue; }
    if (given.has(a.id)) { tally.skip++; skipReasons['fotos-fallidas'] = (skipReasons['fotos-fallidas'] || 0) + 1; continue; }
    const t = parseTracksuitTitle(a.title, a.cat);
    if (t.verdict === 'skip') { tally.skip++; const k = t.reason.replace(/\(.*/, ''); skipReasons[k] = (skipReasons[k] || 0) + 1; continue; }
    if (t.verdict === 'review') { tally.review++; review.push({ id: a.id, title: a.title, reason: t.reason }); continue; }
    tally.include++;
    toAdd.push({ album: a, t });
  }
  log(`Clasificación: ${tally.include} nuevos · ${tally.duplicate} ya en catálogo · ${tally.skip} fuera de alcance · ${tally.review} a revisar`);
  log('Fuera de alcance por motivo:', skipReasons);

  if (toAdd.length > CFG.maxNew) {
    throw new Error(`${toAdd.length} chándals nuevos superan --max-new (${CFG.maxNew}). Revisa con --dry-run y sube --max-new si es correcto.`);
  }
  // Los más antiguos primero, para que lo más nuevo quede al final (addedAt mayor)
  const work = toAdd.sort((x, y) => +x.album.id - +y.album.id).slice(0, CFG.limit);

  // ── 3) Imágenes + alta ────────────────────────────────────────────────────
  const added = [];
  const failed = [];
  const { uploadAlbum } = CFG.dryRun ? {} : require('./images');
  let n = 0;
  for (const { album, t } of work) {
    n++;
    const p = buildTracksuitProduct(t, { id: album.id, yupooUrl: `${SHOP}/albums/${album.id}?uid=1`, priceEur: CFG.priceEur });
    p.nameEn = p.nameEs = uniqueName(p.nameEn, takenNames);
    if (CFG.dryRun) {
      takenNames.add(p.nameEn);
      added.push({ id: p.id, title: p.nameEn, source: album.title, sizes: p.sizes.join(',') });
      continue;
    }
    process.stdout.write(`[${n}/${work.length}] ${album.id} ${p.nameEn.slice(0, 70)} … `);
    try {
      const { photos: all, coverId } = await albumPhotosOf(SHOP, album.id);
      if (!all.length) throw new Error('álbum sin fotos');
      const photos = pickPhotos(all, coverId).map(ph => ({ ...ph, shop: SHOP }));
      const { img, gallery } = await uploadAlbum(`dst${album.id}`, photos);
      p.img = img;
      p.photos = all.length;
      if (gallery.length) p.gallery = gallery;
      products.push(p);
      existingIds.add(p.id);
      takenNames.add(p.nameEn);
      added.push({ id: p.id, title: p.nameEn, source: album.title, images: 1 + gallery.length });
      delete retry[album.id];
      log('ok');
    } catch (e) {
      const attempts = (retry[album.id]?.attempts || 0) + 1;
      failed.push({ id: album.id, title: album.title, error: e.message, attempts });
      if (attempts < CFG.maxAttempts) retry[album.id] = { title: album.title, attempts };
      else { delete retry[album.id]; given.add(album.id); }
      log(`FALLO: ${e.message}`);
    }
    // Guardado parcial cada 50 altas: una ejecución larga interrumpida no pierde lo subido
    if (added.length && added.length % 50 === 0) writeJsonAtomic(PRODUCTS_FILE, products);
    await sleep(300);
  }

  // ── 4) Guardado ───────────────────────────────────────────────────────────
  const report = {
    runAt: started.toISOString(),
    dryRun: CFG.dryRun,
    albums: albums.length, crawlOk, tally, skipReasons,
    added: added.length, failed, retryPending: Object.keys(retry).length,
    addedItems: added,
    review: review.slice(0, 150),
  };
  if (!CFG.dryRun) {
    if (added.length) writeJsonAtomic(PRODUCTS_FILE, products);
    writeJsonAtomic(STATE_FILE, { lastRun: started.toISOString(), retry, givenUp: [...given] });
    writeJsonAtomic(REPORT_FILE, report);
  } else {
    fs.writeFileSync(opt('report', path.join(require('os').tmpdir(), 'tracksuit-agent-dryrun.json')), JSON.stringify(report, null, 2));
  }

  log(`\n══ Resumen ══════════════════════════════════════════`);
  log(`Añadidos: ${added.length}${CFG.dryRun ? ' (simulado)' : ''} · fallos de imagen: ${failed.length} · pendientes de reintento: ${Object.keys(retry).length} · a revisar: ${review.length}`);
  if (failed.length && !added.length && work.length) process.exitCode = 1;
}

main().catch(e => { console.error('FATAL:', e.message); process.exit(1); });
