import { TAILLE_MAX_PIECE, formaterTaille, preparerPiece } from './fichiers';

const fichier = (contenu, nom, type) => new File([contenu], nom, { type });

test('un PDF est encodé tel quel', async () => {
  const piece = await preparerPiece(fichier('%PDF-1.4', 'certificat.pdf', 'application/pdf'));
  expect(piece).toEqual({ nom: 'certificat.pdf', contenu: window.btoa('%PDF-1.4'), taille: 8 });
});

test('format, fichier vide et taille sont refusés avec une explication', async () => {
  await expect(preparerPiece(fichier('x', 'a.docx', 'application/msword'))).rejects.toThrow(/Format/);
  await expect(preparerPiece(fichier('', 'a.pdf', 'application/pdf'))).rejects.toThrow(/vide/);
  const lourd = fichier(new Uint8Array(TAILLE_MAX_PIECE + 1), 'a.pdf', 'application/pdf');
  await expect(preparerPiece(lourd)).rejects.toThrow(/3 Mo/);
});

test('formaterTaille choisit l’unité', () => {
  expect(formaterTaille(2048)).toBe('2 Ko');
  expect(formaterTaille(1.5 * 1024 * 1024)).toBe('1,5 Mo');
});
