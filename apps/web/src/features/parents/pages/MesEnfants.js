import { useEffect, useState } from 'react';
import { eduramApi, mapEnfant } from '../../../shared/api/eduramApi';
import './MesEnfants.css';

const FORMULAIRE_VIDE = { matricule: '', dateNaissance: '' };

function MesEnfants() {
  const [enfants, setEnfants] = useState([]);
  const [formulaire, setFormulaire] = useState(FORMULAIRE_VIDE);
  const [erreur, setErreur] = useState('');
  const [succes, setSucces] = useState('');
  const [chargement, setChargement] = useState(true);
  const [envoi, setEnvoi] = useState(false);

  const charger = async () => {
    try {
      const rows = await eduramApi.parents.mesEnfants();
      setEnfants(rows.map(mapEnfant));
    } catch (err) {
      setErreur(err.message);
    } finally {
      setChargement(false);
    }
  };

  useEffect(() => {
    charger();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rattacher = async (evenement) => {
    evenement.preventDefault();
    setErreur('');
    setSucces('');
    setEnvoi(true);
    try {
      const enfant = mapEnfant(await eduramApi.parents.rattacher(formulaire));
      setEnfants((precedents) => [...precedents, enfant]);
      setFormulaire(FORMULAIRE_VIDE);
      setSucces(`${enfant.nom} est désormais rattaché à votre compte.`);
    } catch (err) {
      setErreur(err.message);
    } finally {
      setEnvoi(false);
    }
  };

  const detacher = async (enfant) => {
    if (!window.confirm(`Retirer ${enfant.nom} de votre compte ?`)) return;
    setErreur('');
    setSucces('');
    try {
      await eduramApi.parents.detacher(enfant.id);
      setEnfants((precedents) => precedents.filter((e) => e.id !== enfant.id));
      setSucces(`${enfant.nom} a été retiré de votre compte.`);
    } catch (err) {
      setErreur(err.message);
    }
  };

  return (
    <div className="mes-enfants-page app-page">
      <header className="app-page-header">
        <p className="app-page-eyebrow">Mon espace tuteur</p>
        <h1 className="app-page-title">Mes enfants</h1>
        <p className="app-page-subtitle">
          Rattachez chaque enfant à votre compte pour suivre ses notes, ses absences et
          son état de compte.
        </p>
      </header>

      {erreur && <p className="app-page-alert">{erreur}</p>}
      {succes && <p className="mes-enfants-succes">{succes}</p>}

      {chargement ? (
        <p className="app-etat">Chargement de vos enfants…</p>
      ) : enfants.length === 0 ? (
        <p className="app-empty">
          Aucun enfant rattaché pour le moment. Utilisez le formulaire ci-dessous.
        </p>
      ) : (
        <div className="mes-enfants-liste">
          {enfants.map((enfant) => (
            <article key={enfant.id} className="carte-enfant">
              <div className="carte-enfant-entete">
                <div>
                  <span className="carte-enfant-lien">{enfant.lienParente || 'tuteur'}</span>
                  <h2 className="carte-enfant-nom">{enfant.nom}</h2>
                </div>
                <button
                  type="button"
                  className="carte-enfant-retirer"
                  onClick={() => detacher(enfant)}
                >
                  Retirer
                </button>
              </div>
              <dl className="carte-enfant-infos">
                <div>
                  <dt>Matricule</dt>
                  <dd>{enfant.matricule}</dd>
                </div>
                <div>
                  <dt>Classe</dt>
                  <dd>{enfant.classeNom || 'Non affecté'}</dd>
                </div>
                <div>
                  <dt>Niveau</dt>
                  <dd>{enfant.niveau || '—'}</dd>
                </div>
                <div>
                  <dt>Statut</dt>
                  <dd>{enfant.statutScolaire || '—'}</dd>
                </div>
              </dl>
            </article>
          ))}
        </div>
      )}

      <section className="app-section">
        <h2 className="app-section-title">Rattacher un enfant</h2>
        <p className="mes-enfants-aide">
          Le matricule figure sur le bulletin, la carte d’élève et la fiche remise par
          l’école ; la date de naissance confirme que l’enfant est bien le vôtre.
        </p>
        <form className="mes-enfants-formulaire" onSubmit={rattacher}>
          <label htmlFor="matricule-enfant">
            Matricule de l’élève
            <input
              id="matricule-enfant"
              type="text"
              value={formulaire.matricule}
              onChange={(evenement) =>
                setFormulaire({ ...formulaire, matricule: evenement.target.value })
              }
              placeholder="Ex. ELV-2024-0187"
              required
            />
          </label>
          <label htmlFor="naissance-enfant">
            Date de naissance
            <input
              id="naissance-enfant"
              type="date"
              value={formulaire.dateNaissance}
              onChange={(evenement) =>
                setFormulaire({ ...formulaire, dateNaissance: evenement.target.value })
              }
              required
            />
          </label>
          <button type="submit" className="btn btn-primary" disabled={envoi}>
            {envoi ? 'Rattachement…' : 'Rattacher cet enfant'}
          </button>
        </form>
      </section>
    </div>
  );
}

export default MesEnfants;
