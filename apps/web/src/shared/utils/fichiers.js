// Préparation d'une pièce jointe avant l'envoi (PDF, JPG ou PNG, 3 Mo au plus).

export const TAILLE_MAX_PIECE = 3 * 1024 * 1024;
export const TYPES_PIECE = ['application/pdf', 'image/jpeg', 'image/png'];

const COTE_MAX_PHOTO = 2000;
const SEUIL_COMPRESSION = 1024 * 1024;

/** « 850 Ko », « 2,4 Mo ». */
export function formaterTaille(octets) {
  if (octets < 1024 * 1024) return `${Math.max(1, Math.round(octets / 1024))} Ko`;
  return `${(octets / (1024 * 1024)).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mo`;
}

function enBase64(blob) {
  return new Promise((resolve, reject) => {
    const lecteur = new FileReader();
    lecteur.onload = () => resolve(String(lecteur.result).split(',')[1] || '');
    lecteur.onerror = () => reject(new Error('Ce fichier n’a pas pu être lu.'));
    lecteur.readAsDataURL(blob);
  });
}

/** Réduit une photo de téléphone ; renvoie l'original si le navigateur ne sait pas faire. */
async function reduirePhoto(fichier) {
  const adresse = URL.createObjectURL(fichier);
  try {
    const image = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = reject;
      img.src = adresse;
    });
    const echelle = Math.min(1, COTE_MAX_PHOTO / Math.max(image.width, image.height));
    const toile = document.createElement('canvas');
    toile.width = Math.round(image.width * echelle);
    toile.height = Math.round(image.height * echelle);
    const dessin = toile.getContext('2d');
    // Le JPG n'a pas de transparence : fond blanc plutôt que noir.
    dessin.fillStyle = '#fff';
    dessin.fillRect(0, 0, toile.width, toile.height);
    dessin.drawImage(image, 0, 0, toile.width, toile.height);
    const reduit = await new Promise((resolve) => toile.toBlob(resolve, 'image/jpeg', 0.82));
    return reduit && reduit.size < fichier.size ? reduit : fichier;
  } catch {
    return fichier;
  } finally {
    URL.revokeObjectURL(adresse);
  }
}

/** Renvoie `{ nom, contenu, taille }` prêt à envoyer, ou lève une erreur affichable. */
export async function preparerPiece(fichier) {
  if (!TYPES_PIECE.includes(fichier.type)) {
    throw new Error('Format non accepté : choisissez un PDF, une photo JPG ou PNG.');
  }
  const photo = fichier.type !== 'application/pdf';
  const final = photo && fichier.size > SEUIL_COMPRESSION ? await reduirePhoto(fichier) : fichier;
  if (final.size === 0) throw new Error('Ce fichier est vide.');
  if (final.size > TAILLE_MAX_PIECE) {
    throw new Error(`Ce fichier pèse ${formaterTaille(final.size)} ; la limite est de 3 Mo.`);
  }
  return { nom: fichier.name, contenu: await enBase64(final), taille: final.size };
}
