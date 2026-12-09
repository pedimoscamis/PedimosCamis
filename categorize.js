/**
 * PedimosCamis? Categorizador
 * Lee products-raw.json y genera products.json con categorías, tallas y precios.
 */

const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, 'data');
const RAW_FILE = path.join(DATA_DIR, 'products-raw.json');
const OUT_FILE = path.join(DATA_DIR, 'products.json');

// ─── Reglas de categorización ────────────────────────────────────────────────

const CATEGORY_RULES = [
  {
    cat: 'laliga',
    keywords: [
      'real madrid', 'barcelona', 'atletico madrid', 'atletico de madrid',
      'betis', 'sevilla', 'bilbao', 'athletic bilbao', 'valencia', 'villarreal',
      'celta', 'osasuna', 'espanyol', 'malaga', 'zaragoza', 'valladolid',
      'oviedo', 'real sociedad', 'sociedad', 'santander', 'racing santander',
      'girona', 'la coruna', 'deportivo', 'cadiz', 'cordoba',
    ],
  },
  {
    cat: 'premier',
    keywords: [
      'manchester city', 'arsenal', 'liverpool', 'chelsea',
      'manchester united', 'man united', 'man city', 'tottenham', 'spurs',
      'newcastle', 'west ham', 'wolves', 'wolverhampton', 'leicester',
      'fulham', 'aston villa', 'leeds', 'everton', 'brighton',
      'crystal palace', 'bournemouth', 'nottingham',
      'sunderland',
    ],
  },
  {
    cat: 'seriea',
    keywords: [
      // Sin 'inter' ni 'roma' sueltos: casaban con "Internacional" y "Romania".
      'inter milan', 'internazionale', 'ac milan', 'napoli', 'as roma', 'roma ', 'lazio',
      'juventus', 'atalanta', 'fiorentina', 'venezia', 'parma',
    ],
  },
  {
    cat: 'bundesliga',
    keywords: [
      'bayern', 'dortmund', 'bvb', 'leverkusen', 'leipzig', 'rb leipzig',
      'frankfurt', 'eintracht', 'schalke', 'hamburg', 'hamburger', 'werder', 'bremen',
      'union berlin', 'koln', 'augsburg', 'hoffenheim', 'freiburg', 'mainz',
    ],
  },
  {
    cat: 'ligue1',
    keywords: [
      'psg', 'paris saint', 'marseille', 'lyon', 'lens', 'monaco', 'rennes',
      'rennais', 'metz', 'strasbourg',
    ],
  },
  {
    cat: 'selecciones',
    keywords: [
      'france', 'england', 'brasil', 'brazil', 'netherlands', 'holland',
      'germany', 'deutschland', 'portugal', 'spain', 'españa', 'argentina',
      'japan', 'italy', 'italia', 'usa', 'united states', 'belgium',
      'mexico', 'scotland', 'korea', 'south korea', 'uruguay', 'wales',
      'ireland', 'colombia', 'croatia', 'chile', 'norway', 'turkey', 'turkiye',
      'jamaica', 'morocco', 'ukraine', 'australia', 'haiti', 'paraguay',
      'ecuador', 'peru', 'greece', 'albania',
      'hungary', 'canada', 'sweden', 'congo',
      'bosnia', 'south africa', 'curacao', 'curaçao', 'venezuela',
      'equatorial guinea', 'cape verde', 'jordan', 'mali', 'malienne',
      'philippines', 'malaysia', 'iceland', 'costa rica', 'qatar',
      'united arab emirates', 'new zealand', 'el salvador', 'finland',
      'panama', 'uzbekistan', 'bolivia', 'guatemala', 'bulgaria', 'israel',
      'yemen', 'slovakia', 'slovenia', 'georgia', 'india', 'iraq', 'iran',
      'honduras', 'saudi arabia',
    ],
  },
  {
    // Clubes europeos sin liga propia — va ANTES de sudamerica para tener prioridad
    cat: 'europa',
    keywords: [
      'celtic', 'rangers', 'aberdeen', 'heart of midlothian',   // escoceses: no son Premier
      'aik', 'rosenborg', 'bodøglimt', 'bodo/glimt', 'bodo glimt',
      'red star belgrade', 'red star', 'crvena zvezda',
      'olympiacos', 'galatasaray', 'besiktas', 'fenerbahce',
      'porto', 'benfica', 'sporting cp', 'sporting lisbon',
      'ajax', 'psv', 'anderlecht', 'bruges', 'club brugge',
    ],
  },
  {
    cat: 'sudamerica',
    keywords: [
      'flamengo', 'palmeiras', 'corinthians', 'sao paulo', 'fluminense',
      'atletico mineiro', 'atletico paranaense', 'botafogo', 'vasco', 'santos',
      'cruzeiro', 'gremio', 'grêmio', 'internacional', 'river plate',
      'boca juniors', 'boca', 'racing club', 'independiente', 'estudiantes',
      'san lorenzo', 'colo colo', 'club america', 'club américa', 'chivas',
      'guadalajara', 'cruz azul', 'monterrey', 'atletico nacional', 'millonarios',
      'olimpo', 'olimpia', 'victoria', 'penarol',
      'new york city', 'nycfc', 'los angeles fc', 'lafc',
      'vancouver', 'whitecaps',
      // Selecciones CONCACAF/Centroamérica
      'guatemala', 'honduras', 'costa rica',
    ],
  },
  {
    cat: 'nba',
    keywords: [
      'nba', 'lakers', 'bulls', 'warriors', 'celtics', 'heat', 'knicks',
      'bucks', 'nets', 'suns', 'nuggets', 'mavericks', '76ers', 'sixers',
      'cavaliers', 'grizzlies', 'raptors', 'spurs', 'thunder', 'blazers',
      'trail blazers', 'magic', 'wizards', 'pelicans', 'jazz', 'kings',
      'pistons', 'hawks', 'hornets', 'pacers', 'timberwolves', 'rockets',
      'clippers', 'mitchellness', 'mitchell & ness',
    ],
  },
  {
    cat: 'nfl',
    keywords: ['nfl'],
  },
  {
    cat: 'streetwear',
    keywords: [
      'gallery dept', 'bape', 'amiri', 'palm angels', 'chrome hearts',
      'off white', 'off-white', 'hellstar', 'trapstar', 'sp5der', 'vlone',
      'rhude', 'fog', 'fear of god', 'corteiz', 'purple brand',
      'casablanca', 'ami paris', 'ih nom uh nit', 'denim tears',
    ],
  },
  {
    cat: 'windbreaker',
    keywords: ['windbreaker', 'wind breaker', 'cortavientos'],
  },
  {
    cat: 'kids',
    keywords: ['kid', 'baby', 'kids kit', 'youth', 'children', '9-12', '9–12'],
  },
  {
    cat: 'women',
    keywords: ['women', 'woman', 'female', 'ladies', 'mujer'],
  },
];

