/*
 * Pièces justificatives téléversées par les familles. Le fichier arrive en
 * base64 dans la demande et reste en base : l'hébergement n'a pas de disque
 * permanent et refuse les requêtes de plus de 4,5 Mo.
 */

export const TAILLE_MAX_PIECE = 3 * 1024 * 1024;

const SIGNATURES = [
  { type: 'application/pdf', extension: 'pdf', octets: [0x25, 0x50, 0x44, 0x46, 0x2d] },
  { type: 'image/jpeg', extension: 'jpg', octets: [0xff, 0xd8, 0xff] },
  { type: 'image/png', extension: 'png', octets: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
];

function erreur(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

/**
 * Contrôle le fichier reçu. Le type est lu dans le contenu, jamais déduit du
 * nom : un fichier renommé en .pdf n'est pas accepté.
 */
export function lirePiece(piece) {
  if (!piece) return null;
  const contenu = String(piece.contenu || '');
  if (!contenu || !/^[A-Za-z0-9+/]+={0,2}$/.test(contenu)) {
    throw erreur(400, 'Le fichier joint est vide ou illisible.');
  }
  const octets = Buffer.from(contenu, 'base64');
  if (octets.length > TAILLE_MAX_PIECE) {
    throw erreur(413, 'Le fichier joint dépasse 3 Mo.');
  }
  const format = SIGNATURES.find((s) => s.octets.every((o, i) => octets[i] === o));
  if (!format) throw erreur(400, 'Format non accepté : joignez un PDF, une photo JPG ou PNG.');

  const base = String(piece.nom || '')
    .split(/[\\/]/)
    .pop()
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f"<>|:*?]/g, '')
    .replace(/\.[A-Za-z0-9]{1,5}$/, '')
    .trim()
    .slice(0, 120);
  return {
    nom: `${base || 'piece-justificative'}.${format.extension}`,
    type: format.type,
    taille: octets.length,
    contenu,
  };
}
