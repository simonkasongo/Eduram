import { useState } from 'react';
import PropTypes from 'prop-types';
import './FormulaireMessage.css';

// Flux de données inverse (cf. cours 4) : le formulaire remonte le
// destinataire choisi, l'objet et le contenu au composant parent via
// onEnvoyer, qui construit le vrai enregistrement Message.
function FormulaireMessage({ destinatairesPossibles, onEnvoyer }) {
  const [valeurs, setValeurs] = useState({
    destinataire: destinatairesPossibles[0]?.value ?? '',
    objet: '',
    contenu: '',
  });

  const gererChangement = (evenement) => {
    const { name, value } = evenement.target;
    setValeurs((precedentes) => ({ ...precedentes, [name]: value }));
  };

  const gererEnvoi = (evenement) => {
    evenement.preventDefault();

    if (!valeurs.objet || !valeurs.contenu) {
      return;
    }

    onEnvoyer(valeurs);
    setValeurs((precedentes) => ({ ...precedentes, objet: '', contenu: '' }));
  };

  return (
    <form className="formulaire-message" onSubmit={gererEnvoi}>
      <select
        name="destinataire"
        value={valeurs.destinataire}
        onChange={gererChangement}
        className="formulaire-message-champ"
        aria-label="Destinataire"
      >
        {destinatairesPossibles.map((destinataire) => (
          <option key={destinataire.value} value={destinataire.value}>{destinataire.label}</option>
        ))}
      </select>

      <input
        type="text"
        name="objet"
        placeholder="Objet"
        value={valeurs.objet}
        onChange={gererChangement}
        className="formulaire-message-champ"
      />

      <textarea
        name="contenu"
        placeholder="Votre message…"
        value={valeurs.contenu}
        onChange={gererChangement}
        className="formulaire-message-champ formulaire-message-texte"
        rows={3}
      />

      <button type="submit" className="btn btn-primary">Envoyer</button>
    </form>
  );
}

FormulaireMessage.propTypes = {
  destinatairesPossibles: PropTypes.arrayOf(
    PropTypes.shape({ value: PropTypes.string.isRequired, label: PropTypes.string.isRequired })
  ).isRequired,
  onEnvoyer: PropTypes.func.isRequired,
};

export default FormulaireMessage;