// Retro: palabra "Retro" explícita, año largo anterior a 2020,
// o temporada corta XX/YY donde ambos números NO estén en la década 2020-2029.
// Ejemplos retro:  98/99, 00/01, 84/85, 19/20
// Ejemplos NO retro: 20/21, 24/25, 25/26, 26/27
const RETRO_YEAR_RE  = /\b(19\d{2}|200[0-9]|201[0-9])\b/;
const SLASH_SEASON_RE = /\b(\d{2})\/(\d{2})\b/;
const MODERN_DECADE_RE = /\b(2[0-9])\/(2[0-9])\b/; // ambos en los 20 → temporada actual

function isRetro(name) {
  const n = name.toLowerCase();
  if (n.includes('retro')) return true;
  // Año largo (4 dígitos) anterior a 2020
  if (RETRO_YEAR_RE.test(name)) return true;
  // Temporada corta XX/YY: retro solo si alguno de los dos no pertenece a la década 2020s
  if (SLASH_SEASON_RE.test(name) && !MODERN_DECADE_RE.test(name)) return true;
  return false;
}

// ─── Detección de tallas ─────────────────────────────────────────────────────

const SIZE_RANGES = [
  { re: /S[-–]4XL|S\s*-\s*4XL/i,      sizes: ['S', 'M', 'L', 'XL', '2XL', '3XL', '4XL'] },
  { re: /S[-–]3XL|S\s*-\s*3XL/i,      sizes: ['S', 'M', 'L', 'XL', '2XL', '3XL'] },
  { re: /S[-–](XXL|2XL)|S\s*-\s*(XXL|2XL)/i, sizes: ['S', 'M', 'L', 'XL', '2XL'] },
  { re: /S[-–]XL|S\s*-\s*XL/i,        sizes: ['S', 'M', 'L', 'XL'] },
  { re: /16[-–：]28|size[：:]\s*16[-–]28/i, sizes: ['16', '18', '20', '22', '24', '26', '28'] },
  { re: /9[-–]12|size[：:]\s*9[-–]12/i,    sizes: ['9', '10', '11', '12'] },
];

