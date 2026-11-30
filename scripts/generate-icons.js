// Génère les 7 icônes PNG 256x256 du menu Yeria à partir du SVG source.
// Usage: node scripts/generate-icons.js
// Utilise resvg-js si disponible, sinon genлуration via canvas natif non requise :
// ce script repose sur @resvg/resvg-js (installé à la volée si absent).
const fs = require('fs');
const path = require('path');

const ICONS_DIR = path.join(__dirname, '..', 'public', 'icons');
const OUT_DIR = ICONS_DIR;

const icons = [
  ['browse-machines', '#16a34a', '#15803d', 'grid'],
  ['search-machine', '#2563eb', '#1d4ed8', 'magnifier'],
  ['new-machine', '#d97706', '#b45309', 'tractor'],
  ['new-request', '#7c3aed', '#6d28d9', 'document'],
  ['my-orders', '#0891b2', '#0e7490', 'list'],
  ['disputes', '#dc2626', '#b91c1c', 'alert'],
  ['about', '#475569', '#334155', 'info'],
];

function glyph(type) {
  switch (type) {
    case 'grid':
      return `
    <g fill="#ffffff">
      <rect x="66" y="66" width="60" height="60" rx="14"/>
      <rect x="134" y="66" width="60" height="60" rx="14"/>
      <rect x="66" y="134" width="60" height="60" rx="14"/>
      <rect x="134" y="134" width="60" height="60" rx="14"/>
    </g>
    <g fill="URLG">
      <circle cx="96" cy="96" r="14"/>
      <circle cx="164" cy="96" r="14"/>
      <circle cx="96" cy="164" r="14"/>
      <circle cx="164" cy="164" r="14"/>
    </g>`;
    case 'magnifier':
      return `
    <circle cx="112" cy="112" r="46" fill="none" stroke="#ffffff" stroke-width="20"/>
    <line x1="150" y1="150" x2="196" y2="196" stroke="#ffffff" stroke-width="24" stroke-linecap="round"/>`;
    case 'tractor':
      return `
    <g fill="#ffffff">
      <rect x="48" y="116" width="86" height="48" rx="12"/>
      <rect x="80" y="62" width="32" height="64" rx="8"/>
      <rect x="136" y="96" width="56" height="32" rx="8"/>
      <circle cx="72" cy="184" r="32"/>
      <circle cx="172" cy="174" r="46"/>
    </g>
    <circle cx="172" cy="174" r="20" fill="URLG"/>
    <circle cx="72" cy="184" r="14" fill="URLG"/>`;
    case 'document':
      return `
    <rect x="64" y="42" width="104" height="142" rx="14" fill="#ffffff"/>
    <g stroke="URLG" stroke-width="12" stroke-linecap="round">
      <line x1="86" y1="82" x2="148" y2="82"/>
      <line x1="86" y1="112" x2="148" y2="112"/>
      <line x1="86" y1="142" x2="126" y2="142"/>
    </g>
    <rect x="152" y="106" width="40" height="88" rx="8" transform="rotate(35 172 150)" fill="#ffffff"/>`;
    case 'list':
      return `
    <g stroke="#ffffff" stroke-width="16" stroke-linecap="round">
      <line x1="60" y1="80" x2="200" y2="80"/>
      <line x1="60" y1="128" x2="200" y2="128"/>
      <line x1="60" y1="176" x2="152" y2="176"/>
    </g>
    <g fill="#ffffff">
      <circle cx="60" cy="80" r="16"/>
      <circle cx="60" cy="128" r="16"/>
      <circle cx="60" cy="176" r="16"/>
    </g>`;
    case 'alert':
      return `
    <path d="M128 48 L224 200 H32 Z" fill="#ffffff"/>
    <rect x="118" y="104" width="20" height="52" rx="10" fill="URLG"/>
    <circle cx="128" cy="182" r="12" fill="URLG"/>`;
    case 'info':
      return `
    <circle cx="128" cy="128" r="80" fill="none" stroke="#ffffff" stroke-width="20"/>
    <circle cx="128" cy="92" r="14" fill="#ffffff"/>
    <rect x="118" y="116" width="20" height="64" rx="10" fill="#ffffff"/>`;
    default:
      return '';
  }
}

function svgFor([name, c1, c2, glyphType]) {
  const grad = `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs>`;
  const body = glyph(glyphType).replaceAll('URLG', 'url(#g)');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">${grad}
  <rect x="0" y="0" width="256" height="256" rx="56" fill="url(#g)"/>${body}
</svg>
`;
}

async function main() {
  let Resvg;
  try {
    ({ Resvg } = require('@resvg/resvg-js'));
  } catch {
    console.error('@resvg/resvg-js est requis : npm install --save-dev @resvg/resvg-js');
    process.exit(1);
  }

  if (!fs.existsSync(ICONS_DIR)) fs.mkdirSync(ICONS_DIR, { recursive: true });

  for (const def of icons) {
    const svg = svgFor(def);
    const resvg = new Resvg(svg, { fitTo: { mode: 'width', value: 256 } });
    const png = resvg.render().asPng();
    const out = path.join(OUT_DIR, `${def[0]}.png`);
    fs.writeFileSync(out, png);
    console.log('OK', out, png.length, 'octets');
  }

  // Nettoyage des anciens SVG remplacés par les PNG
  for (const f of fs.readdirSync(ICONS_DIR)) {
    if (f.endsWith('.svg')) {
      fs.unlinkSync(path.join(ICONS_DIR, f));
      console.log('Supprimé', f);
    }
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
