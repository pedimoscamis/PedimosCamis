'use strict';
/**
 * Parser de títulos de chándal de dongshanstore.x.yupoo.com → producto.
 *
 * Los títulos vienen en chino con un sufijo inglés opcional, p. ej.:
 *   "A26164# 2627长拉巴西宝兰配黄绿-Brazil"
 *   "B26136# 2627半拉AC红色-AC Milan"
 *   "E26270# 2627长拉巴西宝兰配黄绿童装-Brazil"
 * Formato: {código}# {temporada AABB}{tipo}{equipo}{colores}{童装?}-{equipo en inglés}
 *
 * Igual que el agente de camisetas: ante la duda NO se añade (verdict 'review').
 * El alcance de equipos es el de agent/teams.js (5 ligas, selecciones y los
 * clubes europeos de la lista); los clubes chinos se traducen aquí a esos
 * nombres canónicos.
 */
const { TEAMS } = require('./teams');

// Alcance por nombre canónico (de teams.js)
const SCOPE = new Map(TEAMS.map(([scope, canonical]) => [canonical, scope]));

// ─── Equipos en chino → nombre canónico de teams.js ('out' = fuera de alcance)
// Se busca de más largo a más corto y cada coincidencia "consume" su texto,
// así 巴西国际 (Internacional) no se confunde con 巴西 (Brasil).
const ZH_TEAMS = [
  // LaLiga
  ['皇马', 'Real Madrid'], ['巴塞', 'Barcelona'], ['巴萨', 'Barcelona'], ['马竞', 'Atletico Madrid'],
  ['皇家社会', 'Real Sociedad'], ['毕尔巴鄂', 'Athletic Club'], ['塞维利亚', 'Sevilla'], ['贝蒂斯', 'Real Betis'], ['瓦伦西亚', 'Valencia'],
  // Premier
  ['阿森纳', 'Arsenal'], ['曼联', 'Manchester United'], ['曼城', 'Manchester City'], ['切尔西', 'Chelsea'],
  ['利物浦', 'Liverpool'], ['利物', 'Liverpool'], ['热刺', 'Tottenham Hotspur'], ['纽卡斯尔', 'Newcastle United'], ['纽卡', 'Newcastle United'],
  ['阿斯顿维拉', 'Aston Villa'], ['维拉', 'Aston Villa'],
  // Serie A
  ['AC米兰', 'AC Milan'], ['国际米兰', 'Inter Milan'], ['尤文图斯', 'Juventus'], ['尤文', 'Juventus'], ['尤', 'Juventus'],
  ['那不勒斯', 'Napoli'], ['罗马', 'Roma'], ['拉齐奥', 'Lazio'],
  // Bundesliga
  ['拜仁', 'Bayern Munich'], ['多特蒙德', 'Borussia Dortmund'], ['多特', 'Borussia Dortmund'], ['勒沃库森', 'Bayer Leverkusen'],
  // Ligue 1
  ['乔丹巴黎', 'Paris Saint-Germain'], ['耐克巴黎', 'Paris Saint-Germain'], ['巴黎', 'Paris Saint-Germain'], ['马赛', 'Marseille'],
  // Europa
  ['阿贾克斯', 'Ajax'], ['本菲卡', 'Benfica'], ['本菲', 'Benfica'], ['波尔图', 'Porto'], ['凯尔特人', 'Celtic'],
  // Selecciones
  ['乔丹巴西', 'Brazil'], ['巴西', 'Brazil'], ['阿根廷', 'Argentina'], ['德国', 'Germany'], ['法国', 'France'],
  ['意大利', 'Italy'], ['葡萄牙', 'Portugal'], ['西班牙', 'Spain'], ['英格兰', 'England'], ['荷兰', 'Netherlands'],
  ['韩国', 'South Korea'], ['日本', 'Japan'], ['哥伦比亚', 'Colombia'], ['塞内加尔', 'Senegal'], ['沙特', 'Saudi Arabia'],
  ['阿尔及利亚', 'Algeria'], ['墨西哥', 'Mexico'], ['摩洛哥', 'Morocco'], ['比利时', 'Belgium'], ['克罗地亚', 'Croatia'],
  ['乌拉圭', 'Uruguay'],
  // Fuera de alcance (clubes sudamericanos, MLS, Arabia…)
  ['巴西国际', 'out'], ['弗拉门戈', 'out'], ['弗拉门', 'out'], ['迈阿密', 'out'], ['克鲁塞罗', 'out'], ['克鲁赛罗', 'out'],
  ['博卡', 'out'], ['圣保罗', 'out'], ['科林蒂安', 'out'], ['利雅得', 'out'], ['河床', 'out'], ['帕尔梅拉斯', 'out'],
  ['格雷米奥', 'out'], ['格雷', 'out'], ['新月', 'out'], ['弗鲁米嫩塞', 'out'], ['弗鲁', 'out'], ['阿赫利', 'out'],
  ['达伽马', 'out'], ['桑托斯', 'out'], ['米内罗', 'out'], ['伊蒂哈德', 'out'], ['胜利', 'out'],
].sort((a, b) => b[0].length - a[0].length);

