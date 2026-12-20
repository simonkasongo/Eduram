// Fonctions utilitaires pour le module Communication.

// filter() : un message concerne l'utilisateur s'il en est l'auteur, le
// destinataire direct, ou si son rôle correspond à une diffusion groupée.
export function messagesPour(utilisateur, messages) {
  return messages.filter(
    (message) =>
      message.expediteurId === utilisateur.id ||
      message.destinataireId === utilisateur.id ||
      message.destinataireRole === utilisateur.role
  );
}

export function notificationsPour(utilisateur, notifications) {
  return notifications.filter((notification) => notification.utilisateurId === utilisateur.id);
}

// filter() + sort() : les annonces visibles pour le rôle de l'utilisateur,
// les épinglées en premier puis les plus récentes.
export function annoncesPour(utilisateur, annonces) {
  return annonces
    .filter((annonce) => annonce.rolesCibles.includes(utilisateur.role))
    .slice()
    .sort((a, b) => {
      if (a.epinglee !== b.epinglee) {
        return a.epinglee ? -1 : 1;
      }
      return a.datePublication < b.datePublication ? 1 : -1;
    });
}

// reduce() : nombre de notifications non lues (utile pour une future
// pastille sur la clochette de notification dans la barre de navigation).
export const EVENEMENT_NON_LUS = 'eduram:non-lus-modifies';

/** Prévient la navigation qu'il faut recompter les éléments non lus. */
export function signalerNonLusModifies() {
  window.dispatchEvent(new Event(EVENEMENT_NON_LUS));
}

export function compterNonLues(notifications) {
  return notifications.reduce((total, notification) => (notification.lu ? total : total + 1), 0);
}
