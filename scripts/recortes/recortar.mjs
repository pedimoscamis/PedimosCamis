// Uso de un solo paso (CI): descarga fotos de producto, quita el fondo y deja webp con alfa en scripts/recortes/out/
import { removeBackground } from '@imgly/background-removal-node';
import sharp from 'sharp';
import fs from 'node:fs';
const lista = JSON.parse(fs.readFileSync('scripts/recortes/lista.json', 'utf8'));
fs.mkdirSync('scripts/recortes/out', { recursive: true });
fs.mkdirSync('scripts/recortes/orig', { recursive: true });
for (const { id, url } of lista) {
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const png = await sharp(Buffer.from(await res.arrayBuffer())).png().toBuffer();
    await sharp(png).resize({ height: 500 }).jpeg().toFile(`scripts/recortes/orig/${id}.jpg`);
    const blob = await removeBackground(new Blob([png], { type: 'image/png' }), { model: 'medium', output: { format: 'image/png' } });
    const cut = Buffer.from(await blob.arrayBuffer());
    await sharp(cut).trim({ threshold: 10 }).resize({ height: 700, withoutEnlargement: true }).webp({ quality: 82, alphaQuality: 90 }).toFile(`scripts/recortes/out/${id}.webp`);
    console.log('ok', id);
  } catch (e) { console.log('fallo', id, e.message); }
}
