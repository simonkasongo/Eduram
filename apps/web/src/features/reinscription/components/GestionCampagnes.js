import { useState } from 'react';
import PropTypes from 'prop-types';
import { formaterDate } from '../../../shared/utils/dates';

function GestionCampagnes({ campagnes, annees, onCreer, onLancer }) {
  const [libelle, setLibelle] = useState('');
  const [anneeSource, setAnneeSource] = useState('');
  const [anneeCible, setAnneeCible] = useState('');
  const [dateOuverture, setDateOuverture] = useState('');
  const [dateFermeture, setDateFermeture] = useState('');
  const [messageAccueil, setMessageAccueil] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [lancement, setLancement] = useState(null);

  const envoyer = async (evenement) => {
    evenement.preventDefault();
    if (envoi) return;
    setEnvoi(true);
    try {
      const cree = await onCreer({
        libelle,
        anneeScolaireSourceId: Number(anneeSource),
        anneeScolaireCibleId: Number(anneeCible),
        dateOuverture,
        dateFermeture,
        messageAccueil,
      });
      if (cree) {
        setLibelle('');
        setMessageAccueil('');
      }
    } finally {
      setEnvoi(false);
    }
  };

  const lancer = async (id) => {
    setLancement(id);
    try {
      await onLancer(id);
    } finally {
      setLancement(null);
    }
  };

  return (
    <section>
      {campagnes.length === 0 ? (
        <p className="app-empty">Aucune campagne pour le moment.</p>
      ) : (
        <div className="reinscription-campagnes">
          {campagnes.map((campagne) => (
            <article key={campagne.Id} className="reinscription-campagne">
              <div>
                <h3 className="reinscription-carte-titre">{campagne.Libelle}</h3>
                <p className="reinscription-carte-meta">
                  {campagne.AnneeSourceLibelle} → {campagne.AnneeCibleLibelle}
                  {' · '}
                  {formaterDate(campagne.DateOuverture)} au{' '}
                  {formaterDate(campagne.DateFermeture)}
                </p>
                <p className="reinscription-carte-meta">
                  {campagne.NbDemandes || 0} demande(s) · {campagne.NbEnAttente || 0} à confirmer
                  · {campagne.NbConfirmees || 0} confirmée(s)
                </p>
              </div>
              <button
                type="button"
                className="btn btn-accent"
                onClick={() => lancer(campagne.Id)}
                disabled={lancement === campagne.Id}
              >
                {lancement === campagne.Id ? 'Lancement…' : 'Lancer / relancer'}
              </button>
            </article>
          ))}
        </div>
      )}

      <form className="reinscription-formulaire" onSubmit={envoyer}>
        <h2 className="app-section-title">Nouvelle campagne</h2>
        <div className="reinscription-grille">
          <label className="reinscription-champ reinscription-champ-large">
            Libellé *
            <input
              required
              value={libelle}
              onChange={(e) => setLibelle(e.target.value)}
              placeholder="Réinscription 2026-2027"
            />
          </label>
          <label className="reinscription-champ">
            Année source *
            <select
              required
              value={anneeSource}
              onChange={(e) => setAnneeSource(e.target.value)}
            >
              <option value="">Choisir…</option>
              {annees.map((annee) => (
                <option key={annee.Id} value={annee.Id}>
                  {annee.Libelle}
                </option>
              ))}
            </select>
          </label>
          <label className="reinscription-champ">
            Année cible *
            <select required value={anneeCible} onChange={(e) => setAnneeCible(e.target.value)}>
              <option value="">Choisir…</option>
              {annees.map((annee) => (
                <option key={annee.Id} value={annee.Id}>
                  {annee.Libelle}
                </option>
              ))}
            </select>
          </label>
          <label className="reinscription-champ">
            Ouverture *
            <input
              required
              type="date"
              value={dateOuverture}
              onChange={(e) => setDateOuverture(e.target.value)}
            />
          </label>
          <label className="reinscription-champ">
            Fermeture *
            <input
              required
              type="date"
              value={dateFermeture}
              onChange={(e) => setDateFermeture(e.target.value)}
            />
          </label>
        </div>
        <label className="reinscription-champ">
          Message aux tuteurs
          <textarea
            rows={3}
            value={messageAccueil}
            onChange={(e) => setMessageAccueil(e.target.value)}
          />
        </label>
        <button type="submit" className="btn btn-primary" disabled={envoi}>
          {envoi ? 'Création…' : 'Créer la campagne'}
        </button>
      </form>
    </section>
  );
}

GestionCampagnes.propTypes = {
  campagnes: PropTypes.arrayOf(
    PropTypes.shape({
      Id: PropTypes.number.isRequired,
      Libelle: PropTypes.string,
    })
  ).isRequired,
  annees: PropTypes.arrayOf(
    PropTypes.shape({
      Id: PropTypes.number.isRequired,
      Libelle: PropTypes.string,
    })
  ).isRequired,
  onCreer: PropTypes.func.isRequired,
  onLancer: PropTypes.func.isRequired,
};

export default GestionCampagnes;