const DEFAULT_SIZES = ['S', 'M', 'L', 'XL', '2XL'];

function detectSizes(name) {
  for (const { re, sizes } of SIZE_RANGES) {
    if (re.test(name)) return sizes;
  }
  return DEFAULT_SIZES;
}

// ─── Categorización ───────────────────────────────────────────────────────────

// Categorías válidas que el scraper puede enviar en yupooCategory
const VALID_CATS = new Set([
  'laliga', 'premier', 'seriea', 'bundesliga', 'ligue1', 'selecciones',
  'sudamerica', 'europa', 'retro', 'nba', 'nfl', 'streetwear',
  'windbreaker', 'kids', 'women', 'nuevatemporada',
]);

// Detecta la temporada 26/27 en cualquiera de sus formas escritas
const NEW_SEASON_RE = /26\/27|2026\/27|2026-27/;

// Categorías "overlay": se añaden ENCIMA de la liga real, nunca la reemplazan.
// Igual que 'retro' y 'nuevatemporada', 'women' y 'kids' deben coexistir
// con la liga/selección del producto.
const OVERLAY_CATS = new Set(['retro', 'nuevatemporada', 'women', 'kids']);

// Regex para detectar overlays por nombre (independiente de yupooCategory)
const WOMEN_NAME_RE = /\bwomen\b|\bwomen's\b|\bwoman\b|\bfemenin|\bfemale\b|\bmujer\b/i;
const KIDS_NAME_RE  = /\bkid\b|\bkids\b|\bbaby\b|\byouth\b|\bchildren\b|9[-–]12|9–12/i;

/**
 * Determina el array de categorías de un producto.
 *
 * Reglas:
 *  1. Se determina la categoría "base" (liga/deporte) ignorando los overlays.
 *     Si yupooCategory es 'women' o 'kids', se busca la liga igualmente por keywords.
 *  2. Si el producto es retro → 'retro' + liga (si detectada).
 *  3. Si contiene 26/27 → añadir 'nuevatemporada'.
 *  4. Si el nombre o yupooCategory indica mujer → añadir 'women'.
 *  5. Si el nombre o yupooCategory indica niños → añadir 'kids'.
 *  Resultado: un producto puede pertenecer a múltiples categorías simultáneamente.
 *  Ej: 'Brazil 2026 Women Home' → ['selecciones', 'nuevatemporada', 'women']
 */
