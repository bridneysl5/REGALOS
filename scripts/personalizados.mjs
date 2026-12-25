// ---------------------------------------------------------------------------
// Busca las páginas hechas a medida y reescribe src/personalizados.js con lo
// que encuentre. El panel las muestra en la pestaña "Personalizados".
//
// Para agregar algo: crea una carpeta con su index.html y listo.
//
//   public/cuentos/victor/index.html          -> Cuento
//   public/personalizados/boda-ana/index.html -> Otros (o el tipo que indique)
//
// El título sale del <title> de la página. En el <head> se puede indicar:
//
//   <meta name="momentos:tipo" content="Invitación">
//   <meta name="momentos:para" content="Ana y Luis">
//
//   npm run personalizados  -> actualiza la lista a mano
//   npm run dev/build       -> ya lo corren solos
// ---------------------------------------------------------------------------

import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const destino = join(raiz, 'src', 'personalizados.js');

const CARPETAS = [
  { carpeta: 'cuentos', tipo: 'Cuento' },
  { carpeta: 'personalizados', tipo: 'Otros' },
];

const limpiar = (t = '') =>
  t.replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();

const meta = (html, nombre) =>
  limpiar(html.match(new RegExp(`<meta\\s+name="momentos:${nombre}"\\s+content="([^"]*)"`, 'i'))?.[1]);

const lista = [];
for (const { carpeta, tipo } of CARPETAS) {
  const base = join(raiz, 'public', carpeta);
  if (!existsSync(base)) continue;
  for (const entrada of readdirSync(base, { withFileTypes: true })) {
    const archivo = join(base, entrada.name, 'index.html');
    if (!entrada.isDirectory() || !existsSync(archivo)) continue;
    const html = readFileSync(archivo, 'utf8');
    lista.push({
      id: `${carpeta}/${entrada.name}`,
      tipo: meta(html, 'tipo') || tipo,
      titulo: limpiar(html.match(/<title>([\s\S]*?)<\/title>/i)?.[1]) || entrada.name,
      // Los cuentos ya traen "Para Víctor" en la dedicatoria.
      para: meta(html, 'para') || limpiar(html.match(/<p class="lead">Para ([\s\S]*?)<\/p>/)?.[1]),
      ruta: `/${carpeta}/${entrada.name}/`,
    });
  }
}

lista.sort((a, b) => a.tipo.localeCompare(b.tipo, 'es') || a.titulo.localeCompare(b.titulo, 'es'));

const contenido = `// Generado por scripts/personalizados.mjs — no lo edites a mano.
// Para agregar algo, crea su carpeta en public/cuentos/ o public/personalizados/
// y vuelve a correr \`npm run personalizados\` (o simplemente \`npm run dev\`).

export const PERSONALIZADOS = [
${lista.map((p) => `  ${JSON.stringify(p)},`).join('\n')}
];
`;

writeFileSync(destino, contenido, 'utf8');
console.log(`[personalizados] ${lista.length} página(s) en la lista.`);
