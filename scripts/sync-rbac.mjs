/**
 * Recopie les modules de `@eduram/shared` dans le miroir consommé par l'app web.
 *
 * Create React App ne résout pas les imports `.js` explicites d'un workspace
 * externe, d'où ce miroir sous `apps/web/src/shared/rbac`. Le script retire les
 * extensions et marque les fichiers comme générés pour qu'on ne les édite pas
 * directement. Lancer `npm run sync:rbac` après toute modification de
 * `packages/shared/src`.
 */
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const racine = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const source = join(racine, 'packages', 'shared', 'src');
const cible = join(racine, 'apps', 'web', 'src', 'shared', 'rbac');

const ENTETE = [
  '/*',
  ' * Fichier généré par `npm run sync:rbac`.',
  ' * Source : packages/shared/src - ne pas modifier ici.',
  ' */',
  '',
].join('\n');

function retirerExtensions(contenu) {
  return contenu.replace(/(from\s+['"]\.\/[A-Za-z0-9_-]+)\.js(['"])/g, '$1$2');
}

const fichiers = (await readdir(source)).filter(
  (nom) => nom.endsWith('.js') && !nom.endsWith('.test.js')
);

for (const nom of fichiers) {
  const contenu = await readFile(join(source, nom), 'utf8');
  await writeFile(join(cible, nom), ENTETE + retirerExtensions(contenu), 'utf8');
}

console.log(`sync:rbac - ${fichiers.length} fichier(s) copié(s) vers apps/web/src/shared/rbac`);