function categorizeCats(name, yupooCategory) {
  const lower = name.toLowerCase();
  const result = new Set();

  // ── Paso 1: Determinar categoría liga/deporte base ──────────────────────────
  // yupooCategory solo se acepta como liga si NO es un overlay.
  // Excepción: "selecciones" es la categoría menos fiable del scraper (el
  // proveedor cruza clubes ahí con frecuencia — Arsenal, Augsburg, Club
  // América, etc.) así que si el nombre coincide con un club conocido de
  // otra liga, ese match por palabra clave gana sobre el yupooCategory.
  let leagueCat = null;
  if (yupooCategory && VALID_CATS.has(yupooCategory) && !OVERLAY_CATS.has(yupooCategory)) {
    if (yupooCategory === 'selecciones') {
      // No considerar categorías de exclusión (no son ligas de fútbol reales,
      // son solo el TIPO de prenda) ni "otros": si el override cae en una de
      // estas, el producto no es realmente un club de otra liga — se queda
      // en selecciones.
      const SKIP_OVERRIDE = new Set(['nfl', 'streetwear', 'windbreaker', 'otros', 'selecciones']);
      for (const { cat, keywords } of CATEGORY_RULES) {
        if (OVERLAY_CATS.has(cat) || SKIP_OVERRIDE.has(cat)) continue;
        if (keywords.some(kw => lower.includes(kw))) { leagueCat = cat; break; }
      }
    }
    if (!leagueCat) leagueCat = yupooCategory;
  }
  // Detección por keywords (saltando categorías overlay para no contaminar la liga).
  // "selecciones" se comprueba en último lugar: un club concreto (p.ej. "Chivas
  // USA") es una coincidencia más específica que el nombre genérico de un país
  // que pueda aparecer en el mismo nombre (p.ej. "USA").
  if (!leagueCat) {
    // Prendas/tipo de producto, no ligas reales — deben quedar fuera de esta
    // comprobación "más específica gana"; si no, un "Corteiz"/"Windbreaker"
    // suelto en el nombre de una selección se lleva el producto a una
    // categoría de exclusión por error.
    const SKIP_SPECIFIC = new Set(['nfl', 'streetwear', 'windbreaker', 'selecciones']);
    for (const { cat, keywords } of CATEGORY_RULES) {
      if (OVERLAY_CATS.has(cat) || SKIP_SPECIFIC.has(cat)) continue;
      for (const kw of keywords) {
        if (lower.includes(kw)) { leagueCat = cat; break; }
      }
      if (leagueCat) break;
    }
    if (!leagueCat) {
      for (const { cat, keywords } of CATEGORY_RULES) {
        if (!SKIP_SPECIFIC.has(cat) || OVERLAY_CATS.has(cat)) continue;
        if (keywords.some(kw => lower.includes(kw))) { leagueCat = cat; break; }
      }
    }
  }
  if (!leagueCat) leagueCat = 'otros';

  // ── Paso 2: Retro ───────────────────────────────────────────────────────────
  if (isRetro(name)) {
    result.add('retro');
    if (leagueCat !== 'otros') result.add(leagueCat);
  } else {
    result.add(leagueCat);
  }

  // ── Paso 3: Overlays aditivos ───────────────────────────────────────────────
  // Nueva temporada 26/27
  if (NEW_SEASON_RE.test(name)) result.add('nuevatemporada');

  // Mujer: overlay — se añade si el nombre lo indica O si el scraper lo clasificó como women
  if (WOMEN_NAME_RE.test(name) || yupooCategory === 'women') result.add('women');

  // Niños: overlay — se añade si el nombre lo indica O si el scraper lo clasificó como kids
  if (KIDS_NAME_RE.test(name) || yupooCategory === 'kids') result.add('kids');

  return [...result];
}

// ─── Precios base ─────────────────────────────────────────────────────────────

function getPrice(cats, name) {
  if (cats.includes('retro') || name.toLowerCase().includes('retro')) return 13;
  return 8;
}

// ─── Procesado principal ──────────────────────────────────────────────────────

