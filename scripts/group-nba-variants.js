#!/usr/bin/env node
'use strict';
/**
 * Agrupa los álbumes NBA que solo se diferencian en jugador y dorsal en UN artículo
 * con `variants: [{id, name, number}]` y recorta las fotos a 2 por artículo.
 *
 *   node scripts/group-nba-variants.js            simulación: informe + data/nba-merge-manifest.json
 *   node scripts/group-nba-variants.js --apply    reescribe data/products.json
 *   node scripts/group-nba-variants.js --delete-r2   borra de R2 las fotos del manifiesto (irreversible)
 *
 * Reglas:
 *  - Clave de grupo: nombre sin el token "APELLIDO#N" + cats + type + precio + tallas.
 *  - Artículo conservado: la variante con más fotos (a igualdad, la primera). Conserva su id.
 *  - Fotos: 2 por artículo. Portada del conservado + su 2ª foto si la tiene; si no, la portada
 *    de otra variante (el dorsal que sea).
 *  - Un grupo cuyas variantes son todas el mismo jugador+dorsal (álbumes duplicados) se queda
 *    con un solo artículo y su nombre original, sin selector.
 *  - Artículos NBA sueltos (sin hermanos): solo se recortan a 2 fotos.
 *  - Nunca se borra una clave que siga referenciada por algún producto.
 */
require('dotenv').config({ quiet: true });
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const PRODUCTS_FILE = path.join(ROOT, 'data', 'products.json');
const MANIFEST_FILE = path.join(ROOT, 'data', 'nba-merge-manifest.json');
const IMG_BASE = 'https://img.pedimoscamis.com/';
const argv = process.argv.slice(2);

