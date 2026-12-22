/** Minuscules sans accents : « Thérèse » se trouve en tapant « therese ». */
export function normaliser(texte) {
  return String(texte ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/** Vrai si chaque mot de la recherche figure dans l'un des champs. */
export function correspond(recherche, champs) {
  const texte = champs.map(normaliser).join(' ');
  return normaliser(recherche)
    .split(/\s+/)
    .every((mot) => texte.includes(mot));
}
