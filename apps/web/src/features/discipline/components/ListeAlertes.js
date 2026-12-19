import { useState } from 'react';
import PropTypes from 'prop-types';
import { formaterDate } from '../../../shared/utils/dates';

function ListeAlertes({ declenchements, peutTraiter, onTraiter }) {
  const [commentaires, setCommentaires] = useState({});
  const [enCours, setEnCours] = useState(null);

  if (declenchements.length === 0) {
    return <p className="app-empty">Aucune alerte de protocole en attente.</p>;
  }

  const traiter = async (alerte) => {
    setEnCours(alerte.id);
    try {
      await onTraiter(alerte.id, commentaires[alerte.id] || '');
    } finally {
      setEnCours(null);
    }
  };

  return (
    <div className="soi-alertes">
      {declenchements.map((alerte) => (
        <article
          key={alerte.id}
          className={alerte.traite ? 'soi-alerte soi-alerte-traitee' : 'soi-alerte'}
        >
          <div className="soi-alerte-entete">
            <div>
              <span className="soi-alerte-protocole">{alerte.protocoleNom}</span>
              <h3 className="soi-carte-titre">{alerte.eleveNom}</h3>
            </div>
            <span className="soi-alerte-compte">{alerte.occurrences} fait(s)</span>
          </div>

          <p className="soi-carte-meta">
            {alerte.classeNom ? `${alerte.classeNom} · ` : ''}
            Déclenchée le {formaterDate(alerte.dateDeclenchement, 'long')}
          </p>

          {alerte.traite ? (
            <p className="soi-carte-commentaire">
              Traitée{alerte.traiteParNom ? ` par ${alerte.traiteParNom}` : ''}
              {alerte.commentaire ? ` — ${alerte.commentaire}` : ''}
            </p>
          ) : (
            peutTraiter && (
              <div className="soi-alerte-action">
                <input
                  value={commentaires[alerte.id] || ''}
                  onChange={(e) =>
                    setCommentaires((precedents) => ({
                      ...precedents,
                      [alerte.id]: e.target.value,
                    }))
                  }
                  placeholder="Suite donnée (convocation, entretien…)"
                />
                <button
                  type="button"
                  className="btn btn-accent"
                  onClick={() => traiter(alerte)}
                  disabled={enCours === alerte.id}
                >
                  Marquer traité
                </button>
              </div>
            )
          )}
        </article>
      ))}
    </div>
  );
}

ListeAlertes.propTypes = {
  declenchements: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
      protocoleNom: PropTypes.string,
      eleveNom: PropTypes.string,
      classeNom: PropTypes.string,
      occurrences: PropTypes.number,
      dateDeclenchement: PropTypes.oneOfType([PropTypes.string, PropTypes.instanceOf(Date)]),
      traite: PropTypes.bool,
      commentaire: PropTypes.string,
      traiteParNom: PropTypes.string,
    })
  ).isRequired,
  peutTraiter: PropTypes.bool.isRequired,
  onTraiter: PropTypes.func.isRequired,
};

export default ListeAlertes;
