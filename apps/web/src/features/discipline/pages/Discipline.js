import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../../app/providers/AuthProvider';
import { useEnfant } from '../../../app/providers/EnfantProvider';
import {
  eduramApi,
  mapDeclenchement,
  mapIntervention,
  mapObservation,
} from '../../../shared/api/eduramApi';
import {
  PERMISSIONS,
  RESULTATS_INTERVENTION,
  libelleTypeIntervention,
} from '../../../shared/rbac';
import CarteObservation from '../components/CarteObservation';
import FormulaireObservation from '../components/FormulaireObservation';
import FormulaireIntervention from '../components/FormulaireIntervention';
import GestionProtocoles from '../components/GestionProtocoles';
import ListeAlertes from '../components/ListeAlertes';
import PortraitDiscipline from '../components/PortraitDiscipline';
import { Alert, PageSkeleton, useToast } from '../../../shared/components/ui';
import { formaterDate } from '../../../shared/utils/dates';
import './Discipline.css';

const PORTRAIT_VIDE = {
  parCategorie: [],
  parClasse: [],
  elevesAsuivre: [],
  interventionsEnCours: 0,
  declenchementsNonTraites: 0,
};

const ONGLET_LECTURE = 'partage';

function Discipline() {
  const { utilisateur } = useAuth();
  const permissions = utilisateur.permissions || [];
  const peutEcrire = permissions.includes(PERMISSIONS.SOI_WRITE);
  const peutGerer = permissions.includes(PERMISSIONS.SOI_MANAGE);
  const lectureSeule = !peutEcrire && !peutGerer;

  const [onglet, setOnglet] = useState(lectureSeule ? ONGLET_LECTURE : 'portrait');
  const [descripteurs, setDescripteurs] = useState([]);
  const [observations, setObservations] = useState([]);
  const [interventions, setInterventions] = useState([]);
  const [declenchements, setDeclenchements] = useState([]);
  const [protocoles, setProtocoles] = useState([]);
  const [portrait, setPortrait] = useState(PORTRAIT_VIDE);
  const { enfant } = useEnfant();
  const [eleves, setEleves] = useState([]);
  const [classes, setClasses] = useState([]);
  const [filtreClasse, setFiltreClasse] = useState('');
  const [filtreDepuis, setFiltreDepuis] = useState('');
  const [alerteProtocoles, setAlerteProtocoles] = useState(null);
  const [erreur, setErreur] = useState('');
  const toast = useToast();
  const [chargement, setChargement] = useState(true);

  const onglets = useMemo(() => {
    if (lectureSeule) {
      return [{ id: ONGLET_LECTURE, libelle: 'Suivi partagé' }];
    }
    const liste = [
      { id: 'portrait', libelle: 'Portrait' },
      { id: 'observations', libelle: 'Observations' },
      { id: 'interventions', libelle: 'Interventions' },
      { id: 'alertes', libelle: 'Alertes' },
    ];
    if (peutGerer) liste.push({ id: 'protocoles', libelle: 'Protocoles' });
    return liste;
  }, [lectureSeule, peutGerer]);

  const charger = async (filtres = {}) => {
    const classeId = filtres.classeId !== undefined ? filtres.classeId : filtreClasse;
    const depuis = filtres.depuis !== undefined ? filtres.depuis : filtreDepuis;
    setChargement(true);
    setErreur('');
    try {
      const [obs, interv, desc, elevesRows] = await Promise.all([
        eduramApi.soi.observations({ classeId, depuis }),
        eduramApi.soi.interventions(),
        peutEcrire ? eduramApi.soi.descripteurs() : Promise.resolve([]),
        peutEcrire ? eduramApi.notes.eleves().catch(() => []) : Promise.resolve([]),
      ]);
      // Un parent ne voit que l'enfant qu'il consulte.
      const concerne = (ligne) => !enfant || ligne.eleveId === enfant.id;
      setObservations(obs.map(mapObservation).filter(concerne));
      setInterventions(interv.map(mapIntervention).filter(concerne));
      setDescripteurs(desc);
      setEleves(elevesRows);

      if (!lectureSeule) {
        const [tableau, alertes, classesRows, proto] = await Promise.all([
          eduramApi.soi.tableauDeBord({ classeId, depuis }),
          eduramApi.soi.declenchements(),
          eduramApi.classes().catch(() => []),
          peutGerer ? eduramApi.soi.protocoles() : Promise.resolve([]),
        ]);
        setPortrait(tableau || PORTRAIT_VIDE);
        setDeclenchements(alertes.map(mapDeclenchement));
        setClasses(classesRows);
        setProtocoles(proto);
      }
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

  const filtrerPortrait = (prochain) => {
    if (prochain.classeId !== undefined) setFiltreClasse(prochain.classeId);
    if (prochain.depuis !== undefined) setFiltreDepuis(prochain.depuis);
    charger(prochain);
  };

  const enregistrerObservation = async (payload) => {
    setErreur('');
    setAlerteProtocoles(null);
    try {
      const reponse = await eduramApi.soi.creerObservation(payload);
      const observation = mapObservation(reponse.observation || reponse);
      setObservations((precedentes) => [observation, ...precedentes]);
      const declenchementsCrees = reponse.declenchements || [];
      if (declenchementsCrees.length > 0) {
        setAlerteProtocoles(declenchementsCrees);
        toast.success(
          `Observation enregistrée. ${declenchementsCrees.length} protocole(s) se sont déclenchés.`
        );
      } else {
        toast.success('Observation enregistrée.');
      }
      charger();
      return true;
    } catch (err) {
      setErreur(err.message);
      return false;
    }
  };

  const enregistrerIntervention = async (payload) => {
    setErreur('');
    try {
      const reponse = await eduramApi.soi.creerIntervention(payload);
      setInterventions((precedentes) => [mapIntervention(reponse), ...precedentes]);
      toast.success('Intervention consignée.');
      return true;
    } catch (err) {
      setErreur(err.message);
      return false;
    }
  };

  const traiterAlerte = async (id, commentaire) => {
    setErreur('');
    try {
      await eduramApi.soi.traiterDeclenchement(id, { traite: true, commentaire });
      setDeclenchements((precedents) =>
        precedents.map((alerte) =>
          alerte.id === id
            ? { ...alerte, traite: true, commentaire, traiteParNom: utilisateur.nomComplet }
            : alerte
        )
      );
    } catch (err) {
      setErreur(err.message);
    }
  };

  const creerProtocole = async (payload) => {
    setErreur('');
    try {
      const cree = await eduramApi.soi.creerProtocole(payload);
      setProtocoles((precedents) => [cree, ...precedents]);
      toast.success('Protocole créé.');
      return true;
    } catch (err) {
      setErreur(err.message);
      return false;
    }
  };

  const basculerProtocole = async (id, actif) => {
    setErreur('');
    try {
      await eduramApi.soi.basculerProtocole(id, actif);
      setProtocoles((precedents) =>
        precedents.map((protocole) =>
          protocole.Id === id ? { ...protocole, Actif: actif } : protocole
        )
      );
    } catch (err) {
      setErreur(err.message);
    }
  };

  const alertesOuvertes = declenchements.filter((alerte) => !alerte.traite);

  if (chargement) return <PageSkeleton label="Chargement du suivi disciplinaire…" variant="list" />;

  return (
    <div className="discipline-page app-page">
      <header className="app-page-header">
        <p className="app-page-eyebrow">Vie scolaire</p>
        <h1 className="app-page-title">
          {lectureSeule ? 'Suivi éducatif' : 'Discipline et suivi éducatif'}
        </h1>
        <p className="app-page-subtitle">
          {lectureSeule
            ? 'Observations que l’établissement a choisi de partager avec vous.'
            : 'Observations consignées selon une grille commune, mesures éducatives et protocoles d’alerte.'}
        </p>
      </header>

      {erreur && <Alert tone="danger">{erreur}</Alert>}

      {alerteProtocoles?.length > 0 && (
        <div className="discipline-alerte-protocole">
          <strong>Protocoles déclenchés</strong>
          <ul>
            {alerteProtocoles.map((declenchement) => (
              <li key={declenchement.id || declenchement.protocoleNom}>
                {declenchement.protocoleNom || 'Protocole'} - {declenchement.occurrences || ''}{' '}
                occurrence(s)
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="discipline-onglets">
        {onglets.map((item) => (
          <button
            key={item.id}
            type="button"
            className={
              onglet === item.id
                ? 'discipline-onglet discipline-onglet-actif'
                : 'discipline-onglet'
            }
            onClick={() => setOnglet(item.id)}
          >
            {item.libelle}
            {item.id === 'alertes' && alertesOuvertes.length > 0
              ? ` (${alertesOuvertes.length})`
              : ''}
          </button>
        ))}
      </div>

      {onglet === 'portrait' && (
        <PortraitDiscipline
          portrait={portrait}
          classes={classes}
          classeId={filtreClasse}
          depuis={filtreDepuis}
          onFiltrer={filtrerPortrait}
          onVoirAlertes={() => setOnglet('alertes')}
        />
      )}

      {onglet === 'observations' && (
        <section>
          {peutEcrire && (
            <FormulaireObservation
              descripteurs={descripteurs}
              eleves={eleves}
              onEnregistrer={enregistrerObservation}
            />
          )}
          <div className="app-section">
            <h2 className="app-section-title">Dernières observations</h2>
            {observations.length === 0 ? (
              <p className="app-empty">Aucune observation pour le moment.</p>
            ) : (
              <div className="discipline-liste">
                {observations.map((observation) => (
                  <CarteObservation key={observation.id} observation={observation} />
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {onglet === 'interventions' && (
        <section>
          {peutEcrire && (
            <FormulaireIntervention
              eleves={eleves}
              observations={observations}
              onEnregistrer={enregistrerIntervention}
            />
          )}
          <div className="app-section">
            <h2 className="app-section-title">Interventions consignées</h2>
            {interventions.length === 0 ? (
              <p className="app-empty">Aucune intervention pour le moment.</p>
            ) : (
              <div className="discipline-liste">
                {interventions.map((intervention) => (
                  <article key={intervention.id} className="soi-carte">
                    <div className="soi-carte-entete">
                      <div>
                        <span className="soi-badge soi-badge-a_surveiller">
                          {libelleTypeIntervention(intervention.type)}
                        </span>
                        <h3 className="soi-carte-titre">{intervention.libelle}</h3>
                      </div>
                      <span className="soi-carte-date">
                        {formaterDate(intervention.dateIntervention)}
                      </span>
                    </div>
                    <p className="soi-carte-meta">
                      {intervention.eleveNom}
                      {intervention.observationLibelle
                        ? ` · Suite à : ${intervention.observationLibelle}`
                        : ''}
                      {intervention.auteurNom ? ` · ${intervention.auteurNom}` : ''}
                    </p>
                    {intervention.description && (
                      <p className="soi-carte-commentaire">{intervention.description}</p>
                    )}
                    <p className="soi-carte-partage">
                      Résultat :{' '}
                      {RESULTATS_INTERVENTION.find((r) => r.cle === intervention.resultat)
                        ?.libelle || intervention.resultat}
                      {intervention.partageParent ? ' · Tuteur informé' : ''}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {onglet === 'alertes' && (
        <ListeAlertes
          declenchements={declenchements}
          peutTraiter={peutEcrire}
          onTraiter={traiterAlerte}
        />
      )}

      {onglet === 'protocoles' && peutGerer && (
        <GestionProtocoles
          protocoles={protocoles}
          onBasculer={basculerProtocole}
          onCreer={creerProtocole}
        />
      )}

      {onglet === ONGLET_LECTURE && (
        <section>
          {observations.length === 0 ? (
            <p className="app-empty">Aucune observation ne vous a été partagée.</p>
          ) : (
            <div className="discipline-liste">
              {observations.map((observation) => (
                <CarteObservation key={observation.id} observation={observation} />
              ))}
            </div>
          )}
          {interventions.length > 0 && (
            <div className="app-section">
              <h2 className="app-section-title">Interventions</h2>
              <div className="discipline-liste">
                {interventions.map((intervention) => (
                  <article key={intervention.id} className="soi-carte">
                    <h3 className="soi-carte-titre">{intervention.libelle}</h3>
                    <p className="soi-carte-meta">
                      {intervention.eleveNom} · {formaterDate(intervention.dateIntervention)}
                    </p>
                    {intervention.description && (
                      <p className="soi-carte-commentaire">{intervention.description}</p>
                    )}
                  </article>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export default Discipline;
