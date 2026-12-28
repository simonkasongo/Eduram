import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useAuth } from '../../../app/providers/AuthProvider';
import { useEnfant } from '../../../app/providers/EnfantProvider';
import {
  eduramApi,
  mapCreneauAgenda,
  mapDevoir,
  mapEvaluation,
  mapEvenementAgenda,
} from '../../../shared/api/eduramApi';
import { PERMISSIONS, ROLES, roleAPermission } from '../../../shared/rbac';
import GrilleSemaine from '../components/GrilleSemaine';
import MatriceSemaine from '../components/MatriceSemaine';
import ResumeAssiduite from '../components/ResumeAssiduite';
import CalendrierSemaines, { lundiDe } from '../components/CalendrierSemaines';
import PanneauDatesImportantes from '../components/PanneauDatesImportantes';
import { ModaleDetailMarquage, ModaleFormulaireMarquage } from '../components/ModalesMarquage';
import { dateDuJourIso, formaterDate } from '../../../shared/utils/dates';
import { statutPourCreneau } from '../../../shared/utils/presences';
import { marquagesDuJour } from '../marquages';
import {
  Alert,
  Button,
  Field,
  FilterPanel,
  Input,
  LoadingState,
  Select,
  Tabs,
  tabPanelProps,
  useToast,
} from '../../../shared/components/ui';
import './Agenda.css';

const MS_PAR_JOUR = 86_400_000;
const aujourdhuiIso = () => dateDuJourIso();

function decaler(iso, nombreDeJours) {
  const base = Date.parse(`${iso}T00:00:00Z`);
  return new Date(base + nombreDeJours * MS_PAR_JOUR).toISOString().slice(0, 10);
}