// "AC" suelto (sin 米兰) = AC Milan: "2627半拉AC红色"
const AC_RE = /AC(?![A-Za-z])/;
// 国米 = Inter, salvo cuando es "…国" + "米色" (德国米色 = Alemania beige)
const INTER_RE = /(?<![德法英韩美泰中])国米/;

// ─── Colores ────────────────────────────────────────────────────────────────
const ZH_COLORS = [
  ['迷彩', 'Camo'], ['彩色', 'Multicolor'], ['宝兰', 'Royal Blue'], ['宝蓝', 'Royal Blue'], ['彩兰', 'Sky Blue'], ['彩蓝', 'Sky Blue'], ['天兰', 'Sky Blue'], ['天蓝', 'Sky Blue'],
  ['湖兰', 'Lake Blue'], ['湖蓝', 'Lake Blue'], ['浅兰', 'Light Blue'], ['浅蓝', 'Light Blue'], ['深兰', 'Dark Blue'], ['深蓝', 'Dark Blue'],
  ['中兰', 'Blue'], ['藏青', 'Navy'], ['藏兰', 'Navy'], ['上青', 'Navy'], ['靛', 'Indigo'],
  ['深灰', 'Dark Grey'], ['浅灰', 'Light Grey'], ['花灰', 'Heather Grey'], ['灰', 'Grey'],
  ['墨绿', 'Dark Green'], ['深绿', 'Dark Green'], ['浅绿', 'Light Green'], ['嫩绿', 'Light Green'], ['果绿', 'Apple Green'],
  ['荧光绿', 'Neon Green'], ['草绿', 'Grass Green'], ['绿', 'Green'],
  ['土黄', 'Khaki'], ['泥黄', 'Mustard'], ['卡其', 'Khaki'], ['黄', 'Yellow'],
  ['枣红', 'Maroon'], ['酒红', 'Wine Red'], ['玫红', 'Rose'], ['红', 'Red'],
  ['米白', 'Off-White'], ['米色', 'Beige'], ['杏', 'Apricot'], ['白', 'White'], ['黑', 'Black'],
  ['浅紫', 'Lilac'], ['紫', 'Purple'], ['粉', 'Pink'], ['橙', 'Orange'], ['桔', 'Orange'], ['橘', 'Orange'],
  ['金', 'Gold'], ['银', 'Silver'], ['咖啡', 'Brown'], ['咖', 'Brown'], ['棕', 'Brown'],
  ['兰', 'Blue'], ['蓝', 'Blue'],
].sort((a, b) => b[0].length - a[0].length);

