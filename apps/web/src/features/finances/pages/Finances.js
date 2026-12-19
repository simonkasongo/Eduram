import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../../app/providers/AuthProvider';
import { eduramApi } from '../../../shared/api/eduramApi';
import { ROLES } from '../../../shared/rbac';
import './Finances.css';
import { Alert, LoadingState } from '../../../shared/components/ui';

const FILTRES_VIDES = {
  nom: '',
  prenom: '',
  postnom: '',
  classeId: '',
  option: '',
  statut: '',
  matricule: '',
};

function Finances() {
  const { utilisateur } = useAuth();
  const [etats, setEtats] = useState([]);
  const [classes, setClasses] = useState([]);
  const [filtres, setFiltres] = useState(FILTRES_VIDES);
  const [erreur, setErreur] = useState('');
  const [chargement, setChargement] = useState(true);

  const charger = async (params = filtres) => {
    setChargement(true);
    setErreur('');
    try {
      const [rows, cls] = await Promise.all([
        eduramApi.finances.etatComptes(params),
        eduramApi.classes().catch(() => []),
      ]);
      setEtats(rows);
      setClasses(cls);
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

  const totaux = useMemo(() => {
    return etats.reduce(
      (acc, e) => ({
        du: acc.du + Number(e.MontantDu || 0),
        paye: acc.paye + Number(e.MontantPaye || 0),
        solde: acc.solde + Number(e.Solde || 0),
      }),
      { du: 0, paye: 0, solde: 0 }
    );
  }, [etats]);

  const appliquer = (e) => {
    e.preventDefault();
    charger(filtres);
  };

  const reset = () => {
    setFiltres(FILTRES_VIDES);
    charger(FILTRES_VIDES);
  };

  const estAdmin = ![ROLES.ELEVE, ROLES.PARENT, ROLES.ENSEIGNANT].includes(utilisateur.role);

  return (
    <div className="finances-page app-page">
      <header className="app-page-header">
        <p className="app-page-eyebrow">Finances</p>
        <h1 className="finances-titre">État de compte</h1>
        <p className="finances-sous-titre">
          {etats.length} élève(s) — Solde global {totaux.solde.toFixed(2)} USD (payé{' '}
          {totaux.paye.toFixed(2)} / dû {totaux.du.toFixed(2)}).
        </p>
      </header>

      {estAdmin && (
        <form className="etat-filtres" onSubmit={appliquer}>
          <input
            placeholder="Nom"
            value={filtres.nom}
            onChange={(e) => setFiltres({ ...filtres, nom: e.target.value })}
          />
          <input
            placeholder="Post-nom"
            value={filtres.postnom}
            onChange={(e) => setFiltres({ ...filtres, postnom: e.target.value })}
          />
          <input
            placeholder="Prénom"
            value={filtres.prenom}
            onChange={(e) => setFiltres({ ...filtres, prenom: e.target.value })}
          />
          <input
            placeholder="Matricule"
            value={filtres.matricule}
            onChange={(e) => setFiltres({ ...filtres, matricule: e.target.value })}
          />
          <select
            value={filtres.classeId}
            onChange={(e) => setFiltres({ ...filtres, classeId: e.target.value })}
          >
            <option value="">Toutes les classes</option>
            {classes.map((c) => (
              <option key={c.Id} value={c.Id}>
                {c.Nom}
              </option>
            ))}
          </select>
          <input
            placeholder="Option"
            value={filtres.option}
            onChange={(e) => setFiltres({ ...filtres, option: e.target.value })}
          />
          <select
            value={filtres.statut}
            onChange={(e) => setFiltres({ ...filtres, statut: e.target.value })}
          >
            <option value="">Tous les statuts</option>
            <option value="solde">Soldé</option>
            <option value="partiel">Partiel</option>
            <option value="impaye">Impayé</option>
          </select>
          <button type="submit" className="btn btn-primary">
            Filtrer
          </button>
          <button type="button" className="btn btn-secondary" onClick={reset}>
            Réinitialiser
          </button>
        </form>
      )}

      {erreur && <Alert tone="danger">{erreur}</Alert>}
      {chargement ? (
        <LoadingState label="Chargement de l’état de compte…" variant="table" />
      ) : etats.length === 0 ? (
        <p className="app-empty">Aucun état de compte pour ces critères.</p>
      ) : (
        <table className="tableau-notes etat-table">
          <thead>
            <tr>
              <th>Matricule</th>
              <th>Élève</th>
              <th>Classe</th>
              <th>Option</th>
              <th>Dû</th>
              <th>Payé</th>
              <th>Solde</th>
              <th>Statut</th>
            </tr>
          </thead>
          <tbody>
            {etats.map((e) => (
              <tr key={e.EleveId}>
                <td>{e.Matricule}</td>
                <td>{[e.Prenom, e.Postnom, e.Nom].filter(Boolean).join(' ')}</td>
                <td>{e.ClasseNom || '—'}</td>
                <td>{e.OptionScolaire || '—'}</td>
                <td>{Number(e.MontantDu || 0).toFixed(2)}</td>
                <td>{Number(e.MontantPaye || 0).toFixed(2)}</td>
                <td>{Number(e.Solde || 0).toFixed(2)}</td>
                <td>
                  <span className={`etat-badge etat-badge-${e.StatutCompte}`}>
                    {e.StatutCompte}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export default Finances;
