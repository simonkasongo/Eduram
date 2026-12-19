import { useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { RESULTATS_INTERVENTION, TYPES_INTERVENTION } from '../../../shared/rbac';
import { dateDuJourIso, formaterDate } from '../../../shared/utils/dates';

const VALEURS_INITIALES = {
  eleveId: '',
  observationId: '',
  type: TYPES_INTERVENTION[0].cle,
  libelle: '',
  description: '',
  dateIntervention: dateDuJourIso(),
  resultat: 'en_cours',
  partageParent: false,
};

function FormulaireIntervention({ eleves, observations, onEnregistrer }) {
  const [valeurs, setValeurs] = useState(VALEURS_INITIALES);
  const [envoi, setEnvoi] = useState(false);

  // Une intervention se rattache à une observation du même élève : la liste
  // proposée suit donc l'élève sélectionné.
  const observationsRattachables = useMemo(
    () =>
      valeurs.eleveId
        ? observations.filter((o) => String(o.eleveId) === String(valeurs.eleveId))
        : [],
    [observations, valeurs.eleveId]
  );

  const gerer = (champ) => (evenement) => {
    const { type, checked, value } = evenement.target;
    setValeurs((precedentes) => ({
      ...precedentes,
      [champ]: type === 'checkbox' ? checked : value,
      ...(champ === 'eleveId' ? { observationId: '' } : {}),
    }));
  };

  const envoyer = async (evenement) => {
    evenement.preventDefault();
    if (!valeurs.eleveId || !valeurs.libelle || envoi) return;

    setEnvoi(true);
    try {
      const enregistre = await onEnregistrer({
        eleveId: Number(valeurs.eleveId),
        observationId: valeurs.observationId ? Number(valeurs.observationId) : undefined,
        type: valeurs.type,
        libelle: valeurs.libelle,
        description: valeurs.description,
        dateIntervention: valeurs.dateIntervention,
        resultat: valeurs.resultat,
        partageParent: valeurs.partageParent,
      });
      if (enregistre) {
        setValeurs((precedentes) => ({
          ...VALEURS_INITIALES,
          eleveId: precedentes.eleveId,
          dateIntervention: precedentes.dateIntervention,
        }));
      }
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <form className="soi-formulaire" onSubmit={envoyer}>
      <h2 className="app-section-title">Consigner une intervention</h2>

      <div className="soi-formulaire-grille">
        <label className="soi-champ">
          Élève *
          <select required value={valeurs.eleveId} onChange={gerer('eleveId')}>
            <option value="">Choisir…</option>
            {eleves.map((eleve) => (
              <option key={eleve.Id} value={eleve.Id}>
                {[eleve.Prenom, eleve.Postnom, eleve.Nom].filter(Boolean).join(' ')}
                {eleve.ClasseNom ? ` — ${eleve.ClasseNom}` : ''}
              </option>
            ))}
          </select>
        </label>

        <label className="soi-champ">
          Nature *
          <select value={valeurs.type} onChange={gerer('type')}>
            {TYPES_INTERVENTION.map((type) => (
              <option key={type.cle} value={type.cle}>
                {type.libelle}
              </option>
            ))}
          </select>
        </label>

        <label className="soi-champ soi-champ-large">
          Observation rattachée
          <select
            value={valeurs.observationId}
            onChange={gerer('observationId')}
            disabled={!valeurs.eleveId}
          >
            <option value="">Aucune (intervention autonome)</option>
            {observationsRattachables.map((observation) => (
              <option key={observation.id} value={observation.id}>
                {formaterDate(observation.dateObservation)} — {observation.descripteur}
              </option>
            ))}
          </select>
        </label>

        <label className="soi-champ soi-champ-large">
          Intitulé *
          <input
            required
            value={valeurs.libelle}
            onChange={gerer('libelle')}
            placeholder="Entretien avec l’élève et rappel du règlement"
          />
        </label>

        <label className="soi-champ">
          Date
          <input
            type="date"
            value={valeurs.dateIntervention}
            onChange={gerer('dateIntervention')}
          />
        </label>

        <label className="soi-champ">
          Résultat
          <select value={valeurs.resultat} onChange={gerer('resultat')}>
            {RESULTATS_INTERVENTION.map((resultat) => (
              <option key={resultat.cle} value={resultat.cle}>
                {resultat.libelle}
              </option>
            ))}
          </select>
        </label>
      </div>

      <label className="soi-champ">
        Déroulé
        <textarea
          rows={3}
          value={valeurs.description}
          onChange={gerer('description')}
          placeholder="Ce qui a été dit, décidé, et la suite prévue."
        />
      </label>

      <div className="soi-formulaire-partages">
        <label className="soi-check">
          <input
            type="checkbox"
            checked={valeurs.partageParent}
            onChange={gerer('partageParent')}
          />
          Partager avec le tuteur
        </label>
      </div>

      <button type="submit" className="btn btn-primary" disabled={envoi}>
        {envoi ? 'Enregistrement…' : 'Enregistrer l’intervention'}
      </button>
    </form>
  );
}

FormulaireIntervention.propTypes = {
  eleves: PropTypes.arrayOf(
    PropTypes.shape({
      Id: PropTypes.number.isRequired,
      Nom: PropTypes.string,
      Postnom: PropTypes.string,
      Prenom: PropTypes.string,
      ClasseNom: PropTypes.string,
    })
  ).isRequired,
  observations: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
      eleveId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
      descripteur: PropTypes.string,
      dateObservation: PropTypes.oneOfType([PropTypes.string, PropTypes.instanceOf(Date)]),
    })
  ).isRequired,
  onEnregistrer: PropTypes.func.isRequired,
};

export default FormulaireIntervention;
