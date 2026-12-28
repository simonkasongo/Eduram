import { useState } from 'react';
import PropTypes from 'prop-types';
import {
  libelleCategorieJustification,
  libelleStatutJustification,
  STATUTS_JUSTIFICATION,
} from '../../../shared/rbac';
import { ConfirmDialog } from '../../../shared/components/ui';
import { formaterDate } from '../../../shared/utils/dates';

const jour = (valeur) => formaterDate(valeur);

function CarteJustification({ justification, onOuvrirPiece, onTraiter = null, enCours = false }) {
  const [commentaire, setCommentaire] = useState('');
  const [confirmationRefus, setConfirmationRefus] = useState(false);

  const enAttente = justification.statut === STATUTS_JUSTIFICATION.EN_ATTENTE;
  const traitable = Boolean(onTraiter) && enAttente;

  const traiter = (statut) => {
    onTraiter(justification.id, {
      statut,
      commentaireEcole: commentaire.trim() || undefined,
    });
  };

  return (
    <article className="carte-justification">
      <div className="carte-justification-entete">
        <div>
          <span className="carte-justification-categorie">
            {libelleCategorieJustification(justification.categorie)}
          </span>
          <h3 className="carte-justification-titre">
            {justification.eleveNom || 'Élève'}
            {justification.classeNom ? ` · ${justification.classeNom}` : ''}
          </h3>
        </div>
        <span
          className={`carte-justification-badge carte-justification-badge-${justification.statut}`}
        >
          {libelleStatutJustification(justification.statut)}
        </span>
      </div>

      <p className="carte-justification-dates">
        Du {jour(justification.dateDebut)} au {jour(justification.dateFin)}
        {justification.presenceId ? ' · absence constatée' : ' · absence annoncée'}
      </p>

      <p className="carte-justification-motif">{justification.motif}</p>

      {justification.pieceNom && (
        <button
          type="button"
          className="carte-justification-piece"
          onClick={() => onOuvrirPiece(justification)}
        >
          Voir la pièce jointe : {justification.pieceNom}
        </button>
      )}

      {/^https?:\/\//i.test(justification.pieceJointeUrl || '') && (
        <a
          className="carte-justification-piece"
          href={justification.pieceJointeUrl}
          target="_blank"
          rel="noreferrer"
        >
          Voir le lien fourni
        </a>
      )}

      <p className="carte-justification-meta">
        Demandé par {justification.demandeParNom || '-'} le {jour(justification.dateDemande)}
        {justification.traiteParNom
          ? ` · traité par ${justification.traiteParNom} le ${jour(justification.dateTraitement)}`
          : ''}
      </p>

      {justification.commentaireEcole && (
        <p className="carte-justification-reponse">
          Réponse de l’école : {justification.commentaireEcole}
        </p>
      )}

      {traitable && (
        <div className="carte-justification-actions">
          <input
            type="text"
            value={commentaire}
            onChange={(evenement) => setCommentaire(evenement.target.value)}
            placeholder="Commentaire pour le tuteur (facultatif)"
            aria-label="Commentaire de l’école"
          />
          <button
            type="button"
            className="btn btn-primary"
            disabled={enCours}
            onClick={() => traiter(STATUTS_JUSTIFICATION.ACCEPTEE)}
          >
            Accepter
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={enCours}
            onClick={() => setConfirmationRefus(true)}
          >
            Refuser
          </button>
        </div>
      )}

      {traitable && (
        <ConfirmDialog
          open={confirmationRefus}
          tone="danger"
          title={`Refuser la justification de ${justification.eleveNom || 'cet élève'} ?`}
          description={
            commentaire.trim()
              ? 'Le tuteur sera prévenu avec votre commentaire. L’absence restera non justifiée.'
              : 'Le tuteur sera prévenu. Ajoutez un commentaire pour lui expliquer le refus. L’absence restera non justifiée.'
          }
          confirmLabel="Refuser"
          loading={enCours}
          onConfirm={() => {
            setConfirmationRefus(false);
            traiter(STATUTS_JUSTIFICATION.REFUSEE);
          }}
          onCancel={() => setConfirmationRefus(false)}
        />
      )}
    </article>
  );
}

CarteJustification.propTypes = {
  justification: PropTypes.shape({
    id: PropTypes.number.isRequired,
    presenceId: PropTypes.number,
    eleveNom: PropTypes.string,
    classeNom: PropTypes.string,
    categorie: PropTypes.string,
    motif: PropTypes.string,
    dateDebut: PropTypes.oneOfType([PropTypes.string, PropTypes.instanceOf(Date)]),
    dateFin: PropTypes.oneOfType([PropTypes.string, PropTypes.instanceOf(Date)]),
    statut: PropTypes.string.isRequired,
    pieceJointeUrl: PropTypes.string,
    pieceNom: PropTypes.string,
    commentaireEcole: PropTypes.string,
    dateDemande: PropTypes.oneOfType([PropTypes.string, PropTypes.instanceOf(Date)]),
    dateTraitement: PropTypes.oneOfType([PropTypes.string, PropTypes.instanceOf(Date)]),
    demandeParNom: PropTypes.string,
    traiteParNom: PropTypes.string,
  }).isRequired,
  onOuvrirPiece: PropTypes.func.isRequired,
  onTraiter: PropTypes.func,
  enCours: PropTypes.bool,
};

export default CarteJustification;
