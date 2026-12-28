import { apiFetch, apiFetchFichier, apiFetchTexte } from './client';
import { enfiler, envoyerOuEnfiler, estErreurReseau, estHorsLigne } from '../offline/fileLocale';

/** Sérialise un objet de filtres en chaîne de requête, en ignorant les vides. */
function chaineRequete(params = {}) {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([cle, valeur]) => {
    if (valeur !== undefined && valeur !== null && String(valeur).trim() !== '') {
      q.set(cle, valeur);
    }
  });
  const qs = q.toString();
  return qs ? `?${qs}` : '';
}

export const eduramApi = {
  /** `identifiant` accepte une adresse e-mail ou un numéro de téléphone. */
  login: (identifiant, motDePasse) =>
    apiFetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ identifiant, motDePasse }),
    }),

  moi: () => apiFetch('/auth/me'),

  changerMotDePasse: (motDePasseActuel, nouveauMotDePasse) =>
    apiFetch('/auth/mot-de-passe', {
      method: 'POST',
      body: JSON.stringify({ motDePasseActuel, nouveauMotDePasse }),
    }),

  /**
   * Ouverture d'un espace : l'établissement dépose une demande publique,
   * l'équipe Eduram la vérifie puis la valide ou la refuse.
   */
  ouverture: {
    deposer: (demande) =>
      apiFetch('/ouverture/demandes', { method: 'POST', body: JSON.stringify(demande) }),
    lister: () => apiFetch('/ouverture/demandes'),
    valider: (id) => apiFetch(`/ouverture/demandes/${id}/valider`, { method: 'POST' }),
    refuser: (id, motif) =>
      apiFetch(`/ouverture/demandes/${id}/refuser`, {
        method: 'POST',
        body: JSON.stringify({ motif }),
      }),
  },

  etablissementCourant: () => apiFetch('/etablissements/courant'),
  /** `eleveId` : pour un parent, les indicateurs de l'enfant consulté. */
  tableauDeBord: (params = {}) =>
    apiFetch(`/etablissements/tableau-de-bord${chaineRequete(params)}`),

  classes: () => apiFetch('/etablissements/classes'),

  users: {
    lister: (role) =>
      apiFetch(role ? `/users?role=${encodeURIComponent(role)}` : '/users'),
    elevesSansParent: () => apiFetch('/users/eleves-sans-parent'),
    creerEleve: (payload) =>
      apiFetch('/users/eleves', { method: 'POST', body: JSON.stringify(payload) }),
    creerEnseignant: (payload) =>
      apiFetch('/users/enseignants', { method: 'POST', body: JSON.stringify(payload) }),
    creerParent: (payload) =>
      apiFetch('/users/parents', { method: 'POST', body: JSON.stringify(payload) }),
    ficheEleve: (id) => apiFetch(`/users/eleves/${id}`),
    modifierEleve: (id, payload) =>
      apiFetch(`/users/eleves/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
    ficheParent: (id) => apiFetch(`/users/parents/${id}`),
    modifierParent: (id, payload) =>
      apiFetch(`/users/parents/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
    creerStaff: (payload) =>
      apiFetch('/users/staff', { method: 'POST', body: JSON.stringify(payload) }),
  },

  enseignants: {
    lister: () => apiFetch('/enseignants'),
    detail: (id) => apiFetch(`/enseignants/${id}`),
    cours: () => apiFetch('/enseignants/cours'),
    mettreAJour: (id, payload) =>
      apiFetch(`/enseignants/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
    attribuer: (id, payload) =>
      apiFetch(`/enseignants/${id}/attributions`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    retirerAttribution: (attributionId) =>
      apiFetch(`/enseignants/attributions/${attributionId}`, { method: 'DELETE' }),
  },

  notes: {
    lister: () => apiFetch('/notes'),
    eleves: () => apiFetch('/notes/eleves'),
    creer: (payload) =>
      envoyerOuEnfiler('evaluation', payload, () =>
        apiFetch('/notes', { method: 'POST', body: JSON.stringify(payload) })
      ),
    /** Cours, périodes et élèves que l'utilisateur peut coter. */
    contexteSaisie: () => apiFetch('/notes/saisie'),
    /**
     * Une évaluation pour toute une classe. Hors ligne, chaque cote part dans
     * la file locale et sera envoyée à la reconnexion.
     */
    creerLot: async ({ notes, ...commun }) => {
      const enFile = () => {
        notes.forEach((n) => enfiler('evaluation', { ...commun, ...n }));
        return { creees: 0, enAttente: notes.length };
      };
      if (estHorsLigne()) return enFile();
      try {
        const { creees } = await apiFetch('/notes/lot', {
          method: 'POST',
          body: JSON.stringify({ ...commun, notes }),
        });
        return { creees, enAttente: 0 };
      } catch (err) {
        if (estErreurReseau(err)) return enFile();
        throw err;
      }
    },
  },

  devoirs: {
    lister: () => apiFetch('/devoirs'),
    /** Cours pour lesquels l'utilisateur peut donner un devoir. */
    contexteSaisie: () => apiFetch('/devoirs/saisie'),
    creer: (payload) =>
      apiFetch('/devoirs', { method: 'POST', body: JSON.stringify(payload) }),
  },

  presences: {
    lister: () => apiFetch('/presences'),
    /** Classes et élèves dont l'utilisateur peut faire l'appel. */
    contexteSaisie: () => apiFetch('/presences/saisie'),
    /** Appel déjà enregistré pour une classe et un jour. */
    appelExistant: (classeId, date) =>
      apiFetch(`/presences/saisie/${encodeURIComponent(classeId)}/${encodeURIComponent(date)}`),
    creer: async (payload) => {
      if (!estHorsLigne()) {
        try {
          return await apiFetch('/presences', {
            method: 'POST',
            body: JSON.stringify(payload),
          });
        } catch (err) {
          if (!estErreurReseau(err)) throw err;
        }
      }

      const lignes = Array.isArray(payload?.lignes) ? payload.lignes : [payload];
      lignes.forEach((ligne) => {
        enfiler('presence', {
          eleveId: ligne.eleveId,
          classeId: payload.classeId ?? ligne.classeId,
          attributionCoursId: ligne.attributionCoursId,
          datePresence: payload.datePresence ?? ligne.datePresence,
          statut: ligne.statut,
          justificatif: ligne.justificatif,
        });
      });
      return { horsLigne: true, enfilees: lignes.length };
    },
  },

  communication: {
    annonces: () => apiFetch('/communication/annonces'),
    notifications: () => apiFetch('/communication/notifications'),
    messages: () => apiFetch('/communication/messages'),
    /** Personnes auxquelles l'utilisateur peut écrire. */
    destinataires: () => apiFetch('/communication/destinataires'),
    /** Sans `ids`, marque toutes les notifications de l'utilisateur comme lues. */
    marquerNotificationsLues: (ids) =>
      apiFetch('/communication/notifications/lues', {
        method: 'POST',
        body: JSON.stringify(ids ? { ids } : {}),
      }),
    /** Nombre de notifications et de messages non lus, pour la pastille. */
    nonLus: () => apiFetch('/communication/non-lus'),
    marquerMessagesLus: (ids) =>
      apiFetch('/communication/messages/lus', { method: 'POST', body: JSON.stringify({ ids }) }),
    envoyerMessage: (payload) =>
      apiFetch('/communication/messages', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
  },

  finances: {
    /** `eleveId` facultatif : les factures d'un seul élève. */
    factures: (params = {}) => apiFetch(`/finances/factures${chaineRequete(params)}`),
    etatComptes: (params = {}) => apiFetch(`/finances/etat-comptes${chaineRequete(params)}`),
    /** Reçu imprimable d'un paiement confirmé. */
    recu: (paiementId) => apiFetchTexte(`/finances/paiements/${paiementId}/recu`),
    abonnement: () => apiFetch('/finances/abonnement'),
  },

  /** Rattachement des enfants à un compte tuteur, par matricule. */
  parents: {
    mesEnfants: () => apiFetch('/parents/mes-enfants'),
    rattacher: (payload) =>
      apiFetch('/parents/rattachements', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    /** Le retrait d'un enfant est décidé par l'administration. */
    demanderRetrait: (payload) =>
      apiFetch('/parents/retraits', { method: 'POST', body: JSON.stringify(payload) }),
    retraits: () => apiFetch('/parents/retraits'),
    traiterRetrait: (id, payload) =>
      apiFetch(`/parents/retraits/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  },

  /** Justification d'absence : demande du tuteur, validation par l'école. */
  absences: {
    justifications: (params = {}) =>
      apiFetch(`/absences/justifications${chaineRequete(params)}`),
    /** Absences constatées pour lesquelles aucune demande n'existe encore. */
    aJustifier: () => apiFetch('/absences/a-justifier'),
    demander: (payload) =>
      apiFetch('/absences/justifications', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    piece: (id) => apiFetchFichier(`/absences/justifications/${id}/piece`),
    traiter: (id, payload) =>
      apiFetch(`/absences/justifications/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
  },

  /** Bulletins au format EPST, archivés par année et par période. */
  bulletins: {
    lister: (params = {}) => apiFetch(`/bulletins${chaineRequete(params)}`),
    detail: (eleveId, params = {}) =>
      apiFetch(`/bulletins/eleve/${eleveId}${chaineRequete(params)}`),
    annuel: (eleveId) => apiFetch(`/bulletins/eleve/${eleveId}/annuel`),
    periodes: () => apiFetch('/bulletins/periodes'),
    generer: (payload) =>
      apiFetch('/bulletins/generation', { method: 'POST', body: JSON.stringify(payload) }),
    publier: (id, publie) =>
      apiFetch(`/bulletins/${id}/publication`, {
        method: 'PUT',
        body: JSON.stringify({ publie }),
      }),
    /** Document imprimable : le navigateur se charge de l'export PDF. */
    document: (id) => apiFetchTexte(`/bulletins/${id}/document`),
    documentAnnuel: (eleveId) => apiFetchTexte(`/bulletins/eleve/${eleveId}/document-annuel`),
  },

  /** Horaire hebdomadaire, devoirs et évaluations positionnés sur les périodes. */
  agenda: {
    semaine: (params = {}) => apiFetch(`/agenda/semaine${chaineRequete(params)}`),
    /** Élèves accessibles à l'utilisateur, pour le sélecteur d'agenda. */
    elevesAccessibles: () => apiFetch('/agenda/eleves'),
    /** Classes et enseignants, pour les vues du personnel. */
    referentiel: () => apiFetch('/agenda/referentiel'),
    evenements: (debut, fin) => apiFetch(`/agenda/evenements${chaineRequete({ debut, fin })}`),
    creerEvenement: (evenement) =>
      apiFetch('/agenda/evenements', { method: 'POST', body: JSON.stringify(evenement) }),
    modifierEvenement: (id, evenement) =>
      apiFetch(`/agenda/evenements/${id}`, { method: 'PUT', body: JSON.stringify(evenement) }),
    supprimerEvenement: (id) => apiFetch(`/agenda/evenements/${id}`, { method: 'DELETE' }),
  },

  /** Documents et liens partagés par l'école et les enseignants. */
  ressources: {
    lister: (params = {}) => apiFetch(`/ressources${chaineRequete(params)}`),
    dossiers: () => apiFetch('/ressources/dossiers'),
    creerDossier: (payload) =>
      apiFetch('/ressources/dossiers', { method: 'POST', body: JSON.stringify(payload) }),
    creer: (payload) =>
      apiFetch('/ressources', { method: 'POST', body: JSON.stringify(payload) }),
    mettreAJour: (id, payload) =>
      apiFetch(`/ressources/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
    partager: (id, payload) =>
      apiFetch(`/ressources/${id}/partages`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    supprimer: (id) => apiFetch(`/ressources/${id}`, { method: 'DELETE' }),
  },

  /** Suivi des observations et interventions. */
  soi: {
    descripteurs: () => apiFetch('/soi/descripteurs'),
    creerDescripteur: (payload) =>
      apiFetch('/soi/descripteurs', { method: 'POST', body: JSON.stringify(payload) }),
    observations: (params = {}) => apiFetch(`/soi/observations${chaineRequete(params)}`),
    creerObservation: (payload) =>
      apiFetch('/soi/observations', { method: 'POST', body: JSON.stringify(payload) }),
    interventions: (params = {}) => apiFetch(`/soi/interventions${chaineRequete(params)}`),
    creerIntervention: (payload) =>
      apiFetch('/soi/interventions', { method: 'POST', body: JSON.stringify(payload) }),
    /** Portrait de la classe ou de l'établissement. */
    tableauDeBord: (params = {}) => apiFetch(`/soi/tableau-de-bord${chaineRequete(params)}`),
    dossierEleve: (eleveId) => apiFetch(`/soi/eleves/${eleveId}`),
    protocoles: () => apiFetch('/soi/protocoles'),
    creerProtocole: (payload) =>
      apiFetch('/soi/protocoles', { method: 'POST', body: JSON.stringify(payload) }),
    basculerProtocole: (id, actif) =>
      apiFetch(`/soi/protocoles/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ actif }),
      }),
    declenchements: (params = {}) => apiFetch(`/soi/declenchements${chaineRequete(params)}`),
    traiterDeclenchement: (id, payload) =>
      apiFetch(`/soi/declenchements/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
  },

  /** Campagne annuelle de réinscription. */
  reinscription: {
    campagnes: () => apiFetch('/reinscription/campagnes'),
    creerCampagne: (payload) =>
      apiFetch('/reinscription/campagnes', { method: 'POST', body: JSON.stringify(payload) }),
    /** Ouvre la campagne : crée une demande par élève et prévient les tuteurs. */
    lancerCampagne: (id) =>
      apiFetch(`/reinscription/campagnes/${id}/lancement`, { method: 'POST' }),
    demandes: (params = {}) => apiFetch(`/reinscription/demandes${chaineRequete(params)}`),
    /** Confirmation par le tuteur. */
    confirmer: (id, payload) =>
      apiFetch(`/reinscription/demandes/${id}/confirmation`, {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    /** Validation ou refus par l'école ; la validation crée l'inscription. */
    traiter: (id, payload) =>
      apiFetch(`/reinscription/demandes/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      }),
  },

  /** Modules activés par l'établissement. */
  modules: {
    lister: () => apiFetch('/configuration/modules'),
    enregistrer: (entrees) =>
      apiFetch('/configuration/modules', {
        method: 'PUT',
        body: JSON.stringify({ modules: entrees }),
      }),
    reseau: () => apiFetch('/configuration/reseau'),
    enregistrerReseau: (payload) =>
      apiFetch('/configuration/reseau', { method: 'PUT', body: JSON.stringify(payload) }),
  },

  /** File des notifications sortantes (SMS, WhatsApp, e-mail). */
  notificationsSortantes: {
    lister: (params = {}) => apiFetch(`/notifications/file${chaineRequete(params)}`),
    statistiques: () => apiFetch('/notifications/statistiques'),
    traiterFile: () => apiFetch('/notifications/traitement', { method: 'POST' }),
  },

  /** Rejeu des saisies effectuées hors ligne. */
  synchronisation: {
    pousser: (operations) =>
      apiFetch('/sync/operations', {
        method: 'POST',
        body: JSON.stringify({ operations }),
      }),
  },
};

/** Normalise les colonnes SQL PascalCase vers camelCase côté UI. */
export function mapEvaluation(row) {
  return {
    id: row.Id,
    eleveId: row.EleveId,
    attributionCoursId: row.AttributionCoursId,
    periodeId: row.PeriodeId,
    type: row.Type,
    intitule: row.Intitule,
    pointsObtenus: Number(row.PointsObtenus),
    pointsMax: Number(row.PointsMax),
    dateEvaluation: row.DateEvaluation,
    coursNom: row.CoursNom,
    eleveNom: [row.ElevePrenom, row.EleveNom].filter(Boolean).join(' '),
    classeNom: row.ClasseNom || null,
    anneeScolaireId: row.AnneeScolaireId ?? null,
    anneeLibelle: row.AnneeLibelle || null,
    periodeType: row.PeriodeType || null,
    periodeNumero: row.PeriodeNumero ?? null,
    semestreLibelle: row.SemestreLibelle || null,
  };
}

export function mapDevoir(row) {
  return {
    id: row.Id,
    titre: row.Titre,
    description: row.Description,
    type: row.Type,
    dateLimite: row.DateLimite,
    noteSur: row.NoteSur == null ? null : Number(row.NoteSur),
    coursNom: row.CoursNom,
    classeNom: row.ClasseNom,
    datePublication: row.DatePublication || null,
    eleveId: row.EleveId ?? null,
    eleveNom: [row.ElevePrenom, row.EleveNom].filter(Boolean).join(' ') || null,
    statutSoumission: row.StatutSoumission || null,
    anneeLibelle: row.AnneeLibelle || null,
    periodeType: row.PeriodeType || null,
    periodeNumero: row.PeriodeNumero ?? null,
    semestreLibelle: row.SemestreLibelle || null,
  };
}

export function mapPresence(row) {
  return {
    id: row.Id,
    eleveId: row.EleveId,
    classeId: row.ClasseId,
    datePresence: row.DatePresence,
    statut: row.Statut,
    justificatif: row.Justificatif,
    eleveNom: [row.ElevePrenom, row.EleveNom].filter(Boolean).join(' '),
  };
}

export function mapPaiement(row, deviseImputation) {
  const nombreOuNul = (valeur) => (valeur == null ? null : Number(valeur));
  return {
    id: row.Id,
    factureId: row.FactureId,
    date: row.DatePaiement ? String(row.DatePaiement).slice(0, 10) : '',
    methode: row.Methode,
    operateur: row.Operateur || null,
    numeroPayeur: row.NumeroPayeur || null,
    reference: row.Reference || null,
    recuNumero: row.RecuNumero || null,
    statut: row.Statut,
    montant: Number(row.Montant),
    devise: row.Devise,
    tauxApplique: nombreOuNul(row.TauxApplique),
    montantEquivalent: nombreOuNul(row.MontantEquivalent),
    deviseImputation: deviseImputation || null,
  };
}

export function mapFacture(row) {
  const devise = row.Devise || 'USD';
  return {
    id: row.Id,
    eleveId: row.EleveId,
    montantDu: Number(row.MontantDu),
    montantPaye: Number(row.MontantPaye),
    solde: Number(row.Solde),
    devise,
    statut: row.Statut,
    dateEcheance: row.DateEcheance,
    fraisLibelle: row.FraisLibelle,
    eleveNom: [row.ElevePrenom, row.EleveNom].filter(Boolean).join(' '),
    trimestres: (row.Tranches || []).map((t) => ({
      numero: t.Numero,
      montantDu: Number(t.MontantDu),
      montantPaye: Number(t.MontantPaye),
      solde: Number(t.Solde),
      statut: t.Statut,
      dateEcheance: t.DateEcheance,
    })),
    paiements: (row.Paiements || []).map((p) => mapPaiement(p, devise)),
  };
}

export function mapAnnonce(row) {
  return {
    id: row.Id,
    titre: row.Titre,
    contenu: row.Contenu,
    rolesCibles: String(row.RolesCibles || '')
      .split(',')
      .map((r) => r.trim())
      .filter(Boolean),
    epinglee: Boolean(row.Epinglee),
    datePublication: row.DatePublication,
    auteurNom: [row.AuteurPrenom, row.AuteurNom].filter(Boolean).join(' '),
  };
}

export function mapMessage(row) {
  return {
    id: row.Id,
    expediteurId: row.ExpediteurId,
    destinataireId: row.DestinataireId,
    destinataireRole: row.DestinataireRole,
    objet: row.Objet,
    contenu: row.Contenu,
    dateEnvoi: row.DateEnvoi,
    expediteurRole: row.ExpediteurRole || null,
    destinataireRoleUtilisateur: row.DestinataireRoleUtilisateur || null,
    lu: Boolean(row.Lu),
    expediteurNom: [row.ExpediteurPrenom, row.ExpediteurNom].filter(Boolean).join(' '),
    destinataireNom: [row.DestinatairePrenom, row.DestinataireNom].filter(Boolean).join(' '),
  };
}

export function mapNotification(row) {
  return {
    id: row.Id,
    type: row.Type,
    contenu: row.Contenu,
    lienAction: row.LienAction,
    canal: row.Canal,
    lu: Boolean(row.Lu),
    dateCreation: row.DateCreation,
    utilisateurId: row.UtilisateurId,
  };
}

const nomComplet = (...parties) => parties.filter(Boolean).join(' ');

export function mapEnfant(row) {
  return {
    id: row.Id ?? row.UtilisateurId,
    nom: nomComplet(row.Prenom, row.Nom, row.Postnom),
    matricule: row.Matricule,
    classeNom: row.ClasseNom,
    niveau: row.Niveau,
    lienParente: row.LienParente,
    dateNaissance: row.DateNaissance,
    statutScolaire: row.StatutScolaire,
    retraitDemandeLe: row.RetraitDemandeLe || null,
  };
}

export function mapRetrait(row) {
  return {
    id: row.Id,
    eleveNom: nomComplet(row.ElevePrenom, row.EleveNom, row.ElevePostnom),
    classeNom: row.ClasseNom,
    lienParente: row.LienParente,
    parentNom: nomComplet(row.ParentPrenom, row.ParentNom, row.ParentPostnom),
    parentTelephone: row.ParentTelephone,
    motif: row.Motif,
    dateDemande: row.DateDemande,
  };
}

export function mapJustification(row) {
  return {
    id: row.Id,
    presenceId: row.PresenceId,
    eleveId: row.EleveId,
    eleveNom: nomComplet(row.ElevePrenom, row.EleveNom),
    classeNom: row.ClasseNom,
    categorie: row.Categorie,
    motif: row.Motif,
    dateDebut: row.DateDebut,
    dateFin: row.DateFin,
    statut: row.Statut,
    pieceJointeUrl: row.PieceJointeUrl,
    pieceNom: row.PieceNom || null,
    commentaireEcole: row.CommentaireEcole,
    dateDemande: row.DateDemande,
    dateTraitement: row.DateTraitement,
    demandeParNom: nomComplet(row.DemandeurPrenom, row.DemandeurNom),
    traiteParNom: nomComplet(row.TraiteurPrenom, row.TraiteurNom),
  };
}

export function mapBulletin(row) {
  return {
    id: row.Id,
    eleveId: row.EleveId,
    eleveNom: nomComplet(row.ElevePrenom, row.EleveNom),
    matricule: row.Matricule,
    classeNom: row.ClasseNom,
    anneeLibelle: row.AnneeLibelle,
    periodeLibelle: row.PeriodeLibelle,
    periodeId: row.PeriodeId,
    total: row.TotalPoints == null ? null : Number(row.TotalPoints),
    maxima: row.MaximaPoints == null ? null : Number(row.MaximaPoints),
    pourcentage: row.Pourcentage == null ? null : Number(row.Pourcentage),
    place: row.Place == null ? null : Number(row.Place),
    effectif: row.EffectifClasse == null ? null : Number(row.EffectifClasse),
    mention: row.Mention,
    publie: Boolean(row.Publie),
    dateGeneration: row.DateGeneration,
  };
}

export function mapCreneauAgenda(row) {
  return {
    id: row.Id,
    jour: row.JourSemaine,
    heureDebut: row.HeureDebut,
    heureFin: row.HeureFin,
    salle: row.Salle,
    coursNom: row.CoursNom,
    classeId: row.ClasseId ?? null,
    classeNom: row.ClasseNom,
    classeNiveau: row.ClasseNiveau || null,
    enseignantId: row.EnseignantId ?? null,
    enseignantNom: nomComplet(row.EnseignantPrenom, row.EnseignantNom),
    attributionCoursId: row.AttributionCoursId,
  };
}

export function mapEvenementAgenda(row) {
  return {
    id: row.Id,
    titre: row.Titre,
    message: row.Message || '',
    categorie: row.Categorie,
    dateDebut: String(row.DateDebut).slice(0, 10),
    dateFin: String(row.DateFin).slice(0, 10),
    publicCible: row.PublicCible,
    classeId: row.ClasseId ?? null,
    classeNom: row.ClasseNom || null,
    auteur: nomComplet(row.AuteurPrenom, row.AuteurNom) || null,
  };
}

export function mapRessource(row) {
  return {
    id: row.Id,
    titre: row.Titre,
    type: row.Type,
    url: row.Url,
    note: row.Note,
    dossierId: row.DossierId,
    dossierNom: row.DossierNom,
    coursNom: row.CoursNom,
    classeNom: row.ClasseNom,
    attributionCoursId: row.AttributionCoursId,
    proprietaireNom: nomComplet(row.ProprietairePrenom, row.ProprietaireNom),
    dateCreation: row.DateCreation,
    visibleEleves: row.VisibleEleves == null ? true : Boolean(row.VisibleEleves),
    visibleParents: row.VisibleParents == null ? true : Boolean(row.VisibleParents),
  };
}

export function mapObservation(row) {
  return {
    id: row.Id,
    eleveId: row.EleveId,
    eleveNom: nomComplet(row.ElevePrenom, row.EleveNom),
    classeNom: row.ClasseNom,
    descripteurId: row.DescripteurId,
    descripteur: row.DescripteurLibelle,
    categorie: row.Categorie,
    gravite: Number(row.Gravite || 0),
    lieu: row.Lieu,
    commentaire: row.Commentaire,
    dateObservation: row.DateObservation,
    auteurNom: nomComplet(row.AuteurPrenom, row.AuteurNom),
    partageParent: Boolean(row.PartageParent),
    partageEleve: Boolean(row.PartageEleve),
  };
}

export function mapIntervention(row) {
  return {
    id: row.Id,
    eleveId: row.EleveId,
    eleveNom: nomComplet(row.ElevePrenom, row.EleveNom),
    observationId: row.ObservationId,
    observationLibelle: row.DescripteurLibelle,
    type: row.Type,
    libelle: row.Libelle,
    description: row.Description,
    dateIntervention: row.DateIntervention,
    resultat: row.Resultat,
    auteurNom: nomComplet(row.AuteurPrenom, row.AuteurNom),
    partageParent: Boolean(row.PartageParent),
  };
}

export function mapDeclenchement(row) {
  return {
    id: row.Id,
    protocoleId: row.ProtocoleId,
    protocoleNom: row.ProtocoleNom,
    eleveId: row.EleveId,
    eleveNom: nomComplet(row.ElevePrenom, row.EleveNom),
    classeNom: row.ClasseNom,
    occurrences: Number(row.NombreOccurrences || 0),
    dateDeclenchement: row.DateDeclenchement,
    traite: Boolean(row.Traite),
    commentaire: row.Commentaire,
    traiteParNom: nomComplet(row.TraiteurPrenom, row.TraiteurNom),
  };
}

export function mapDemandeReinscription(row) {
  return {
    id: row.Id,
    campagneId: row.CampagneId,
    eleveId: row.EleveId,
    eleveNom: nomComplet(row.ElevePrenom, row.EleveNom),
    matricule: row.Matricule,
    classeActuelle: row.ClasseActuelleNom,
    classeSouhaiteeId: row.ClasseSouhaiteeId,
    classeSouhaitee: row.ClasseSouhaiteeNom,
    statut: row.Statut,
    dateDemande: row.DateDemande,
    commentaireParent: row.CommentaireParent,
    commentaireEcole: row.CommentaireEcole,
    tuteurTelephone: row.TuteurTelephone,
    tuteurEmail: row.TuteurEmail,
    adresseMiseAJour: row.AdresseMiseAJour,
    campagneLibelle: row.CampagneLibelle,
    dateFermeture: row.DateFermeture,
  };
}

export function mapMessageSortant(row) {
  return {
    id: row.Id,
    destinataire: row.Destinataire,
    canal: row.Canal,
    gabarit: row.Gabarit,
    contenu: row.Contenu,
    statut: row.Statut,
    tentatives: Number(row.Tentatives || 0),
    derniereErreur: row.DerniereErreur,
    dateCreation: row.DateCreation,
    dateEnvoi: row.DateEnvoi,
    destinataireNom: nomComplet(row.UtilisateurPrenom, row.UtilisateurNom),
  };
}

export function mapDemandeOuverture(row) {
  return {
    id: row.Id,
    reference: row.Reference,
    statut: row.Statut,
    dateDemande: row.DateDemande,
    dateTraitement: row.DateTraitement || null,
    motifRefus: row.MotifRefus || null,
    traitePar: [row.TraiteParPrenom, row.TraiteParNom].filter(Boolean).join(' ') || null,
    etablissement: {
      nom: row.Nom,
      sigle: row.Sigle,
      type: row.Type,
      statutLegal: row.StatutLegal,
      numeroMinistere: row.NumeroMinistere,
      province: row.Province,
      ville: row.Ville,
      commune: row.Commune || null,
      adresse: row.Adresse || null,
      telephone: row.TelephoneEcole || null,
      email: row.EmailEcole || null,
      effectif: row.EffectifEleves ?? null,
    },
    responsable: {
      nom: [row.ResponsablePrenom, row.ResponsablePostnom, row.ResponsableNom].filter(Boolean).join(' '),
      fonction: row.ResponsableFonction,
      email: row.ResponsableEmail,
      telephone: row.ResponsableTelephone,
    },
    message: row.Message || null,
  };
}
