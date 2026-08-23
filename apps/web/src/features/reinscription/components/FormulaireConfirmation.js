import { useState } from 'react';
import PropTypes from 'prop-types';

function FormulaireConfirmation({ demande, classes, onConfirmer }) {
  const [poursuit, setPoursuit] = useState(true);
  const [classeSouhaiteeId, setClasseSouhaiteeId] = useState(
    demande.classeSouhaiteeId ? String(demande.classeSouhaiteeId) : ''
  );
  const [commentaireParent, setCommentaireParent] = useState(demande.commentaireParent || '');
  const [tuteurTelephone, setTuteurTelephone] = useState(demande.tuteurTelephone || '');
  const [tuteurEmail, setTuteurEmail] = useState(demande.tuteurEmail || '');
  const [adresseMiseAJour, setAdresseMiseAJour] = useState(demande.adresseMiseAJour || '');
  const [envoi, setEnvoi] = useState(false);

  const envoyer = async (evenement) => {
    evenement.preventDefault();
    if (envoi) return;
    setEnvoi(true);
    try {
      await onConfirmer(demande.id, {
        poursuit,
        classeSouhaiteeId: poursuit && classeSouhaiteeId ? Number(classeSouhaiteeId) : undefined,
        commentaireParent,
        tuteurTelephone,
        tuteurEmail,
        adresseMiseAJour,
      });
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <form className="reinscription-formulaire" onSubmit={envoyer}>
      <fieldset className="reinscription-choix">
        <legend>Décision pour {demande.eleveNom}</legend>
        <label>
          <input
            type="radio"
            name={`poursuit-${demande.id}`}
            checked={poursuit}
            onChange={() => setPoursuit(true)}
          />
          Je réinscris mon enfant
        </label>
        <label>
          <input
            type="radio"
            name={`poursuit-${demande.id}`}
            checked={!poursuit}
            onChange={() => setPoursuit(false)}
          />
          Mon enfant quitte l’établissement
        </label>
      </fieldset>

      {poursuit && (
        <label className="reinscription-champ">
          Classe souhaitée
          <select
            value={classeSouhaiteeId}
            onChange={(e) => setClasseSouhaiteeId(e.target.value)}
          >
            <option value="">Laisser l’école décider</option>
            {classes.map((classe) => (
              <option key={classe.Id} value={classe.Id}>
                {classe.Nom}
                {classe.Niveau ? ` (${classe.Niveau})` : ''}
              </option>
            ))}
          </select>
        </label>
      )}

      <div className="reinscription-grille">
        <label className="reinscription-champ">
          Téléphone du tuteur
          <input
            value={tuteurTelephone}
            onChange={(e) => setTuteurTelephone(e.target.value)}
            placeholder="0812345678"
          />
        </label>
        <label className="reinscription-champ">
          E-mail du tuteur
          <input
            type="email"
            value={tuteurEmail}
            onChange={(e) => setTuteurEmail(e.target.value)}
          />
        </label>
        <label className="reinscription-champ reinscription-champ-large">
          Adresse mise à jour
          <input
            value={adresseMiseAJour}
            onChange={(e) => setAdresseMiseAJour(e.target.value)}
          />
        </label>
      </div>

      <label className="reinscription-champ">
        Commentaire
        <textarea
          rows={3}
          value={commentaireParent}
          onChange={(e) => setCommentaireParent(e.target.value)}
          placeholder="Précision utile pour le secrétariat"
        />
      </label>

      <button type="submit" className="btn btn-primary" disabled={envoi}>
        {envoi ? 'Envoi…' : poursuit ? 'Confirmer la réinscription' : 'Annoncer le départ'}
      </button>
    </form>
  );
}

FormulaireConfirmation.propTypes = {
  demande: PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
    eleveNom: PropTypes.string,
    classeSouhaiteeId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    commentaireParent: PropTypes.string,
    tuteurTelephone: PropTypes.string,
    tuteurEmail: PropTypes.string,
    adresseMiseAJour: PropTypes.string,
  }).isRequired,
  classes: PropTypes.arrayOf(
    PropTypes.shape({
      Id: PropTypes.number.isRequired,
      Nom: PropTypes.string,
      Niveau: PropTypes.string,
    })
  ).isRequired,
  onConfirmer: PropTypes.func.isRequired,
};

export default FormulaireConfirmation;
