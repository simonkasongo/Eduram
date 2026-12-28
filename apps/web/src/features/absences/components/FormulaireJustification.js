import { useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Button } from '../../../shared/components/ui';
import { TYPES_PIECE, formaterTaille, preparerPiece } from '../../../shared/utils/fichiers';
import { CATEGORIES_JUSTIFICATION } from '../../../shared/rbac';
import { dateDuJourIso, formaterDate, versValeurChampDate } from '../../../shared/utils/dates';


// Deux usages : justifier une absence déjà constatée (`absence` fournie, l'élève
// et la date sont alors imposés) ou annoncer une absence à venir.
function FormulaireJustification({
  enfant,
  absence = null,
  onEnvoyer,
  onAnnuler,
  enCours = false,
}) {
  const dateAbsence = absence ? versValeurChampDate(absence.datePresence) : dateDuJourIso();

  const eleveId = absence?.eleveId ?? enfant?.id;
  const [categorie, setCategorie] = useState(CATEGORIES_JUSTIFICATION[0].cle);
  const [motif, setMotif] = useState('');
  const [dateDebut, setDateDebut] = useState(dateAbsence);
  const [dateFin, setDateFin] = useState(dateAbsence);
  const [pieceJointeUrl, setPieceJointeUrl] = useState('');
  const [piece, setPiece] = useState(null);
  const [erreurPiece, setErreurPiece] = useState('');
  const [preparation, setPreparation] = useState(false);
  const champFichier = useRef(null);

  const choisirFichier = async (evenement) => {
    const fichier = evenement.target.files?.[0];
    setPiece(null);
    setErreurPiece('');
    if (!fichier) return;
    setPreparation(true);
    try {
      setPiece(await preparerPiece(fichier));
    } catch (err) {
      setErreurPiece(err.message);
      champFichier.current.value = '';
    } finally {
      setPreparation(false);
    }
  };

  const retirerFichier = () => {
    setPiece(null);
    champFichier.current.value = '';
  };

  const pieceRecommandee = CATEGORIES_JUSTIFICATION.find(
    (c) => c.cle === categorie
  )?.pieceRecommandee;

  const gererEnvoi = (evenement) => {
    evenement.preventDefault();
    if (!eleveId || !motif.trim() || preparation) return;
    onEnvoyer({
      presenceId: absence ? absence.presenceId : undefined,
      eleveId: Number(eleveId),
      categorie,
      motif: motif.trim(),
      dateDebut,
      dateFin,
      piece: piece ? { nom: piece.nom, contenu: piece.contenu } : undefined,
      pieceJointeUrl: pieceJointeUrl.trim() || undefined,
    });
  };

  return (
    <form className="formulaire-justification" onSubmit={gererEnvoi}>
      <p className="formulaire-justification-intro">
        {absence
          ? `Absence du ${formaterDate(absence.datePresence, 'long')} - ${absence.eleveNom}`
          : 'Annoncez une absence à venir : l’école en sera informée avant l’appel.'}
      </p>

      <div className="formulaire-justification-grille">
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

      <label className="formulaire-justification-large" htmlFor="justification-fichier">
        Pièce justificative (facultatif)
        <input
          id="justification-fichier"
          ref={champFichier}
          type="file"
          accept={TYPES_PIECE.join(',')}
          onChange={choisirFichier}
          aria-describedby="justification-fichier-aide"
        />
      </label>
      <p id="justification-fichier-aide" className="formulaire-justification-fichier" aria-live="polite">
        {preparation ? (
          'Préparation du fichier…'
        ) : piece ? (
          <>
            Prêt à envoyer : {piece.nom} ({formaterTaille(piece.taille)})
            <Button variant="ghost" size="sm" onClick={retirerFichier}>
              Retirer le fichier
            </Button>
          </>
        ) : erreurPiece ? (
          <span className="formulaire-justification-erreur">{erreurPiece}</span>
        ) : (
          'PDF, photo JPG ou PNG, 3 Mo au plus.'
        )}
      </p>
      {pieceRecommandee && !piece && (
        <p className="formulaire-justification-note">
          Une attestation est vivement recommandée pour ce motif.
        </p>
      )}

      <label className="formulaire-justification-large" htmlFor="justification-piece">
        Ou lien vers le document (facultatif)
        <input
          id="justification-piece"
          type="url"
          value={pieceJointeUrl}
          onChange={(evenement) => setPieceJointeUrl(evenement.target.value)}
          placeholder="https://…"
        />
      </label>

      <div className="formulaire-justification-actions">
        <button type="submit" className="btn btn-primary" disabled={enCours || preparation}>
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
  enfant: PropTypes.shape({ id: PropTypes.number.isRequired }),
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