// ─── Tipo de chándal ────────────────────────────────────────────────────────
// Categorías del proveedor → tipo por defecto si el título no lo dice
const CATEGORY_KIND = {
  '322329': 'full',      // 夹克-jacket: cremallera completa (长拉)
  '322331': 'half',      // Long-sleeved training suit: media cremallera (半拉)
  '347310': 'hooded',    // 连帽夹克（长拉）: chaqueta con capucha
  '4912757': 'hoodie',   // 连帽夹克（半拉）: sudadera con capucha
  '322330': null,        // 童装 kids: el tipo sale del título
};
const KIDS_CATEGORY = '322330';
// Todos son conjuntos (parte de arriba + pantalón); el tipo decide la categoría de la tienda
const KIND_LABEL = { full: 'Jacket & Pants Set', half: 'Half-Zip Tracksuit', hooded: 'Hooded Jacket & Pants Set', hoodie: 'Hoodie & Pants Set', generic: 'Tracksuit' };
const KIND_CAT = { full: 'chaquetas', half: 'chandals', hooded: 'chaquetascapucha', hoodie: 'sudaderas', generic: 'chandals' };

const ADULT_SIZES = ['S', 'M', 'L', 'XL', '2XL'];
const KIDS_SIZES = ['10', '12', '14', '16', '18'];

// ─── Parser ─────────────────────────────────────────────────────────────────
/**
 * @param {string} title   título del álbum
 * @param {string} category id de la categoría Yupoo donde aparece
 * @returns {{verdict:'include'|'skip'|'review', reason:string, team, scope, season, kind, kids, colors:string[], nameEn}}
 */
