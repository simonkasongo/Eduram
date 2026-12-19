import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { useAuth } from '../../../app/providers/AuthProvider';
import { useModules } from '../../../app/providers/ModulesProvider';
import { eduramApi } from '../../../shared/api/eduramApi';
import { PERMISSIONS, roleAPermission } from '../../../shared/rbac';
import './ModulesEtablissement.css';
import { Alert } from '../../../shared/components/ui';

/** Regroupements au-dessus de l'école, tels qu'on les rencontre en RDC. */
const TYPES_RESEAU = [
  { value: 'conventionne_catholique', label: 'Réseau conventionné catholique' },
  { value: 'conventionne_protestant', label: 'Réseau conventionné protestant' },
  { value: 'conventionne_kimbanguiste', label: 'Réseau conventionné kimbanguiste' },
  { value: 'conventionne_islamique', label: 'Réseau conventionné islamique' },
  { value: 'coordination', label: 'Coordination diocésaine ou provinciale' },
  { value: 'sous_division_epst', label: 'Sous-division de l’EPST' },
  { value: 'groupe_prive', label: 'Groupe scolaire privé' },
];

const RESEAU_VIDE = {
  nom: '',
  sigle: '',
  type: TYPES_RESEAU[0].value,
  province: '',
  ville: '',
};

