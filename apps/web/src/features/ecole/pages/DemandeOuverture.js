import { useEffect, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../app/providers/AuthProvider';
import { eduramApi } from '../../../shared/api/eduramApi';
import {
  FONCTIONS_RESPONSABLE,
  STATUTS_LEGAUX,
  TYPES_ETABLISSEMENT,
  libelleFonctionResponsable,
  libelleStatutLegal,
  libelleTypeEtablissement,
} from '../../../shared/rbac';
import { PROVINCES_RDC, villesDeProvince, communesDeVille } from '../../../shared/data/geographieRdc';
import { CarteRdc } from '../../../shared/components/icons/CarteRdc';
import '../../auth/pages/Login.css';
import './DemandeOuverture.css';

const ETAT_INITIAL = {
  nom: '',
  sigle: '',
  type: '',
  statutLegal: '',
  numeroMinistere: '',
  province: 'Kinshasa',
  ville: 'Kinshasa',
  commune: '',
  adresse: '',
  telephone: '',
  email: '',
  effectif: '',
  respNom: '',
  respPostnom: '',
  respPrenom: '',
  respFonction: '',
  respEmail: '',
  respTelephone: '',
  message: '',
  certification: false,
  siteWeb: '',
};

const ETAPES = [
  { numero: 1, titre: 'Établissement' },
  { numero: 2, titre: 'Responsable' },
  { numero: 3, titre: 'Vérification' },
];

const CHAMPS_ETAPE = {
  1: [
    ['nom', 'le nom de l’établissement'],
    ['sigle', 'le sigle'],
    ['type', 'le type d’établissement'],
    ['statutLegal', 'le statut légal'],
    ['numeroMinistere', 'le numéro d’agrément'],
    ['province', 'la province'],
    ['ville', 'la ville'],
    ['commune', 'la commune'],
    ['adresse', 'l’adresse'],
    ['telephone', 'le téléphone de l’établissement'],
    ['email', 'l’e-mail de l’établissement'],
  ],
  2: [
    ['respNom', 'le nom'],
    ['respPrenom', 'le prénom'],
    ['respFonction', 'la fonction'],
    ['respTelephone', 'le téléphone'],
    ['respEmail', 'l’adresse e-mail'],
  ],
};

const EMAIL_VALIDE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function Champ({ id, label, aide, optionnel, pleine, children }) {
  return (
    <div className={`ouverture-champ${pleine ? ' ouverture-champ-pleine' : ''}`}>
      <label className="login-label" htmlFor={id}>
        {label}
        {optionnel && <span className="ouverture-optionnel"> (facultatif)</span>}
      </label>
      {children}
      {aide && <p className="ouverture-aide">{aide}</p>}
    </div>
  );
}

Champ.propTypes = {
  id: PropTypes.string.isRequired,
  label: PropTypes.string.isRequired,
  aide: PropTypes.string,
  optionnel: PropTypes.bool,
  pleine: PropTypes.bool,
  children: PropTypes.node.isRequired,
};

function LigneRecap({ libelle, valeur }) {
  if (!valeur) return null;
  return (
    <div className="ouverture-recap-ligne">
      <dt>{libelle}</dt>
      <dd>{valeur}</dd>
    </div>
  );
}

LigneRecap.propTypes = {
  libelle: PropTypes.string.isRequired,
  valeur: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
};

/**
 * Demande d'ouverture d'un espace. Un établissement n'active pas son espace
 * lui-même : l'équipe Eduram vérifie l'agrément et l'identité du responsable,
 * puis lui remet ses identifiants. C'est ce qui garantit aux familles que
 * l'espace d'une école est bien tenu par cette école.
 */
function DemandeOuverture() {
  const [etape, setEtape] = useState(1);
  const [form, setForm] = useState(ETAT_INITIAL);
  const [erreur, setErreur] = useState('');
  const [enCours, setEnCours] = useState(false);
  const [recu, setRecu] = useState(null);
  const carteRef = useRef(null);
  const { estConnecte } = useAuth();
  const navigate = useNavigate();

  const villes = useMemo(() => villesDeProvince(form.province), [form.province]);
  const communes = useMemo(
    () => communesDeVille(form.province, form.ville),
    [form.province, form.ville]
  );

  useEffect(() => {
    if (estConnecte) navigate('/tableau-de-bord', { replace: true });
  }, [estConnecte, navigate]);

  const gerer = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => {
      const next = { ...prev, [name]: type === 'checkbox' ? checked : value };
      if (name === 'province') {
        next.ville = villesDeProvince(value)[0] || '';
        next.commune = '';
      }
      if (name === 'ville') next.commune = '';
      return next;
    });
  };

  const allerA = (numero) => {
    setErreur('');
    setEtape(numero);
    carteRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const verifierEtape = (numero) => {
    const manquants = (CHAMPS_ETAPE[numero] || []).filter(([cle]) => !String(form[cle]).trim());
    if (manquants.length) {
      return `Renseignez ${manquants.map(([, l]) => l).join(', ')}.`;
    }
    if (numero === 1 && !EMAIL_VALIDE.test(form.email.trim())) {
      return 'L’adresse e-mail de l’établissement n’est pas valide.';
    }
    if (numero === 2 && !EMAIL_VALIDE.test(form.respEmail.trim())) {
      return 'L’adresse e-mail du responsable n’est pas valide.';
    }
    return '';
  };

  const suivant = (e) => {
    e.preventDefault();
    const message = verifierEtape(etape);
    if (message) {
      setErreur(message);
      return;
    }
    allerA(etape + 1);
  };

  const envoyer = async (e) => {
    e.preventDefault();
    if (!form.certification) {
      setErreur('Cochez la déclaration pour envoyer la demande.');
      return;
    }
    setEnCours(true);
    setErreur('');
    try {
      const resultat = await eduramApi.ouverture.deposer({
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
          email: form.email,
          effectif: form.effectif,
        },
        responsable: {
          nom: form.respNom,
          postnom: form.respPostnom,
          prenom: form.respPrenom,
          fonction: form.respFonction,
          email: form.respEmail,
          telephone: form.respTelephone,
        },
        message: form.message,
        certification: form.certification,
        siteWeb: form.siteWeb,
      });
      setRecu(resultat);
      carteRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } catch (err) {
      setErreur(err.message || 'La demande n’a pas pu être envoyée. Réessayez.');
    } finally {
      setEnCours(false);
    }
  };

  const nomResponsable = [form.respPrenom, form.respPostnom, form.respNom].filter(Boolean).join(' ');

  return (
    <div className="login ouverture">
      <div className="login-panneau ouverture-panneau">
        <aside className="login-marque ouverture-marque">
          <CarteRdc className="login-marque-carte" />
          <div className="login-marque-texte">
            <p className="login-marque-titre">Ouvrir l’espace de votre établissement</p>
            <p className="ouverture-marque-intro">
              Chaque espace est activé après vérification par l’équipe Eduram : les familles ont
              ainsi la garantie que l’espace de l’école est tenu par l’école elle-même.
            </p>
            <ol className="ouverture-processus">
              <li>
                <strong>Votre demande</strong>
                <span>Identification de l’établissement et de son responsable.</span>
              </li>
              <li>
                <strong>Vérification</strong>
                <span>
                  Contrôle du numéro d’agrément et appel du responsable, en général sous deux
                  jours ouvrés.
                </span>
              </li>
              <li>
                <strong>Activation</strong>
                <span>
                  Le responsable reçoit ses identifiants par SMS et par e-mail, puis crée les
                  accès de son personnel.
                </span>
              </li>
            </ol>
          </div>
        </aside>

        <div className="login-card ouverture-carte" ref={carteRef}>
          {recu ? (
            <div className="ouverture-confirmation" role="status">
              <span className="ouverture-confirmation-icone" aria-hidden="true">
                ✓
              </span>
              <h1 className="login-title">Demande enregistrée</h1>
              <p className="login-subtitle">
                Merci. Votre demande d’ouverture pour <strong>{form.nom}</strong> a bien été
                transmise à l’équipe Eduram.
              </p>
              {recu.reference && (
                <div className="ouverture-reference">
                  <span>Référence de la demande</span>
                  <strong>{recu.reference}</strong>
                </div>
              )}
              <h2 className="ouverture-sous-titre">La suite</h2>
              <ol className="ouverture-suite">
                <li>
                  Nous vérifions le numéro d’agrément <strong>{form.numeroMinistere}</strong>.
                </li>
                <li>
                  Un conseiller appelle {nomResponsable} au <strong>{form.respTelephone}</strong>{' '}
                  pour confirmer la demande.
                </li>
                <li>
                  Une fois l’espace activé, les identifiants sont envoyés par SMS et à{' '}
                  <strong>{form.respEmail}</strong>.
                </li>
              </ol>
              <p className="login-footer-text">
                Conservez la référence : elle vous sera demandée pour tout échange sur cette
                demande.
              </p>
              <Link to="/" className="btn btn-secondary ouverture-retour-accueil">
                Retour à l’accueil
              </Link>
            </div>
          ) : (
            <>
              <h1 className="login-title">Demande d’ouverture</h1>
              <p className="login-subtitle">
                Environ 5 minutes. Les champs sans mention « facultatif » sont requis.
              </p>

              <ol className="ouverture-etapes" aria-label="Étapes de la demande">
                {ETAPES.map((e) => (
                  <li
                    key={e.numero}
                    className={
                      e.numero === etape
                        ? 'ouverture-etape-active'
                        : e.numero < etape
                          ? 'ouverture-etape-faite'
                          : ''
                    }
                    aria-current={e.numero === etape ? 'step' : undefined}
                  >
                    <span className="ouverture-etape-numero">{e.numero < etape ? '✓' : e.numero}</span>
                    <span className="ouverture-etape-titre">{e.titre}</span>
                  </li>
                ))}
              </ol>

              {erreur && (
                <p className="login-message login-message-erreur" role="alert">
                  {erreur}
                </p>
              )}

              {etape === 1 && (
                <form className="ouverture-form" onSubmit={suivant} noValidate>
                  <div className="ouverture-grille">
                    <Champ id="nom" label="Nom officiel de l’établissement" pleine>
                      <input id="nom" name="nom" className="login-input" value={form.nom} onChange={gerer}
                        placeholder="Tel qu’il figure sur l’arrêté d’agrément" autoComplete="organization" />
                    </Champ>
                    <Champ id="sigle" label="Sigle">
                      <input id="sigle" name="sigle" className="login-input" value={form.sigle} onChange={gerer}
                        placeholder="Ex. CSLC" maxLength={40} />
                    </Champ>
                    <Champ id="type" label="Type d’établissement">
                      <select id="type" name="type" className="login-input" value={form.type} onChange={gerer}>
                        <option value="">Choisir…</option>
                        {TYPES_ETABLISSEMENT.map((t) => (
                          <option key={t.value} value={t.value}>{t.label}</option>
                        ))}
                      </select>
                    </Champ>
                    <Champ id="statutLegal" label="Statut légal">
                      <select id="statutLegal" name="statutLegal" className="login-input" value={form.statutLegal} onChange={gerer}>
                        <option value="">Choisir…</option>
                        {STATUTS_LEGAUX.map((s) => (
                          <option key={s.value} value={s.value}>{s.label}</option>
                        ))}
                      </select>
                    </Champ>
                    <Champ id="numeroMinistere" label="Numéro d’agrément (EPST)"
                      aide="Il sert à vérifier l’établissement auprès du ministère.">
                      <input id="numeroMinistere" name="numeroMinistere" className="login-input"
                        value={form.numeroMinistere} onChange={gerer} placeholder="Ex. SE/KIN/LMB/2016/0231" />
                    </Champ>
                    <Champ id="province" label="Province">
                      <select id="province" name="province" className="login-input" value={form.province} onChange={gerer}>
                        {PROVINCES_RDC.map((p) => (
                          <option key={p} value={p}>{p}</option>
                        ))}
                      </select>
                    </Champ>
                    <Champ id="ville" label="Ville">
                      <select id="ville" name="ville" className="login-input" value={form.ville} onChange={gerer}>
                        {villes.map((v) => (
                          <option key={v} value={v}>{v}</option>
                        ))}
                      </select>
                    </Champ>
                    <Champ id="commune" label="Commune">
                      <select id="commune" name="commune" className="login-input" value={form.commune} onChange={gerer}>
                        <option value="">Choisir…</option>
                        {communes.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </Champ>
                    <Champ id="effectif" label="Nombre d’élèves" optionnel>
                      <input id="effectif" name="effectif" type="number" min="1" inputMode="numeric"
                        className="login-input" value={form.effectif} onChange={gerer} placeholder="Ex. 650" />
                    </Champ>
                    <Champ id="adresse" label="Adresse" pleine>
                      <input id="adresse" name="adresse" className="login-input" value={form.adresse} onChange={gerer}
                        placeholder="Avenue, numéro, quartier" autoComplete="street-address" />
                    </Champ>
                    <Champ id="telephone" label="Téléphone de l’établissement">
                      <input id="telephone" name="telephone" type="tel" className="login-input"
                        value={form.telephone} onChange={gerer} placeholder="+243 8x xxx xxxx" />
                    </Champ>
                    <Champ id="email" label="E-mail de l’établissement">
                      <input id="email" name="email" type="email" className="login-input"
                        value={form.email} onChange={gerer} placeholder="contact@ecole.cd" />
                    </Champ>
                  </div>
                  <div className="ouverture-actions">
                    <span />
                    <button type="submit" className="btn btn-primary">Continuer</button>
                  </div>
                </form>
              )}

              {etape === 2 && (
                <form className="ouverture-form" onSubmit={suivant} noValidate>
                  <p className="ouverture-intro-etape">
                    Personne qui administrera l’espace de l’établissement : chef d’établissement ou
                    personne mandatée par lui. Les identifiants lui seront remis personnellement.
                  </p>
                  <div className="ouverture-grille">
                    <Champ id="respNom" label="Nom">
                      <input id="respNom" name="respNom" className="login-input" value={form.respNom}
                        onChange={gerer} autoComplete="family-name" />
                    </Champ>
                    <Champ id="respPostnom" label="Post-nom" optionnel>
                      <input id="respPostnom" name="respPostnom" className="login-input"
                        value={form.respPostnom} onChange={gerer} />
                    </Champ>
                    <Champ id="respPrenom" label="Prénom">
                      <input id="respPrenom" name="respPrenom" className="login-input" value={form.respPrenom}
                        onChange={gerer} autoComplete="given-name" />
                    </Champ>
                    <Champ id="respFonction" label="Fonction">
                      <select id="respFonction" name="respFonction" className="login-input"
                        value={form.respFonction} onChange={gerer}>
                        <option value="">Choisir…</option>
                        {FONCTIONS_RESPONSABLE.map((f) => (
                          <option key={f.value} value={f.value}>{f.label}</option>
                        ))}
                      </select>
                    </Champ>
                    <Champ id="respTelephone" label="Téléphone mobile"
                      aide="Nous appelons ce numéro pour confirmer la demande.">
                      <input id="respTelephone" name="respTelephone" type="tel" className="login-input"
                        value={form.respTelephone} onChange={gerer} placeholder="+243 8x xxx xxxx" autoComplete="tel" />
                    </Champ>
                    <Champ id="respEmail" label="E-mail professionnel"
                      aide="Il deviendra l’identifiant de connexion.">
                      <input id="respEmail" name="respEmail" type="email" className="login-input"
                        value={form.respEmail} onChange={gerer} placeholder="nom@ecole.cd" autoComplete="email" />
                    </Champ>
                  </div>
                  <div className="ouverture-actions">
                    <button type="button" className="btn btn-secondary" onClick={() => allerA(1)}>
                      Retour
                    </button>
                    <button type="submit" className="btn btn-primary">Continuer</button>
                  </div>
                </form>
              )}

              {etape === 3 && (
                <form className="ouverture-form" onSubmit={envoyer} noValidate>
                  <section className="ouverture-recap">
                    <div className="ouverture-recap-entete">
                      <h2>Établissement</h2>
                      <button type="button" className="ouverture-modifier" onClick={() => allerA(1)}>
                        Modifier
                      </button>
                    </div>
                    <dl>
                      <LigneRecap libelle="Nom" valeur={`${form.nom} (${form.sigle.toUpperCase()})`} />
                      <LigneRecap
                        libelle="Type"
                        valeur={`${libelleTypeEtablissement(form.type)} · ${libelleStatutLegal(form.statutLegal)}`}
                      />
                      <LigneRecap libelle="Agrément" valeur={form.numeroMinistere} />
                      <LigneRecap
                        libelle="Localisation"
                        valeur={[form.adresse, form.commune, form.ville, form.province].filter(Boolean).join(', ')}
                      />
                      <LigneRecap libelle="Élèves" valeur={form.effectif} />
                      <LigneRecap
                        libelle="Contact"
                        valeur={[form.telephone, form.email].filter(Boolean).join(' · ')}
                      />
                    </dl>
                  </section>
                  <section className="ouverture-recap">
                    <div className="ouverture-recap-entete">
                      <h2>Responsable</h2>
                      <button type="button" className="ouverture-modifier" onClick={() => allerA(2)}>
                        Modifier
                      </button>
                    </div>
                    <dl>
                      <LigneRecap libelle="Nom" valeur={nomResponsable} />
                      <LigneRecap libelle="Fonction" valeur={libelleFonctionResponsable(form.respFonction)} />
                      <LigneRecap libelle="Téléphone" valeur={form.respTelephone} />
                      <LigneRecap libelle="E-mail" valeur={form.respEmail} />
                    </dl>
                  </section>

                  <Champ id="message" label="Précisions pour notre équipe" optionnel pleine>
                    <textarea id="message" name="message" rows={3} maxLength={1000}
                      className="login-input ouverture-textarea" value={form.message} onChange={gerer}
                      placeholder="Date de démarrage souhaitée, nombre de sites, besoins particuliers…" />
                  </Champ>

                  {/* Champ piège : invisible pour les personnes, rempli par les robots. */}
                  <input type="text" name="siteWeb" value={form.siteWeb} onChange={gerer}
                    className="ouverture-piege" tabIndex={-1} autoComplete="off" aria-hidden="true" />

                  <label className="ouverture-certification">
                    <input type="checkbox" name="certification" checked={form.certification} onChange={gerer} />
                    <span>
                      Je certifie être habilité à représenter cet établissement et que les
                      informations transmises sont exactes. Elles servent uniquement à
                      l’examen de la demande.
                    </span>
                  </label>

                  <div className="ouverture-actions">
                    <button type="button" className="btn btn-secondary" onClick={() => allerA(2)}>
                      Retour
                    </button>
                    <button type="submit" className="btn btn-primary" disabled={enCours}>
                      {enCours ? 'Envoi…' : 'Envoyer la demande'}
                    </button>
                  </div>
                </form>
              )}

              <div className="login-pied">
                <p className="login-footer-text">
                  Votre établissement utilise déjà Eduram ?{' '}
                  <Link to="/connexion">Se connecter</Link>
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default DemandeOuverture;