function parseTracksuitTitle(title, category) {
  const raw = String(title).replace(/\s+/g, ' ').trim();
  const t = { title: raw, verdict: 'review', reason: '', team: null, scope: null, season: null, kind: null, kids: false, colors: [], nameEn: null };

  // Cuerpo: lo que va tras "{código}#", sin el sufijo inglés
  let body = raw.replace(/^[^#]*#\s*/, '');
  const suffixMatch = body.match(/[-–]+\s*([A-Za-z][A-Za-z .'\-]*)$/);
  body = body.replace(/[-–]+\s*[A-Za-z][A-Za-z .'\-]*$/, '').replace(/\s*[A-Za-z][A-Za-z .'\-]*$/, m => (AC_RE.test(m) ? m : ''));
  body = body.replace(/^[A-Z]\d+\s+/, '');                     // código repetido ("B2554 2526曼联")
  body = body.replace(/S\s*[-~–]\s*\d?X{0,3}L/gi, ' ');         // tallas S-2XL

  // Temporada: 4 cifras AABB con BB = AA+1 ("2627", "2021"; "26276" es una errata de 2627)
  const sm = body.match(/(\d{2})(\d{2})\d?/);
  if (sm && (+sm[2] === (+sm[1] + 1) % 100)) {
    const start = 2000 + +sm[1];
    if (start > 2026) { t.verdict = 'skip'; t.reason = `temporada-futura(${sm[0]})`; return t; }
    t.season = { label: `${start}/${sm[2]}`, start };
    body = body.replace(sm[0], ' ');
  } else if (/\d{3,}/.test(body)) {
    t.reason = 'temporada-ilegible'; return t;
  }

  // Tipo y niño
  t.kids = category === KIDS_CATEGORY || /童装/.test(body);
  if (/帽/.test(body)) {
    // 长拉帽子 = chaqueta con capucha · 半拉帽子 (o 帽子 a secas fuera de 347310) = sudadera
    t.kind = /半拉/.test(body) ? 'hoodie' : /长拉|长啦/.test(body) || category === '347310' ? 'hooded' : 'hoodie';
  }
  else if (/半拉/.test(body)) t.kind = 'half';
  else if (/长拉|长啦/.test(body)) t.kind = 'full';
  else t.kind = CATEGORY_KIND[category] || 'generic';
  body = body.replace(/长拉|长啦|半拉|帽子|帽|童装|背心|复古|款|圆领|高领|长袖|欧冠/g, ' ');

  // Equipo: diccionario chino (consumiendo texto) + "AC"
  const found = [];
  let rest = body;
  for (const [zh, canonical] of ZH_TEAMS) {
    if (rest.includes(zh)) { found.push(canonical); rest = rest.split(zh).join(' '); }
  }
  if (AC_RE.test(rest)) { found.push('AC Milan'); rest = rest.replace(AC_RE, ' '); }
  if (INTER_RE.test(rest)) { found.push('Inter Milan'); rest = rest.replace(INTER_RE, ' '); }
  // Sin equipo en chino: el sufijo inglés como último recurso
  if (!found.length && suffixMatch) {
    const en = EN_SUFFIX[suffixMatch[1].trim().toLowerCase()];
    if (en) found.push(en);
  }
  const distinct = [...new Set(found)];
  if (!distinct.length) { t.reason = 'equipo-desconocido'; return t; }
  if (distinct.length > 1) {
    if (distinct.every(c => c === 'out' || SCOPE.get(c) === 'out')) { t.verdict = 'skip'; t.reason = 'fuera-de-alcance'; return t; }
    t.reason = `varios-equipos(${distinct.join(' | ')})`; return t;
  }
  const team = distinct[0];
  if (team === 'out') { t.verdict = 'skip'; t.reason = 'fuera-de-alcance'; return t; }
  const scope = SCOPE.get(team);
  if (!scope) { t.reason = `equipo-sin-alcance(${team})`; return t; }
  if (scope === 'out') { t.verdict = 'skip'; t.reason = 'fuera-de-alcance'; return t; }
  t.team = team;
  t.scope = scope;

  // Colores, en orden de aparición y sin repetir (máx. 3)
  let colorText = rest;
  for (const [zh, en] of ZH_COLORS) {
    let i;
    while ((i = colorText.indexOf(zh)) !== -1) {
      t.colors.push({ i, en });
      colorText = colorText.slice(0, i) + '\u0000'.repeat(zh.length) + colorText.slice(i + zh.length);
    }
  }
  t.colors = [...new Set(t.colors.sort((a, b) => a.i - b.i).map(c => c.en))].slice(0, 3);

  t.nameEn = [
    t.season && t.season.label,
    team,
    t.kids ? 'Kids' : null,
    KIND_LABEL[t.kind],
    t.colors.join(' / ') || null,
  ].filter(Boolean).join(' ');
  t.verdict = 'include';
  t.reason = 'ok';
  return t;
}

// Sufijos ingleses del proveedor que no coinciden con el nombre canónico
const EN_SUFFIX = {
  'real madrid': 'Real Madrid', 'real madri': 'Real Madrid', barcelona: 'Barcelona', 'atletico madrid': 'Atletico Madrid',
  arsenal: 'Arsenal', chelsea: 'Chelsea', 'manchester united': 'Manchester United', 'manchester city': 'Manchester City',
  tottenham: 'Tottenham Hotspur', liverpool: 'Liverpool', 'ac milan': 'AC Milan', 'inter milan': 'Inter Milan',
  naples: 'Napoli', juventus: 'Juventus', 'bayern munich': 'Bayern Munich', dortmund: 'Borussia Dortmund',
  paris: 'Paris Saint-Germain', pari: 'Paris Saint-Germain', marseilles: 'Marseille', ajax: 'Ajax', benfica: 'Benfica', porto: 'Porto',
  argentina: 'Argentina', germany: 'Germany', brazil: 'Brazil', spain: 'Spain', france: 'France', italy: 'Italy',
  portugal: 'Portugal', england: 'England', netherlands: 'Netherlands', mexico: 'Mexico', colombia: 'Colombia', japan: 'Japan',
};

/** Producto del catálogo a partir del título ya clasificado. */
function buildTracksuitProduct(t, { id, yupooUrl, priceEur }) {
  return {
    id: String(id),
    nameEs: t.nameEn,
    nameEn: t.nameEn,
    cats: [KIND_CAT[t.kind]],
    type: 'chandal',
    priceUsd: priceEur,                // informativo: el precio real lo fija index.html (categoría chandals)
    yupooCategory: t.scope,            // liga/selección del equipo
    yupooUrl,
    supplier: 'dongshan',
    img: null,
    photos: 0,
    sizes: t.kids ? KIDS_SIZES : ADULT_SIZES,
    addedAt: Date.now(),
  };
}

module.exports = { parseTracksuitTitle, buildTracksuitProduct, CATEGORY_KIND, KIDS_CATEGORY };