function ModulesEtablissement() {
  const { utilisateur } = useAuth();
  const { recharger } = useModules();
  const [modules, setModules] = useState([]);
  const [reseau, setReseau] = useState(null);
  const [reseaux, setReseaux] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [enregistrement, setEnregistrement] = useState(false);
  const [erreur, setErreur] = useState('');
  const [succes, setSucces] = useState('');

  const peutGererModules = roleAPermission(utilisateur.role, PERMISSIONS.MODULES_MANAGE);
  const peutGererReseau = roleAPermission(
    utilisateur.role,
    PERMISSIONS.ETABLISSEMENT_MANAGE
  );

  const charger = async () => {
    setChargement(true);
    setErreur('');
    try {
      const [configuration, rattachement] = await Promise.all([
        eduramApi.modules.lister(),
        eduramApi.modules.reseau().catch(() => ({ reseau: null, reseaux: [] })),
      ]);
      setModules(configuration?.modules || []);
      setReseau(rattachement?.reseau || null);
      setReseaux(rattachement?.reseaux || []);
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

  const basculer = (cle) => {
    setSucces('');
    setModules((precedents) =>
      precedents.map((mod) =>
        mod.cle === cle && !mod.verrouille ? { ...mod, actif: !mod.actif } : mod
      )
    );
  };

  const enregistrer = async () => {
    setEnregistrement(true);
    setErreur('');
    setSucces('');
    try {
      const reponse = await eduramApi.modules.enregistrer(
        modules.map((mod) => ({ cle: mod.cle, actif: mod.actif, ordre: mod.ordre }))
      );
      setModules(reponse?.modules || modules);
      // Rafraîchit la navigation de l'utilisateur sans attendre un rechargement.
      await recharger();
      setSucces('Configuration enregistrée. La navigation a été mise à jour.');
    } catch (err) {
      setErreur(err.message);
    } finally {
      setEnregistrement(false);
    }
  };

  const enregistrerReseau = async (payload) => {
    setErreur('');
    setSucces('');
    try {
      const reponse = await eduramApi.modules.enregistrerReseau(payload);
      setReseau(reponse?.reseau || null);
      setReseaux(reponse?.reseaux || []);
      setSucces(
        reponse?.reseau
          ? `L’établissement est rattaché au réseau ${reponse.reseau.nom}.`
          : 'L’établissement est désormais indépendant.'
      );
    } catch (err) {
      setErreur(err.message);
    }
  };

  const actifs = modules.filter((mod) => mod.actif).length;

  return (
    <div className="modules-etablissement app-page">
      <header className="app-page-header">
        <p className="app-page-eyebrow">Administration</p>
        <h1 className="app-page-title">Modules de l’établissement</h1>
        <p className="app-page-subtitle">
          Désactiver un module le retire immédiatement de la navigation et du tableau de
          bord de tous les utilisateurs de l’école.
        </p>
      </header>

      {erreur && <Alert tone="danger">{erreur}</Alert>}
      {succes && <Alert tone="success">{succes}</Alert>}

      {chargement ? (
        <p className="app-etat">Chargement de la configuration…</p>
      ) : (
        <>
          <div className="modules-entete">
            <span className="modules-compteur">
              {actifs} module{actifs > 1 ? 's' : ''} actif{actifs > 1 ? 's' : ''} sur{' '}
              {modules.length}
            </span>
            {peutGererModules && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={enregistrer}
                disabled={enregistrement}
              >
                {enregistrement ? 'Enregistrement…' : 'Enregistrer la configuration'}
              </button>
            )}
          </div>

          <ul className="modules-liste">
            {modules.map((mod) => (
              <li
                key={mod.cle}
                className={mod.actif ? 'modules-carte modules-carte-active' : 'modules-carte'}
              >
                <div className="modules-carte-texte">
                  <h2 className="modules-carte-titre">{mod.libelle}</h2>
                  <p className="modules-carte-description">{mod.description}</p>
                  <code className="modules-carte-route">{mod.route}</code>
                </div>
                {mod.verrouille ? (
                  <span className="modules-verrouille">Toujours actif</span>
                ) : (
                  <BasculeModule
                    cle={mod.cle}
                    libelle={mod.libelle}
                    actif={mod.actif}
                    desactive={!peutGererModules}
                    onBasculer={basculer}
                  />
                )}
              </li>
            ))}
          </ul>

          <SectionReseau
            reseau={reseau}
            reseaux={reseaux}
            modifiable={peutGererReseau}
            onEnregistrer={enregistrerReseau}
          />
        </>
      )}
    </div>
  );
}

function BasculeModule({ cle, libelle, actif, desactive = false, onBasculer }) {
  return (
    <label className="modules-bascule">
      <input
        type="checkbox"
        checked={actif}
        disabled={desactive}
        onChange={() => onBasculer(cle)}
        aria-label={`Activer le module ${libelle}`}
      />
      <span className="modules-bascule-piste" aria-hidden="true" />
      <span className="modules-bascule-etat">{actif ? 'Activé' : 'Désactivé'}</span>
    </label>
  );
}

BasculeModule.propTypes = {
  cle: PropTypes.string.isRequired,
  libelle: PropTypes.string.isRequired,
  actif: PropTypes.bool.isRequired,
  desactive: PropTypes.bool,
  onBasculer: PropTypes.func.isRequired,
};

function SectionReseau({ reseau = null, reseaux = [], modifiable = false, onEnregistrer }) {
  const [mode, setMode] = useState(reseau ? 'existant' : 'independant');
  const [selection, setSelection] = useState(reseau ? String(reseau.id) : '');
  const [nouveau, setNouveau] = useState(RESEAU_VIDE);
  const [envoi, setEnvoi] = useState(false);

  useEffect(() => {
    setMode(reseau ? 'existant' : 'independant');
    setSelection(reseau ? String(reseau.id) : '');
  }, [reseau]);

  const soumettre = async (evenement) => {
    evenement.preventDefault();
    setEnvoi(true);
    try {
      if (mode === 'nouveau') {
        await onEnregistrer({ nouveauReseau: nouveau });
        setNouveau(RESEAU_VIDE);
      } else if (mode === 'existant') {
        await onEnregistrer({ reseauScolaireId: selection ? Number(selection) : null });
      } else {
        await onEnregistrer({ reseauScolaireId: null });
      }
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <section className="app-section">
      <h2 className="app-section-title">Réseau scolaire</h2>
      <p className="modules-aide">
        Rattachez l’école à sa coordination ou à son réseau conventionné. Rester
        indépendant est un choix courant : beaucoup d’écoles privées n’appartiennent à
        aucun regroupement.
      </p>

      <p className="modules-reseau-actuel">
        Rattachement actuel :{' '}
        <strong>
          {reseau ? `${reseau.nom}${reseau.sigle ? ` (${reseau.sigle})` : ''}` : 'Aucun'}
        </strong>
      </p>

      {!modifiable ? (
        <p className="modules-aide">
          Seule la direction peut modifier le rattachement de l’établissement.
        </p>
      ) : (
        <form className="modules-reseau-form" onSubmit={soumettre}>
          <div className="modules-reseau-choix">
            <label>
              <input
                type="radio"
                name="mode-reseau"
                checked={mode === 'existant'}
                onChange={() => setMode('existant')}
              />
              Rattacher à un réseau existant
            </label>
            <label>
              <input
                type="radio"
                name="mode-reseau"
                checked={mode === 'nouveau'}
                onChange={() => setMode('nouveau')}
              />
              Créer un nouveau réseau
            </label>
            <label>
              <input
                type="radio"
                name="mode-reseau"
                checked={mode === 'independant'}
                onChange={() => setMode('independant')}
              />
              École indépendante
            </label>
          </div>

          {mode === 'existant' && (
            <label className="modules-champ">
              Réseau
              <select value={selection} onChange={(e) => setSelection(e.target.value)}>
                <option value="">Choisir…</option>
                {reseaux.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.nom}
                    {r.sigle ? ` (${r.sigle})` : ''}
                    {r.ville ? ` — ${r.ville}` : ''}
                  </option>
                ))}
              </select>
            </label>
          )}

          {mode === 'nouveau' && (
            <div className="modules-reseau-grille">
              <label className="modules-champ">
                Nom du réseau *
                <input
                  required
                  value={nouveau.nom}
                  onChange={(e) => setNouveau({ ...nouveau, nom: e.target.value })}
                />
              </label>
              <label className="modules-champ">
                Sigle
                <input
                  value={nouveau.sigle}
                  onChange={(e) => setNouveau({ ...nouveau, sigle: e.target.value })}
                />
              </label>
              <label className="modules-champ">
                Type *
                <select
                  value={nouveau.type}
                  onChange={(e) => setNouveau({ ...nouveau, type: e.target.value })}
                >
                  {TYPES_RESEAU.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="modules-champ">
                Province
                <input
                  value={nouveau.province}
                  onChange={(e) => setNouveau({ ...nouveau, province: e.target.value })}
                />
              </label>
              <label className="modules-champ">
                Ville
                <input
                  value={nouveau.ville}
                  onChange={(e) => setNouveau({ ...nouveau, ville: e.target.value })}
                />
              </label>
            </div>
          )}

          <button type="submit" className="btn btn-secondary" disabled={envoi}>
            {envoi ? 'Enregistrement…' : 'Enregistrer le rattachement'}
          </button>
        </form>
      )}
    </section>
  );
}

SectionReseau.propTypes = {
  reseau: PropTypes.shape({
    id: PropTypes.number,
    nom: PropTypes.string,
    sigle: PropTypes.string,
  }),
  reseaux: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.number,
      nom: PropTypes.string,
      sigle: PropTypes.string,
      ville: PropTypes.string,
    })
  ),
  modifiable: PropTypes.bool,
  onEnregistrer: PropTypes.func.isRequired,
};

SectionReseau.defaultProps = {
  reseau: null,
  reseaux: [],
  modifiable: false,
};

export default ModulesEtablissement;
