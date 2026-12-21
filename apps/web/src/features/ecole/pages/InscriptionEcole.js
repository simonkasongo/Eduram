import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../app/providers/AuthProvider';
import { eduramApi } from '../../../shared/api/eduramApi';
import { STATUTS_LEGAUX, TYPES_ETABLISSEMENT } from '../../../shared/rbac';
import {
  PROVINCES_RDC,
  villesDeProvince,
  communesDeVille,
} from '../../../shared/data/geographieRdc';
import {
  rechercherEcoles,
  NB_ECOLES_CATALOGUE,
} from '../../../shared/data/ecolesMinistere';
import { Alert } from '../../../shared/components/ui';
import './InscriptionEcole.css';

const ETAT_INITIAL = {
  nom: '',
  sigle: '',
  type: 'college',
  statutLegal: 'conventionne_catholique',
  numeroMinistere: '',
  province: 'Kinshasa',
  ville: 'Kinshasa',
  commune: 'Gombe',
  adresse: '',
  telephone: '',
  emailEcole: '',
  prefNom: '',
  prefPostnom: '',
  prefPrenom: '',
  prefEmail: '',
  prefTelephone: '',
  prefMotDePasse: '',
  prefConfirmation: '',
};

function InscriptionEcole() {
  const [etape, setEtape] = useState(1);
  const [form, setForm] = useState(ETAT_INITIAL);
  const [erreur, setErreur] = useState('');
  const [enCours, setEnCours] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const [listeOuverte, setListeOuverte] = useState(false);
  const suggestRef = useRef(null);
  const { etablirSession, estConnecte } = useAuth();
  const navigate = useNavigate();

  const villes = useMemo(() => villesDeProvince(form.province), [form.province]);
  const communes = useMemo(
    () => communesDeVille(form.province, form.ville),
    [form.province, form.ville]
  );

  useEffect(() => {
    if (estConnecte) {
      navigate('/tableau-de-bord', { replace: true });
    }
  }, [estConnecte, navigate]);

  useEffect(() => {
    const onClick = (e) => {
      if (suggestRef.current && !suggestRef.current.contains(e.target)) {
        setListeOuverte(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const gerer = (e) => {
    const { name, value } = e.target;
    setForm((prev) => {
      const next = { ...prev, [name]: value };
      if (name === 'province') {
        const v = villesDeProvince(value)[0] || '';
        const c = communesDeVille(value, v)[0] || '';
        next.ville = v;
        next.commune = c;
      }
      if (name === 'ville') {
        next.commune = communesDeVille(prev.province, value)[0] || '';
      }
      return next;
    });
  };

  const gererNomEcole = (e) => {
    const value = e.target.value;
    setForm((prev) => ({ ...prev, nom: value }));
    const resultats = rechercherEcoles(value, 14);
    setSuggestions(resultats);
    setListeOuverte(resultats.length > 0);
  };

  const choisirEcole = (ecole) => {
    setForm((prev) => ({
      ...prev,
      nom: ecole.nom,
      sigle: ecole.sigle || prev.sigle,
      type: ecole.type || prev.type,
      statutLegal: ecole.statutLegal || prev.statutLegal,
      numeroMinistere: ecole.numeroMinistere || prev.numeroMinistere,
      province: ecole.province,
      ville: ecole.ville,
      commune: ecole.commune || '',
    }));
    setSuggestions([]);
    setListeOuverte(false);
    // Écoles déjà présentes dans la démo Eduram
    if (
      ['SE/KIN/GO/2018/0042', 'SE/KIN/LIN/2015/0118', 'SE/KIN/NGA/2012/0077'].includes(
        ecole.numeroMinistere
      )
    ) {
      setErreur(
        'Cette école est déjà inscrite sur Eduram (données démo). Connectez-vous avec prefet.boboto@eduram.cd / Demo123!, ou choisissez une autre école / un autre n° ministère.'
      );
    } else {
      setErreur('');
    }
  };

  const validerEtapePrefet = (e) => {
    e.preventDefault();
    setErreur('');
    if (!form.prefNom || !form.prefPrenom || !form.prefEmail || !form.prefTelephone) {
      setErreur('Complétez toutes les informations obligatoires du préfet.');
      return;
    }
    if (form.prefMotDePasse !== form.prefConfirmation) {
      setErreur('Les mots de passe ne correspondent pas.');
      return;
    }
    if (form.prefMotDePasse.length < 8) {
      setErreur('Le mot de passe doit contenir au moins 8 caractères.');
      return;
    }
    setEtape(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const gererEnvoi = async (e) => {
    e.preventDefault();
    setErreur('');

    if (!form.nom || !form.sigle || !form.numeroMinistere || !form.province || !form.ville) {
      setErreur('Complétez les informations obligatoires de l’établissement.');
      return;
    }

    setEnCours(true);
    try {
      const resultat = await eduramApi.inscrireEcole({
        etablissement: {
          nom: form.nom,
          sigle: form.sigle,
          type: form.type,
          statutLegal: form.statutLegal,
          numeroMinistere: form.numeroMinistere,
          province: form.province,
          ville: form.ville,
          commune: form.commune,
          adresse: form.adresse,
          telephone: form.telephone,
          email: form.emailEcole || form.prefEmail,
        },
        prefet: {
          nom: form.prefNom,
          postnom: form.prefPostnom,
          prenom: form.prefPrenom,
          email: form.prefEmail,
          telephone: form.prefTelephone,
          motDePasse: form.prefMotDePasse,
        },
      });
      etablirSession(resultat.token, resultat.utilisateur);
      navigate('/tableau-de-bord', { replace: true });
    } catch (err) {
      setErreur(err.message || 'Inscription impossible.');
    } finally {
      setEnCours(false);
    }
  };

  return (
    <div className="inscription-ecole app-page">
      <header className="app-page-header">
        <p className="app-page-eyebrow">Inscription d&apos;un établissement</p>
        <h1 className="app-page-title">Créer l&apos;espace de votre établissement</h1>
        <p className="app-page-subtitle">
          Deux étapes : le compte du préfet des études, qui administrera l&apos;espace, puis
          l&apos;identification de l&apos;établissement. L&apos;inscription est gratuite.
        </p>
      </header>

      <ol className="inscription-etapes" aria-label="Progression">
        <li className={etape === 1 ? 'inscription-etape-active' : 'inscription-etape-faite'}>
          <span>1</span> Compte du préfet
        </li>
        <li className={etape === 2 ? 'inscription-etape-active' : ''}>
          <span>2</span> Établissement
        </li>
      </ol>

      {etape === 1 && (
        <form className="inscription-ecole-form" onSubmit={validerEtapePrefet}>
          <section className="inscription-ecole-bloc">
            <h2 className="app-section-title">Compte du préfet de l&apos;établissement</h2>
            <p className="inscription-ecole-aide">
              Premier compte de l&apos;établissement, il permettra ensuite de créer les accès
              du personnel, des élèves et des familles.
            </p>
            <div className="inscription-ecole-grille">
              <label>
                Nom *
                <input name="prefNom" value={form.prefNom} onChange={gerer} required />
              </label>
              <label>
                Post-nom
                <input name="prefPostnom" value={form.prefPostnom} onChange={gerer} />
              </label>
              <label>
                Prénom *
                <input name="prefPrenom" value={form.prefPrenom} onChange={gerer} required />
              </label>
              <label>
                Téléphone *
                <input
                  name="prefTelephone"
                  value={form.prefTelephone}
                  onChange={gerer}
                  required
                  placeholder="+243 …"
                />
              </label>
              <label>
                E-mail de connexion *
                <input
                  name="prefEmail"
                  type="email"
                  value={form.prefEmail}
                  onChange={gerer}
                  required
                />
              </label>
              <label>
                Mot de passe * (8 caractères minimum)
                <input
                  name="prefMotDePasse"
                  type="password"
                  value={form.prefMotDePasse}
                  onChange={gerer}
                  required
                  minLength={8}
                />
              </label>
              <label>
                Confirmer le mot de passe *
                <input
                  name="prefConfirmation"
                  type="password"
                  value={form.prefConfirmation}
                  onChange={gerer}
                  required
                  minLength={8}
                />
              </label>
            </div>
          </section>

          {erreur && <Alert tone="danger">{erreur}</Alert>}

          <button type="submit" className="btn btn-primary">
            Continuer
          </button>

          <p className="inscription-ecole-footer">
            Déjà un compte ? <Link to="/connexion">Se connecter</Link>
          </p>
        </form>
      )}

      {etape === 2 && (
        <form className="inscription-ecole-form" onSubmit={gererEnvoi}>
          <section className="inscription-ecole-bloc">
            <div className="inscription-ecole-recap">
              <strong>Préfet :</strong>{' '}
              {[form.prefPrenom, form.prefPostnom, form.prefNom].filter(Boolean).join(' ')} ·{' '}
              {form.prefEmail}
              <button
                type="button"
                className="inscription-ecole-retour"
                onClick={() => {
                  setErreur('');
                  setEtape(1);
                }}
              >
                Modifier
              </button>
            </div>

            <h2 className="app-section-title">Informations de l&apos;établissement</h2>
            <p className="inscription-ecole-aide">
              Saisissez le nom pour proposer parmi {NB_ECOLES_CATALOGUE.toLocaleString('fr-FR')}{' '}
              établissements connus des ministères de l&apos;enseignement. Province, ville et
              commune sont listées pour toute la RDC.
            </p>

            <div className="inscription-ecole-grille">
              <label className="inscription-ecole-pleine" ref={suggestRef}>
                Nom de l&apos;école *
                <div className="inscription-autocomplete">
                  <input
                    name="nom"
                    value={form.nom}
                    onChange={gererNomEcole}
                    onFocus={() => {
                      if (form.nom.trim()) {
                        const r = rechercherEcoles(form.nom, 14);
                        setSuggestions(r);
                        setListeOuverte(r.length > 0);
                      }
                    }}
                    required
                    autoComplete="off"
                    placeholder="Commencez à taper le nom de l’école…"
                  />
                  {listeOuverte && suggestions.length > 0 && (
                    <ul className="inscription-suggestions" role="listbox">
                      {suggestions.map((ecole) => (
                        <li key={`${ecole.numeroMinistere}-${ecole.nom}`}>
                          <button type="button" onClick={() => choisirEcole(ecole)}>
                            <span className="inscription-suggest-nom">{ecole.nom}</span>
                            <span className="inscription-suggest-meta">
                              {ecole.commune}, {ecole.ville} · {ecole.province} ·{' '}
                              {ecole.numeroMinistere}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </label>

              <label>
                Sigle *
                <input name="sigle" value={form.sigle} onChange={gerer} required placeholder="ex. BOBOTO" />
              </label>
              <label>
                Type d&apos;établissement *
                <select name="type" value={form.type} onChange={gerer} required>
                  {TYPES_ETABLISSEMENT.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Statut légal *
                <select name="statutLegal" value={form.statutLegal} onChange={gerer} required>
                  {STATUTS_LEGAUX.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="inscription-ecole-pleine">
                N° établissement (ministère) *
                <input
                  name="numeroMinistere"
                  value={form.numeroMinistere}
                  onChange={gerer}
                  required
                  placeholder="ex. SE/KIN/GO/2018/0042"
                />
              </label>

              <label>
                Province *
                <select name="province" value={form.province} onChange={gerer} required>
                  {PROVINCES_RDC.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Ville *
                <select name="ville" value={form.ville} onChange={gerer} required>
                  {villes.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Commune *
                <select name="commune" value={form.commune} onChange={gerer} required>
                  {communes.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>

              <label className="inscription-ecole-pleine">
                Adresse complète
                <input name="adresse" value={form.adresse} onChange={gerer} />
              </label>
              <label>
                Téléphone de l&apos;école
                <input
                  name="telephone"
                  value={form.telephone}
                  onChange={gerer}
                  placeholder="+243 …"
                />
              </label>
              <label>
                E-mail de l&apos;école
                <input
                  name="emailEcole"
                  type="email"
                  value={form.emailEcole}
                  onChange={gerer}
                  placeholder="contact@ecole.cd"
                />
              </label>
            </div>
          </section>

          {erreur && <Alert tone="danger">{erreur}</Alert>}

          <div className="inscription-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setErreur('');
                setEtape(1);
              }}
            >
              ← Retour au préfet
            </button>
            <button type="submit" className="btn btn-primary" disabled={enCours}>
              {enCours ? 'Création de l’espace…' : 'Créer l’espace de l’établissement'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export default InscriptionEcole;
