import { useState } from 'react';
import PropTypes from 'prop-types';
import { CATEGORIES_JUSTIFICATION } from '../../../shared/rbac';
import { dateDuJourIso, versValeurChampDate } from '../../../shared/utils/dates';


// Deux usages : justifier une absence déjà constatée (`absence` fournie, l'élève
// et la date sont alors imposés) ou annoncer une absence à venir.
function FormulaireJustification({
  enfants = [],
  absence = null,
  onEnvoyer,
  onAnnuler,
  enCours = false,
}) {
  const dateAbsence = absence ? versValeurChampDate(absence.datePresence) : dateDuJourIso();

  const [eleveId, setEleveId] = useState(
    absence ? String(absence.eleveId) : String(enfants[0]?.id || '')
  );
  const [categorie, setCategorie] = useState(CATEGORIES_JUSTIFICATION[0].cle);
  const [motif, setMotif] = useState('');
  const [dateDebut, setDateDebut] = useState(dateAbsence);
  const [dateFin, setDateFin] = useState(dateAbsence);
  const [pieceJointeUrl, setPieceJointeUrl] = useState('');

  const pieceRecommandee = CATEGORIES_JUSTIFICATION.find(
    (c) => c.cle === categorie
  )?.pieceRecommandee;

  const gererEnvoi = (evenement) => {
    evenement.preventDefault();
    if (!eleveId || !motif.trim()) return;
    onEnvoyer({
      presenceId: absence ? absence.presenceId : undefined,
      eleveId: Number(eleveId),
      categorie,
      motif: motif.trim(),
      dateDebut,
      dateFin,
      pieceJointeUrl: pieceJointeUrl.trim() || undefined,
    });
  };

  return (
    <form className="formulaire-justification" onSubmit={gererEnvoi}>
      <p className="formulaire-justification-intro">
        {absence
          ? `Absence du ${dateAbsence} — ${absence.eleveNom}`
          : 'Annoncez une absence à venir : l’école en sera informée avant l’appel.'}
      </p>

      <div className="formulaire-justification-grille">
        <label htmlFor="justification-eleve">
          Élève
          <select
            id="justification-eleve"
            value={eleveId}
            onChange={(evenement) => setEleveId(evenement.target.value)}
            disabled={Boolean(absence)}
          >
            {absence ? (
              <option value={String(absence.eleveId)}>{absence.eleveNom}</option>
            ) : (
              enfants.map((enfant) => (
                <option key={enfant.id} value={enfant.id}>
                  {enfant.nom}
                </option>
              ))
            )}
          </select>
        </label>

        <label htmlFor="justification-categorie">
          Motif principal
          <select
            id="justification-categorie"
            value={categorie}
            onChange={(evenement) => setCategorie(evenement.target.value)}
          >
            {CATEGORIES_JUSTIFICATION.map((option) => (
              <option key={option.cle} value={option.cle}>
                {option.libelle}
              </option>
            ))}
          </select>
        </label>

        <label htmlFor="justification-debut">
          Du
          <input
            id="justification-debut"
            type="date"
            value={dateDebut}
            onChange={(evenement) => setDateDebut(evenement.target.value)}
            required
          />
        </label>

        <label htmlFor="justification-fin">
          Au
          <input
            id="justification-fin"
            type="date"
            value={dateFin}
            onChange={(evenement) => setDateFin(evenement.target.value)}
            required
          />
        </label>
      </div>

      <label className="formulaire-justification-large" htmlFor="justification-motif">
        Explication pour l’école
        <textarea
          id="justification-motif"
          rows={3}
          value={motif}
          onChange={(evenement) => setMotif(evenement.target.value)}
          placeholder="Décrivez brièvement la situation."
          required
        />
      </label>

      <label className="formulaire-justification-large" htmlFor="justification-piece">
        Pièce justificative (facultatif)
        <input
          id="justification-piece"
          type="url"
          value={pieceJointeUrl}
          onChange={(evenement) => setPieceJointeUrl(evenement.target.value)}
          placeholder="Lien vers le certificat ou l’attestation"
        />
        {pieceRecommandee && (
          <span className="formulaire-justification-note">
            Une attestation est vivement recommandée pour ce motif.
          </span>
        )}
      </label>

      <div className="formulaire-justification-actions">
        <button type="submit" className="btn btn-primary" disabled={enCours}>
          {enCours ? 'Envoi…' : 'Envoyer la demande'}
        </button>
        <button type="button" className="btn btn-secondary" onClick={onAnnuler}>
          Annuler
        </button>
      </div>
    </form>
  );
}

FormulaireJustification.propTypes = {
  enfants: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.number.isRequired,
      nom: PropTypes.string.isRequired,
    })
  ),
  absence: PropTypes.shape({
    presenceId: PropTypes.number,
    eleveId: PropTypes.number.isRequired,
    eleveNom: PropTypes.string,
    datePresence: PropTypes.oneOfType([PropTypes.string, PropTypes.instanceOf(Date)]),
  }),
  onEnvoyer: PropTypes.func.isRequired,
  onAnnuler: PropTypes.func.isRequired,
  enCours: PropTypes.bool,
};

export default FormulaireJustification;