function main() {
  console.log('=== PedimosCamis? Categorizador ===');

  if (!fs.existsSync(RAW_FILE)) {
    console.error(`Error: No se encontró ${RAW_FILE}`);
    console.error('Ejecuta primero: node scraper.js');
    process.exit(1);
  }

  const rawAll = JSON.parse(fs.readFileSync(RAW_FILE, 'utf-8'));

  // Excluir categorías que no son fútbol: NFL, Streetwear, Windbreaker.
  const EXCLUDED_CATS = new Set(['nfl', 'streetwear', 'windbreaker']);
  const raw = rawAll.filter(p => {
    const cats = categorizeCats(p.name, p.yupooCategory);
    return !cats.some(c => EXCLUDED_CATS.has(c));
  });
  const excludedCount = rawAll.length - raw.length;
  if (excludedCount > 0) {
    console.log(`Excluidos por no ser fútbol (NFL/Streetwear/Windbreaker): ${excludedCount}`);
  }
  console.log(`Productos a procesar: ${raw.length}`);

  // ── Cargar catálogo existente para preservar imágenes ya migradas ─────────
  // Si un producto ya tiene imagen fuera de Yupoo (Cloudinary, R2, o cualquier
  // otro CDN al que hayamos migrado), se conserva aunque el scraper traiga
  // null o un hotlink de Yupoo distinto. Solo se sobreescribe si la imagen
  // existente sigue apuntando a yupoo.com (producto nuevo o sin migrar aún).
  //
  // También se preservan íntegros los productos del catálogo anterior que no
  // aparezcan en products-raw.json — vienen de otras fuentes (lotes manuales,
  // scrapers de otros proveedores) y products-raw.json no los conoce, así que
  // regenerar el catálogo solo a partir del raw los borraría por completo.
  const existingImgById = new Map();
  const existingById     = new Map();
  if (fs.existsSync(OUT_FILE)) {
    try {
      const existing = JSON.parse(fs.readFileSync(OUT_FILE, 'utf-8'));
      for (const p of existing) {
        if (!p.id) continue;
        existingById.set(String(p.id), p);
        if (p.img && !p.img.includes('yupoo.com')) {
          existingImgById.set(String(p.id), p.img);
        }
      }
      console.log(`Imágenes ya migradas preservadas del catálogo anterior: ${existingImgById.size}`);
    } catch (e) {
      console.warn('No se pudo leer el catálogo anterior — se usarán las imágenes del scraper.');
    }
  }

  // Estadísticas de cobertura de yupooCategory
  const withYupooCategory = raw.filter(p => p.yupooCategory).length;
  console.log(`Con yupooCategory del scraper: ${withYupooCategory} (${Math.round(withYupooCategory / raw.length * 100)}%)`);

  const products = raw.map(p => {
    const cats = categorizeCats(p.name, p.yupooCategory);
    const sizes = detectSizes(p.name);
    const priceUsd = getPrice(cats, p.name);
    const type = cats.includes('retro') ? 'retro' : 'normal';

    // Imagen: prioridad → CDN ya migrado → lo que trajo el scraper → null
    const img = existingImgById.get(String(p.id)) || p.img || null;

    // Preservar campos que solo existen tras post-procesos posteriores
    // (galería de fotos, nombre ya editado a mano, fecha de alta en NUESTRO
    // catálogo…) — de lo contrario cada regeneración desde el raw los borra.
    const prev = existingById.get(String(p.id));

    return {
      id: p.id,
      nameEs: prev?.nameEs || p.name,
      nameEn: prev?.nameEn || p.name,
      cats,
      type,
      priceUsd,
      yupooCategory: p.yupooCategory || null,   // conservar para trazabilidad
      yupooUrl: p.yupooUrl,
      img,
      photos: p.photos || 0,
      sizes,
      ...(prev?.gallery ? { gallery: prev.gallery } : {}),
      addedAt: prev?.addedAt ?? Date.now(),
    };
  });

  // ── Reincorporar productos huérfanos ───────────────────────────────────────
  // Productos del catálogo anterior cuyo id no aparece en products-raw.json
  // (lotes manuales, otros scrapers). Se conservan tal cual, sin recategorizar,
  // salvo que ya estén excluidos por no ser fútbol.
  const rawIds = new Set(rawAll.map(p => String(p.id)));
  let orphansRestored = 0;
  for (const [id, p] of existingById) {
    if (rawIds.has(id)) continue;
    if ((p.cats || []).some(c => EXCLUDED_CATS.has(c))) continue;
    products.push(p);
    orphansRestored++;
  }
  if (orphansRestored > 0) {
    console.log(`Productos huérfanos reincorporados (no vienen del scraper): ${orphansRestored}`);
  }

  // Estadísticas — un producto puede contar en varias categorías
  const stats = {};
  for (const p of products) {
    for (const c of p.cats) {
      stats[c] = (stats[c] || 0) + 1;
    }
  }
  console.log('\nDistribución por categoría (productos que incluyen cada cat):');
  for (const [cat, count] of Object.entries(stats).sort((a, b) => b[1] - a[1])) {
    console.log(`  ${cat.padEnd(14)}: ${count}`);
  }

  // Muestra algunos ejemplos de multi-categoría
  const multi = products.filter(p => p.cats.length > 1);
  console.log(`\nProductos con múltiples categorías: ${multi.length}`);
  multi.slice(0, 5).forEach(p => console.log(`  [${p.cats.join(', ')}] ${p.nameEn.substring(0, 60)}...`));

  fs.writeFileSync(OUT_FILE, JSON.stringify(products, null, 2), 'utf-8');
  console.log(`\nGuardado: ${OUT_FILE} (${products.length} productos)`);
}

main();