// "APELLIDO#N", "BUTLER Ⅲ #10", "JAQUEZ JR.#9", "CURRY#30#2974"
const TOKEN_RE = /([^\s#]+(?:\s+(?:Ⅲ|III|Ⅱ|II|Jr\.?|Sr\.?))?)\s*#\s*(\d+)(?:\s*#\s*\d+)*/i;

// Erratas del proveedor en los apellidos (no se muestran tal cual al cliente)
const TYPOS = {
  ALDRIDRGE: 'ALDRIDGE', ARKKANEN: 'MARKKANEN', BANCHERD: 'BANCHERO', BATLER: 'BUTLER', CHTISTIE: 'CHRISTIE',
  DINWDDIE: 'DINWIDDIE', GILGEOUSALEANDER: 'GILGEOUS-ALEXANDER', 'GILGEOUS-ALEANDER': 'GILGEOUS-ALEXANDER',
  GORDEN: 'GORDON', GRIFFEN: 'GRIFFIN', GARNRTT: 'GARNETT', HAEDEN: 'HARDEN', MCGRAY: 'McGRADY',
  NHOLMGREN: 'HOLMGREN', NOWITKI: 'NOWITZKI', NOWIZTKI: 'NOWITZKI', OLADIPOS: 'OLADIPO', PAULL: 'PAUL', PUAL: 'PAUL',
  'POTER JR.': 'PORTER JR.', RARRETT: 'BARRETT', SOCHAM: 'SOCHAN', TASCANO: 'TOSCANO', TOWN: 'TOWNS',
  WENBANYAMA: 'WEMBANYAMA', WESTBRROK: 'WESTBROOK', DONCIC: 'DONČIĆ', JOKIC: 'JOKIĆ',
};

function parsePlayer(nameEn) {
  const m = nameEn.match(TOKEN_RE);
  if (!m) return null;
  let name = m[1].toUpperCase().replace(/Ⅲ/g, 'III').replace(/Ⅱ/g, 'II').replace(/\s+/g, ' ').trim();
  name = TYPOS[name] || name;
  if (name === 'McGRADY') name = 'McGRADY';
  const base = (nameEn.slice(0, m.index) + ' ' + nameEn.slice(m.index + m[0].length)).replace(/\s+/g, ' ').trim();
  return { name, number: m[2], base };
}

const keyOf = u => (u ? u.replace(IMG_BASE, '') : null);
const photosOf = p => [p.img, ...(p.gallery || [])].filter(Boolean);
const isNba = p => (p.cats || []).includes('nba');

function plan(products) {
  const nba = products.filter(isNba);
  const groups = new Map();
  const loose = [];
  for (const p of nba) {
    // Sin jugador: camiseta lisa. Entra como variante "sin nombre" si hay un grupo con su mismo nombre
    const pl = parsePlayer(p.nameEn)
      || { name: '', number: '', base: p.nameEn.replace(/\s+/g, ' ').trim(), blank: true };
    const k = [pl.base.toLowerCase(), (p.cats || []).join(), p.type, p.priceUsd, (p.sizes || []).join()].join('|');
    (groups.get(k) || groups.set(k, []).get(k)).push({ p, pl });
  }

  const keep = new Map();      // id → producto nuevo (sustituye al original)
  const removeIds = new Set(); // ids de álbumes que desaparecen como artículo
  const report = { groups: 0, merged: 0, singles: 0, duplicatesOnly: 0 };
  const samples = [];

  for (const members of groups.values()) {
    if (members.length === 1 || members.every(m => m.pl.blank)) {
      for (const m of members) loose.push(m.p);
      report.singles += members.length;
      continue;
    }
    // Variantes únicas (jugador+dorsal); álbumes repetidos se descartan
    const seen = new Map();
    for (const m of members) {
      const k = m.pl.name + '#' + m.pl.number;
      if (!seen.has(k)) seen.set(k, m);
    }
    const uniq = [...seen.values()];
    // Conservado: más fotos; a igualdad, el primero
    const rep = members.slice().sort((a, b) => photosOf(b.p).length - photosOf(a.p).length)[0];
    const second = rep.p.gallery && rep.p.gallery[0]
      ? rep.p.gallery[0]
      : (uniq.find(u => u.p.id !== rep.p.id) || {}).p?.img;
    const np = { ...rep.p };
    delete np.gallery;
    np.img = rep.p.img;
    if (second && second !== np.img) np.gallery = [second];
    if (uniq.length >= 2) {
      np.nameEn = np.nameEs = rep.pl.base;
      np.variants = uniq
        .map(u => ({ id: u.p.id, name: u.pl.name, number: u.pl.number }))
        .sort((a, b) => a.name.localeCompare(b.name) || (+a.number) - (+b.number));
      report.merged++;
    } else {
      report.duplicatesOnly++;
    }
    report.groups++;
    keep.set(rep.p.id, np);
    for (const m of members) if (m.p.id !== rep.p.id) removeIds.add(m.p.id);
    if (samples.length < 8) samples.push({ article: np.nameEn, variants: (np.variants || []).length, albums: members.length });
  }

  // Sueltos: solo recortar a 2 fotos
  for (const p of loose) {
    if ((p.gallery || []).length > 1) keep.set(p.id, { ...p, gallery: p.gallery.slice(0, 1) });
  }
  return { keep, removeIds, report, samples, nbaCount: nba.length };
}

async function listR2() {
  const { S3Client, ListObjectsV2Command } = require('@aws-sdk/client-s3');
  const c = new S3Client({
    region: 'auto',
    endpoint: process.env.R2_ENDPOINT || 'https://6600c8fee14f863b13c7b9bba8869364.r2.cloudflarestorage.com',
    credentials: { accessKeyId: process.env.R2_ACCESS_KEY_ID, secretAccessKey: process.env.R2_SECRET_ACCESS_KEY },
  });
  const out = []; let t;
  do {
    const r = await c.send(new ListObjectsV2Command({ Bucket: process.env.R2_BUCKET || 'pedimoscamis', ContinuationToken: t, MaxKeys: 1000 }));
    for (const o of r.Contents || []) out.push({ key: o.Key, size: o.Size });
    t = r.IsTruncated ? r.NextContinuationToken : null;
  } while (t);
  return { c, objects: out };
}

async function main() {
  const raw = fs.readFileSync(PRODUCTS_FILE, 'utf8');
  const products = JSON.parse(raw);

  if (argv.includes('--delete-r2')) {
    const mf = JSON.parse(fs.readFileSync(MANIFEST_FILE, 'utf8'));
    const { DeleteObjectsCommand } = require('@aws-sdk/client-s3');
    // Red de seguridad: nada de lo que referencia hoy products.json se borra
    const live = new Set();
    for (const p of products) for (const u of photosOf(p)) live.add(keyOf(u));
    const keys = mf.deleteKeys.filter(k => !live.has(k));
    if (keys.length !== mf.deleteKeys.length) console.log(`⚠ ${mf.deleteKeys.length - keys.length} claves siguen referenciadas: no se borran`);
    const { c } = await listR2();
    const bucket = process.env.R2_BUCKET || 'pedimoscamis';
    let done = 0;
    for (let i = 0; i < keys.length; i += 500) {
      const batch = keys.slice(i, i + 500);
      const r = await c.send(new DeleteObjectsCommand({ Bucket: bucket, Delete: { Objects: batch.map(Key => ({ Key })), Quiet: true } }));
      if (r.Errors && r.Errors.length) throw new Error('Errores al borrar: ' + JSON.stringify(r.Errors.slice(0, 3)));
      done += batch.length;
      console.log(`borradas ${done}/${keys.length}`);
    }
    return;
  }

  const { keep, removeIds, report, samples, nbaCount } = plan(products);
  const out = [];
  const taken = new Set();
  for (const p of products) {
    if (removeIds.has(p.id)) continue;
    const np = keep.get(p.id) || p;
    out.push(np);
  }
  // Nombres únicos (favoritos y carrito van por nombre)
  const nameCount = new Map();
  for (const p of out) nameCount.set(p.nameEn, (nameCount.get(p.nameEn) || 0) + 1);
  // Solo colisiones nuevas (hay nombres repetidos que ya existían antes en el catálogo)
  const before = new Map();
  for (const p of products) before.set(p.nameEn, (before.get(p.nameEn) || 0) + 1);
  const collisions = [...nameCount].filter(([n, c]) => c > 1 && c > (before.get(n) || 0));

  // Claves de R2 a borrar: todo objeto NBA que ya no referencie ningún producto
  const nbaIds = new Set(products.filter(isNba).map(p => p.id));
  const live = new Set();
  for (const p of out) for (const u of photosOf(p)) live.add(keyOf(u));
  const { objects } = await listR2();
  const del = [];
  let bytes = 0;
  for (const o of objects) {
    const m = o.key.match(/(?:^|\/)(\d{6,})(?:\.webp|_)/);
    if (!m || !nbaIds.has(m[1]) || live.has(o.key)) continue;
    del.push(o.key); bytes += o.size;
  }

  console.log(`NBA antes: ${nbaCount} · después: ${out.filter(isNba).length} (−${removeIds.size}) · catálogo: ${products.length} → ${out.length}`);
  console.log('Grupos:', report);
  console.log('Muestras:', samples);
  console.log(`Nombres repetidos tras agrupar: ${collisions.length}`, collisions.slice(0, 5));
  console.log(`R2: se borrarían ${del.length} objetos (${(bytes / 1e6).toFixed(0)} MB); se conservan ${[...live].filter(k => k && out.some(p => photosOf(p).some(u => keyOf(u) === k) && isNba(p))).length} fotos NBA`);

  fs.writeFileSync(MANIFEST_FILE, JSON.stringify({
    generatedAt: new Date().toISOString(),
    merged: Object.fromEntries([...keep].filter(([, p]) => p.variants).map(([id, p]) => [id, p.variants.map(v => v.id)])),
    removedAlbums: [...removeIds],
    deleteKeys: del,
  }));

  if (argv.includes('--apply')) {
    if (collisions.length) throw new Error('Hay nombres repetidos: revisa antes de aplicar');
    fs.writeFileSync(PRODUCTS_FILE, JSON.stringify(out, null, 2) + (raw.endsWith('\n') ? '\n' : ''));
    console.log('products.json actualizado.');
  } else {
    console.log('Simulación: no se ha escrito products.json (usa --apply).');
  }
}

main().catch(e => { console.error('FATAL:', e.message); process.exit(1); });