const dateLongue = (iso) => formaterDate(iso, 'long', iso);
const nomPersonne = (l) => [l.Prenom, l.Postnom, l.Nom].filter(Boolean).join(' ');
const normaliser = (t) =>
  String(t || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** Cycle d'une classe, d'après son niveau (« 1ère maternelle », « 4ème Scientifique »…). */
function cycleDe(niveau) {
  const n = normaliser(niveau);
  if (n.includes('maternelle')) return 'maternelle';
  if (n.includes('primaire')) return 'primaire';
  return 'secondaire';
}

const CYCLES = { maternelle: 'Maternelle', primaire: 'Primaire', secondaire: 'Secondaire' };

const VUES = [
  { id: 'etablissement', label: 'Établissement' },
  { id: 'personnel', label: 'Personnel' },
  { id: 'classe', label: 'Classe' },
  { id: 'enseignant', label: 'Enseignant' },
  { id: 'eleve', label: 'Élève' },
];

const AFFICHAGE_INITIAL = { cours: true, devoirs: true, evaluations: true, dates: true };
const FILTRES_VIDES = { cycle: '', matiere: '', enseignant: '', recherche: '' };

/** Recherche d'un élève parmi tous ceux de l'établissement (nom, matricule, classe). */
function RechercheEleve({ eleves, eleveId, onChoisir }) {
  const [saisie, setSaisie] = useState('');
  const [ouvert, setOuvert] = useState(false);
  const racine = useRef(null);
  const choisi = eleves.find((e) => String(e.Id) === String(eleveId));

  const resultats = useMemo(() => {
    const q = normaliser(saisie).trim();
    if (!q) return [];
    return eleves
      .filter((e) =>
        normaliser(`${nomPersonne(e)} ${e.Matricule || ''} ${e.ClasseNom || ''}`).includes(q)
      )
      .slice(0, 8);
  }, [eleves, saisie]);

  useEffect(() => {
    const fermer = (e) => {
      if (racine.current && !racine.current.contains(e.target)) setOuvert(false);
    };
    document.addEventListener('mousedown', fermer);
    return () => document.removeEventListener('mousedown', fermer);
  }, []);

  return (
    <div className="agenda-recherche-eleve" ref={racine}>
      <Input
        type="search"
        value={saisie}
        onChange={(e) => {
          setSaisie(e.target.value);
          setOuvert(true);
        }}
        onFocus={() => setOuvert(true)}
        placeholder={choisi ? nomPersonne(choisi) : 'Nom, matricule ou classe…'}
        aria-label="Rechercher un élève"
        autoComplete="off"
      />
      {ouvert && saisie.trim() && (
        <ul className="agenda-recherche-resultats" role="listbox">
          {resultats.length === 0 && <li className="agenda-recherche-vide">Aucun élève trouvé.</li>}
          {resultats.map((e) => (
            <li key={e.Id}>
              <button
                type="button"
                onClick={() => {
                  onChoisir(String(e.Id));
                  setSaisie('');
                  setOuvert(false);
                }}
              >
                <span>{nomPersonne(e)}</span>
                <span className="agenda-recherche-detail">
                  {[e.ClasseNom, e.Matricule].filter(Boolean).join(' · ')}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

RechercheEleve.propTypes = {
  eleves: PropTypes.arrayOf(PropTypes.object).isRequired,
  eleveId: PropTypes.string,
  onChoisir: PropTypes.func.isRequired,
};

function Agenda() {
  const { utilisateur } = useAuth();
  const toast = useToast();
  const role = utilisateur.role;
  const personnel = role !== ROLES.ELEVE && role !== ROLES.PARENT;
  const peutMarquer = roleAPermission(role, PERMISSIONS.AGENDA_WRITE);

  const [dateReference, setDateReference] = useState(aujourdhuiIso);
  const [vue, setVue] = useState(role === ROLES.ENSEIGNANT ? 'enseignant' : 'etablissement');
  const [referentiel, setReferentiel] = useState({ classes: [], enseignants: [] });
  const [eleves, setEleves] = useState([]);
  const { enfant } = useEnfant();
  const [eleveId, setEleveId] = useState(enfant ? String(enfant.id) : '');
  const [classeId, setClasseId] = useState('');
  const [enseignantId, setEnseignantId] = useState(
    role === ROLES.ENSEIGNANT ? String(utilisateur.id) : ''
  );
  const [filtres, setFiltres] = useState(FILTRES_VIDES);
  const [affichage, setAffichage] = useState(AFFICHAGE_INITIAL);
  const [semaine, setSemaine] = useState(null);
  const [evenements, setEvenements] = useState([]);
  const [erreur, setErreur] = useState('');
  const [chargement, setChargement] = useState(true);
  const [marquageOuvert, setMarquageOuvert] = useState(null);
  const [formulaire, setFormulaire] = useState({ ouvert: false, evenement: null });

  const aujourdhui = aujourdhuiIso();

  /* Référentiels : élèves accessibles (tous, ses enfants ou soi-même) et,
     pour le personnel, classes et enseignants. */
  useEffect(() => {
    let annule = false;
    Promise.all([
      eduramApi.agenda.elevesAccessibles(),
      personnel ? eduramApi.agenda.referentiel() : Promise.resolve({ classes: [], enseignants: [] }),
    ])
      .then(([lignes, ref]) => {
        if (annule) return;
        setEleves(lignes);
        setReferentiel(ref);
        if (role === ROLES.ELEVE) setEleveId(String(utilisateur.id));
        if (ref.classes[0]) setClasseId((c) => c || String(ref.classes[0].Id));
        if (ref.enseignants[0]) setEnseignantId((e) => e || String(ref.enseignants[0].Id));
      })
      .catch((err) => !annule && setErreur(err.message));
    return () => {
      annule = true;
    };
  }, [personnel, role, utilisateur.id]);

  /* Paramètres de la semaine selon la vue ; `null` tant qu'un choix manque. */
  const parametres = useMemo(() => {
    if (!personnel) return eleveId ? { eleveId } : null;
    if (vue === 'etablissement' || vue === 'personnel') return { vue: 'etablissement' };
    if (vue === 'classe') return classeId ? { vue, classeId } : null;
    if (vue === 'enseignant') return enseignantId ? { vue, enseignantId } : null;
    return eleveId ? { vue: 'eleve', eleveId } : null;
  }, [personnel, vue, classeId, enseignantId, eleveId]);

  useEffect(() => {
    if (!parametres) {
      setSemaine(null);
      setChargement(false);
      return undefined;
    }
    let annule = false;
    setChargement(true);
    eduramApi.agenda
      .semaine({ date: dateReference, ...parametres })
      .then((donnees) => {
        if (annule) return;
        setSemaine(donnees);
        setErreur('');
      })
      .catch((err) => !annule && setErreur(err.message))
      .finally(() => !annule && setChargement(false));
    return () => {
      annule = true;
    };
  }, [dateReference, parametres]);

  /* Dates importantes autour de la semaine : de quoi remplir le panneau et
     colorer le petit calendrier sur plusieurs mois. */
  const lundi = lundiDe(dateReference);
  const chargerEvenements = useCallback(async () => {
    try {
      const lignes = await eduramApi.agenda.evenements(decaler(lundi, -42), decaler(lundi, 126));
      setEvenements(lignes.map(mapEvenementAgenda));
    } catch (err) {
      setErreur(err.message);
    }
  }, [lundi]);

  useEffect(() => {
    chargerEvenements();
  }, [chargerEvenements]);

  // Les dates propres à la classe d'un autre enfant du parent ne concernent pas celui-ci.
  const evenementsVisibles = useMemo(
    () =>
      enfant && semaine
        ? evenements.filter(
            (e) => e.publicCible !== 'classe' || Number(e.classeId) === Number(semaine.classeId)
          )
        : evenements,
    [evenements, enfant, semaine]
  );

  const presences = semaine?.presences;
  const presencePour = useCallback(
    (creneau, date) =>
      statutPourCreneau({
        creneau,
        date,
        presences,
        sansClasse: marquagesDuJour(evenementsVisibles, date).some((m) =>
          ['conge', 'ferie'].includes(m.categorie)
        ),
      }),
    [presences, evenementsVisibles]
  );

  const creneaux = useMemo(() => (semaine?.creneaux || []).map(mapCreneauAgenda), [semaine]);
  const devoirs = useMemo(
    () =>
      (semaine?.devoirs || []).map((l) => ({
        ...mapDevoir(l),
        classeId: l.ClasseId ?? null,
        enseignantId: l.EnseignantId ?? null,
        jour: l.JourSemaine,
      })),
    [semaine]
  );
  const evaluations = useMemo(
    () => (semaine?.evaluations || []).map((l) => ({ ...mapEvaluation(l), jour: l.JourSemaine })),
    [semaine]
  );

  const niveauParClasse = useMemo(
    () => new Map(referentiel.classes.map((c) => [Number(c.Id), c.Niveau])),
    [referentiel.classes]
  );

  const matieres = useMemo(
    () =>
      [...new Set(creneaux.map((c) => c.coursNom).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b, 'fr')
      ),
    [creneaux]
  );

  /* Filtres communs : cycle, matière et enseignant s'appliquent aux cours
     comme aux devoirs ; les cases « Afficher » masquent un type entier. */
  const garder = useCallback(
    (element) => {
      if (filtres.matiere && element.coursNom !== filtres.matiere) return false;
      if (filtres.enseignant && String(element.enseignantId) !== filtres.enseignant) return false;
      if (filtres.cycle) {
        const niveau = niveauParClasse.get(Number(element.classeId)) || element.classeNiveau;
        if (cycleDe(niveau) !== filtres.cycle) return false;
      }
      return true;
    },
    [filtres, niveauParClasse]
  );

  const creneauxFiltres = useMemo(
    () => (affichage.cours ? creneaux.filter(garder) : []),
    [affichage.cours, creneaux, garder]
  );
  const devoirsFiltres = useMemo(
    () => (affichage.devoirs ? devoirs.filter(garder) : []),
    [affichage.devoirs, devoirs, garder]
  );
  const evaluationsFiltrees = useMemo(
    () =>
      affichage.evaluations
        ? evaluations.filter((e) => !filtres.matiere || e.coursNom === filtres.matiere)
        : [],
    [affichage.evaluations, evaluations, filtres.matiere]
  );
  const marquages = useMemo(
    () => (affichage.dates ? evenementsVisibles : []),
    [affichage.dates, evenementsVisibles]
  );

  /* Lignes des vues d'ensemble. */
  const lignesClasses = useMemo(() => {
    const q = normaliser(filtres.recherche).trim();
    return referentiel.classes
      .filter((c) => !filtres.cycle || cycleDe(c.Niveau) === filtres.cycle)
      .filter((c) => !q || normaliser(c.Nom).includes(q))
      .filter(
        (c) =>
          !(filtres.matiere || filtres.enseignant) ||
          creneauxFiltres.some((cr) => cr.classeId === Number(c.Id))
      )
      .map((c) => ({
        id: Number(c.Id),
        nom: c.Nom,
        detail: c.Effectif ? `${c.Effectif} élèves` : null,
      }));
  }, [referentiel.classes, filtres, creneauxFiltres]);

  const lignesEnseignants = useMemo(() => {
    const q = normaliser(filtres.recherche).trim();
    return referentiel.enseignants
      .filter((e) => !q || normaliser(nomPersonne(e)).includes(q))
      .map((e) => {
        const cours = creneauxFiltres.filter((c) => c.enseignantId === Number(e.Id));
        const minutes = cours.reduce((total, c) => {
          const [hd, md] = c.heureDebut.split(':').map(Number);
          const [hf, mf] = c.heureFin.split(':').map(Number);
          return total + (hf * 60 + mf) - (hd * 60 + md);
        }, 0);
        return {
          id: Number(e.Id),
          nom: nomPersonne(e),
          detail: cours.length
            ? `${cours.length} cours · ${Math.round(minutes / 60)} h`
            : 'Aucun cours',
          actif: cours.length > 0,
        };
      })
      .filter((l) => l.actif || !(filtres.matiere || filtres.cycle));
  }, [referentiel.enseignants, filtres, creneauxFiltres]);

  /* Le dimanche n'est affiché que s'il porte quelque chose. */
  const joursAffiches = useMemo(() => {
    const jours = semaine?.jours || [];
    return jours.filter((entree, index) => {
      if (index < 6) return true;
      return (
        creneauxFiltres.some((c) => c.jour === entree.jour) ||
        devoirsFiltres.some((d) => d.jour === entree.jour) ||
        marquages.some((m) => m.dateDebut <= entree.date && m.dateFin >= entree.date)
      );
    });
  }, [semaine, creneauxFiltres, devoirsFiltres, marquages]);

  const nbFiltres =
    Object.values(filtres).filter(Boolean).length +
    Object.values(affichage).filter((v) => !v).length;
  const reinitialiser = () => {
    setFiltres(FILTRES_VIDES);
    setAffichage(AFFICHAGE_INITIAL);
  };
  const changerFiltre = (champ) => (e) => setFiltres((f) => ({ ...f, [champ]: e.target.value }));

  const ouvrirLigne = (id) => {
    if (vue === 'etablissement') {
      setClasseId(String(id));
      setVue('classe');
    } else {
      setEnseignantId(String(id));
      setVue('enseignant');
    }
    setFiltres((f) => ({ ...f, recherche: '' }));
  };

  const enregistrerMarquage = async (donnees) => {
    const { evenement } = formulaire;
    if (evenement) await eduramApi.agenda.modifierEvenement(evenement.id, donnees);
    else await eduramApi.agenda.creerEvenement(donnees);
    toast.success(evenement ? 'Date modifiée.' : 'Date ajoutée à l’agenda.');
    setFormulaire({ ouvert: false, evenement: null });
    setMarquageOuvert(null);
    await chargerEvenements();
  };

  const supprimerMarquage = async (evenement) => {
    try {
      await eduramApi.agenda.supprimerEvenement(evenement.id);
      toast.success('Date supprimée.');
      setMarquageOuvert(null);
      await chargerEvenements();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const classesPourFormulaire = referentiel.classes.map((c) => ({ id: Number(c.Id), nom: c.Nom }));
  const vueMatrice = personnel && (vue === 'etablissement' || vue === 'personnel');
  const grilleDisponible = semaine && (semaine.classeId || semaine.vue === 'enseignant');

  const sousTitre = (() => {
    if (!semaine) return null;
    const periode = `Semaine du ${dateLongue(semaine.debutSemaine)} au ${dateLongue(semaine.finSemaine)}`;
    if (vueMatrice) {
      const n = vue === 'etablissement' ? lignesClasses.length : lignesEnseignants.length;
      return `${periode} · ${n} ${vue === 'etablissement' ? 'classe(s)' : 'enseignant(s)'}`;
    }
    if (semaine.vue === 'enseignant') {
      const ens = referentiel.enseignants.find((e) => Number(e.Id) === Number(semaine.enseignantId));
      return `${periode}${ens ? ` · ${nomPersonne(ens)}` : ''}`;
    }
    const eleve = semaine.vue === 'eleve' && eleves.find((e) => Number(e.Id) === Number(semaine.eleveId));
    return [periode, eleve && personnel ? nomPersonne(eleve) : null, semaine.classeNom]
      .filter(Boolean)
      .join(' · ');
  })();

  const casesAffichage = [
    ['cours', 'Cours'],
    ['devoirs', 'Devoirs'],
    ...(!personnel || vue === 'eleve' ? [['evaluations', 'Évaluations']] : []),
    ['dates', 'Dates importantes'],
  ];

  return (
    <div className="app-page agenda">
      <header className="app-page-header agenda-entete">
        <div>
          <p className="app-page-eyebrow">Agenda</p>
          <h1 className="app-page-title">Emploi du temps</h1>
          <p className="app-page-subtitle">
            {personnel
              ? 'Horaires de l’établissement par classe, enseignant ou élève, et dates importantes.'
              : enfant
                ? 'Cours de la semaine avec la présence de votre enfant, devoirs et dates importantes.'
                : 'Cours de la semaine, échéances des devoirs et dates importantes.'}
          </p>
        </div>
        {peutMarquer && (
          <Button onClick={() => setFormulaire({ ouvert: true, evenement: null })}>
            Marquer une date
          </Button>
        )}
      </header>

      {personnel && (
        <Tabs idPrefix="agenda-vue" label="Vue de l’agenda" value={vue} onChange={setVue} tabs={VUES} />
      )}

      <div className="agenda-mise-en-page" {...(personnel ? tabPanelProps('agenda-vue', vue) : {})}>
        <div className="agenda-principal">
          <div className="agenda-barre">
            <div className="agenda-navigation">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setDateReference((iso) => decaler(iso, -7))}
              >
                ← <span className="agenda-nav-long">Semaine précédente</span>
                <span className="agenda-nav-court" aria-hidden="true">
                  Précédente
                </span>
              </button>
              <CalendrierSemaines
                dateReference={dateReference}
                aujourdhui={aujourdhui}
                onChoisir={setDateReference}
                marquages={evenementsVisibles}
              />
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setDateReference((iso) => decaler(iso, 7))}
              >
                <span className="agenda-nav-long">Semaine suivante</span>
                <span className="agenda-nav-court" aria-hidden="true">
                  Suivante
                </span>{' '}
                →
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setDateReference(aujourdhuiIso())}
                disabled={lundi === lundiDe(aujourdhui)}
              >
                Semaine en cours
              </button>
            </div>
          </div>

          <FilterPanel
            actifs={nbFiltres}
            onReset={reinitialiser}
            titre={personnel ? 'Sélection et filtres' : 'Filtres'}
          >
            {personnel && vue === 'classe' && (
              <Field label="Classe">
                <Select value={classeId} onChange={(e) => setClasseId(e.target.value)}>
                  {referentiel.classes.map((c) => (
                    <option key={c.Id} value={c.Id}>
                      {c.Nom}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            {personnel && vue === 'enseignant' && (
              <Field label="Enseignant">
                <Select value={enseignantId} onChange={(e) => setEnseignantId(e.target.value)}>
                  {referentiel.enseignants.map((e) => (
                    <option key={e.Id} value={e.Id}>
                      {nomPersonne(e)}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            {personnel && vue === 'eleve' && (
              <Field label="Élève">
                <RechercheEleve eleves={eleves} eleveId={eleveId} onChoisir={setEleveId} />
              </Field>
            )}
            {vueMatrice && (
              <Field
                label={vue === 'etablissement' ? 'Rechercher une classe' : 'Rechercher un enseignant'}
              >
                <Input
                  type="search"
                  value={filtres.recherche}
                  onChange={changerFiltre('recherche')}
                  placeholder={vue === 'etablissement' ? 'Ex. 6ème' : 'Nom…'}
                />
              </Field>
            )}
            {vueMatrice && (
              <Field label="Cycle">
                <Select value={filtres.cycle} onChange={changerFiltre('cycle')}>
                  <option value="">Tous</option>
                  {Object.entries(CYCLES).map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            <Field label="Matière">
              <Select value={filtres.matiere} onChange={changerFiltre('matiere')}>
                <option value="">Toutes</option>
                {matieres.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </Select>
            </Field>
            {personnel && (vue === 'etablissement' || vue === 'classe') && (
              <Field label="Enseignant">
                <Select value={filtres.enseignant} onChange={changerFiltre('enseignant')}>
                  <option value="">Tous</option>
                  {referentiel.enseignants.map((e) => (
                    <option key={e.Id} value={e.Id}>
                      {nomPersonne(e)}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            <fieldset className="agenda-afficher">
              <legend>Afficher</legend>
              {casesAffichage.map(([cle, libelle]) => (
                <label key={cle}>
                  <input
                    type="checkbox"
                    checked={affichage[cle]}
                    onChange={(e) => setAffichage((a) => ({ ...a, [cle]: e.target.checked }))}
                  />
                  {libelle}
                </label>
              ))}
            </fieldset>
          </FilterPanel>

          {sousTitre && <p className="agenda-periode">{sousTitre}</p>}

          {erreur && <Alert tone="danger">{erreur}</Alert>}

          {!parametres && personnel && vue === 'eleve' && (
            <p className="app-empty">Recherchez un élève par son nom, son matricule ou sa classe.</p>
          )}

          {chargement && (
            <LoadingState label="Chargement de l’agenda…" variant="table" rows={6} columns={5} />
          )}

          {!chargement && semaine && vueMatrice && (
            <MatriceSemaine
              axe={vue === 'etablissement' ? 'classe' : 'enseignant'}
              lignes={vue === 'etablissement' ? lignesClasses : lignesEnseignants}
              jours={joursAffiches}
              creneaux={creneauxFiltres}
              devoirs={devoirsFiltres}
              marquages={marquages}
              dateAujourdhui={aujourdhui}
              onChoisirLigne={ouvrirLigne}
              onOuvrirMarquage={setMarquageOuvert}
            />
          )}

          {!chargement && semaine && !vueMatrice && !grilleDisponible && (
            <p className="app-empty">Aucun horaire disponible : l’élève n’est rattaché à aucune classe.</p>
          )}

          {!chargement && !vueMatrice && grilleDisponible && (
            <GrilleSemaine
              jours={joursAffiches}
              creneaux={creneauxFiltres}
              devoirs={devoirsFiltres}
              evaluations={evaluationsFiltrees}
              marquages={marquages}
              detailCreneau={semaine.vue === 'enseignant' ? 'classe' : 'enseignant'}
              dateAujourdhui={aujourdhui}
              onOuvrirMarquage={setMarquageOuvert}
              presencePour={presences ? presencePour : undefined}
            />
          )}

          {enfant && presences && (
            <ResumeAssiduite eleveId={enfant.id} onOuvrirJour={setDateReference} />
          )}
        </div>

        <PanneauDatesImportantes
          evenements={evenementsVisibles}
          debutSemaine={lundi}
          finSemaine={decaler(lundi, 6)}
          selection={marquageOuvert?.id}
          peutAjouter={peutMarquer}
          onAjouter={() => setFormulaire({ ouvert: true, evenement: null })}
          onOuvrir={setMarquageOuvert}
        />
      </div>

      <ModaleDetailMarquage
        evenement={marquageOuvert}
        peutModifier={peutMarquer}
        onFermer={() => setMarquageOuvert(null)}
        onModifier={(e) => {
          setMarquageOuvert(null);
          setFormulaire({ ouvert: true, evenement: e });
        }}
        onSupprimer={supprimerMarquage}
      />

      <ModaleFormulaireMarquage
        ouvert={formulaire.ouvert}
        evenement={formulaire.evenement}
        dateParDefaut={lundi <= aujourdhui && decaler(lundi, 6) >= aujourdhui ? aujourdhui : lundi}
        classes={classesPourFormulaire}
        onFermer={() => setFormulaire({ ouvert: false, evenement: null })}
        onEnregistrer={enregistrerMarquage}
      />
    </div>
  );
}

export default Agenda;
