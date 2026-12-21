const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const svgIn = fs.readFileSync(path.join(root, 'src/assets/carte-rdc.svg'), 'utf8');
const match = svgIn.match(/<path d="([^"]+)"/);
if (!match) {
  console.error('Chemin SVG introuvable');
  process.exit(1);
}

const d = match[1];

const outlineSvg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 460 399" fill="none">
  <path d="${d}" fill="none" stroke="#ffffff" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>
</svg>
`;

fs.writeFileSync(path.join(root, 'src/assets/carte-rdc-outline.svg'), outlineSvg);

const component = `/** Contour RDC - fond transparent, traits blancs (tracé depuis la silhouette). */
export const CARTE_RDC_PATH = ${JSON.stringify(d)};

export function CarteRdc({ className = '' }) {
  return (
    <svg
      className={className}
      viewBox="0 0 460 399"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Carte de la République démocratique du Congo"
    >
      <path
        d={CARTE_RDC_PATH}
        fill="none"
        stroke="#ffffff"
        strokeWidth="3.5"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
    </svg>
  );
}

export default CarteRdc;
`;

fs.writeFileSync(path.join(root, 'src/shared/components/icons/CarteRdc.js'), component);

console.log('OK - SVG outline + composant CarteRdc générés');
