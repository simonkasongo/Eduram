/**
 * Traduit les violations de contraintes de la base (PostgreSQL ou SQL Server)
 * en erreurs lisibles : la base est le dernier rempart contre les doublons et
 * les valeurs interdites, l'utilisateur doit comprendre ce qui a été refusé.
 */

const MESSAGES = {
  UQ_Annee: 'Une année scolaire porte déjà ce libellé.',
  UQ_Periode: 'Cette période existe déjà pour l’année scolaire.',
  UQ_Section: 'Cette section existe déjà.',
  UQ_Classe: 'Une classe porte déjà ce nom cette année.',
  UQ_Cours_Code: 'Un cours utilise déjà ce code.',
  UQ_Eleve_Matricule: 'Un élève de l’école a déjà ce matricule.',
  UQ_Ens_Matricule: 'Un enseignant de l’école a déjà ce matricule.',
  UQ_Inscription: 'Cet élève est déjà inscrit pour cette année scolaire.',
  UQ_Attribution: 'Ce cours est déjà attribué dans cette classe.',
  UQ_Soumission: 'Ce devoir a déjà été remis par cet élève.',
  UQ_Facture: 'Cet élève a déjà une facture pour ces frais.',
  UQ_Operateur: 'Cet opérateur de paiement est déjà configuré.',
  UX_Presence_Jour: 'L’appel de cet élève est déjà enregistré pour ce jour.',
  UX_Presence_Cours: 'La présence de cet élève est déjà enregistrée pour ce cours.',
  UX_Bulletin_Periode: 'Le bulletin de cette période existe déjà.',
  UX_Bulletin_Annuel: 'Le bulletin annuel existe déjà.',
  UX_Paiement_Recu: 'Ce numéro de reçu est déjà utilisé.',
  UX_Utilisateur_Email: 'Cette adresse e-mail est déjà utilisée.',
  UX_Utilisateur_Telephone: 'Ce numéro de téléphone est déjà utilisé.',
  UX_DemOuv_EnAttente: 'Une demande d’ouverture est déjà en cours d’examen pour ce numéro d’agrément.',
  UX_DemRetrait_EnAttente: 'Une demande de retrait est déjà en cours d’examen pour cet enfant.',
  UQ_DemOuv_Reference: 'Référence de demande déjà attribuée, réessayez.',
};

const CONTRAINTE_SQL_SERVER = /(?:constraint|index) '([A-Za-z_]+)'/i;

function nomContrainte(err) {
  if (err?.constraint) return err.constraint;
  const texte = [err?.message, ...(err?.odbcErrors || []).map((e) => e.message)].join(' ');
  return texte.match(CONTRAINTE_SQL_SERVER)?.[1] || null;
}

function codeSqlServer(err) {
  return (err?.odbcErrors || []).map((e) => e.code).find(Boolean);
}

export function estDoublon(err, contrainte = null) {
  const doublon = err?.code === '23505' || [2601, 2627].includes(codeSqlServer(err));
  return doublon && (!contrainte || nomContrainte(err) === contrainte);
}

export function estValeurRefusee(err) {
  // 23514 : CHECK ; 547 (SQL Server) couvre CHECK et clés étrangères.
  return err?.code === '23514' || codeSqlServer(err) === 547;
}

export function estReferenceInvalide(err) {
  return err?.code === '23503';
}

/** Statut HTTP et message pour une violation de contrainte, ou null si ce n'en est pas une. */
export function traduireErreurContrainte(err) {
  const nom = nomContrainte(err);
  if (estDoublon(err)) {
    return { status: 409, message: MESSAGES[nom] || 'Cet enregistrement existe déjà.' };
  }
  if (estValeurRefusee(err)) {
    return { status: 400, message: 'Une valeur saisie n’est pas autorisée. Vérifiez le formulaire.' };
  }
  if (estReferenceInvalide(err)) {
    return { status: 400, message: 'Un élément lié est introuvable ou n’appartient pas à l’école.' };
  }
  return null;
}
