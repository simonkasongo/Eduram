import { useEffect, useState } from 'react';
import { useAuth } from '../../../app/providers/AuthProvider';
import { useEnfant } from '../../../app/providers/EnfantProvider';
import {
  eduramApi,
  mapJustification,
  mapPresence,
} from '../../../shared/api/eduramApi';
import { PERMISSIONS, STATUTS_JUSTIFICATION } from '../../../shared/rbac';
import CarteJustification from '../components/CarteJustification';
import FormulaireJustification from '../components/FormulaireJustification';
import {
  Alert,
  Badge,
  Button,
  DataTable,
  LoadingState,
  useToast,
} from '../../../shared/components/ui';
import { formaterDate } from '../../../shared/utils/dates';
import './Absences.css';

const FILTRES_STATUT = [
  { valeur: STATUTS_JUSTIFICATION.EN_ATTENTE, libelle: 'En attente' },
  { valeur: STATUTS_JUSTIFICATION.ACCEPTEE, libelle: 'Acceptées' },
  { valeur: STATUTS_JUSTIFICATION.REFUSEE, libelle: 'Refusées' },
  { valeur: '', libelle: 'Toutes' },
];

const libelleStatutPresence = (statut) => (statut === 'retard' ? 'Retard' : 'Absence');

function Absences() {
  const { utilisateur } = useAuth();
  const permissions = utilisateur.permissions || [];
  const peutJustifier = permissions.includes(PERMISSIONS.ABSENCES_JUSTIFIER);
  const peutValider = permissions.includes(PERMISSIONS.ABSENCES_VALIDER);

  const [justifications, setJustifications] = useState([]);
  const [aJustifier, setAJustifier] = useState([]);
  const { enfant } = useEnfant();
  const [filtreStatut, setFiltreStatut] = useState(STATUTS_JUSTIFICATION.EN_ATTENTE);
  const [absenceSelectionnee, setAbsenceSelectionnee] = useState(null);
  const [formulaireOuvert, setFormulaireOuvert] = useState(false);
  const [erreur, setErreur] = useState('');
  const toast = useToast();
  const [chargement, setChargement] = useState(true);
  const [envoi, setEnvoi] = useState(false);

  const charger = async (statut = filtreStatut) => {
    setChargement(true);
    setErreur('');
    try {
      const [demandes, absences] = await Promise.all([
        eduramApi.absences.justifications(peutValider ? { statut } : {}),
        peutJustifier ? eduramApi.absences.aJustifier() : Promise.resolve([]),
      ]);
      const concerne = (ligne) => !enfant || ligne.eleveId === enfant.id;
      setJustifications(demandes.map(mapJustification).filter(concerne));
      setAJustifier(
        absences
          .map((row) => ({
            ...mapPresence(row),
            presenceId: row.PresenceId,
            classeNom: row.ClasseNom,
          }))
          .filter(concerne)
      );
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

  const ouvrirFormulaire = (absence = null) => {
    setErreur('');
    setAbsenceSelectionnee(absence);
    setFormulaireOuvert(true);
  };

  const fermerFormulaire = () => {
    setAbsenceSelectionnee(null);
    setFormulaireOuvert(false);
  };

  const envoyerDemande = async (payload) => {
    setEnvoi(true);
    setErreur('');
    try {
      await eduramApi.absences.demander(payload);
      fermerFormulaire();
      toast.success('Votre demande a été transmise à l’école.');
      await charger();
    } catch (err) {
      setErreur(err.message);
    } finally {
      setEnvoi(false);
    }
  };

  const ouvrirPiece = async ({ id }) => {
    setErreur('');
    // Ouvert avant l'attente, sinon le navigateur bloque la fenêtre.
    const fenetre = window.open('', '_blank');
    try {
      const adresse = URL.createObjectURL(await eduramApi.absences.piece(id));
      if (fenetre) fenetre.location = adresse;
      else setErreur('Autorisez les fenêtres surgissantes pour voir la pièce jointe.');
      window.setTimeout(() => URL.revokeObjectURL(adresse), 60_000);
    } catch (err) {
      fenetre?.close();
      setErreur(err.message);
    }
  };

  const traiterDemande = async (id, payload) => {
    setEnvoi(true);
    setErreur('');
    try {
      await eduramApi.absences.traiter(id, payload);
      toast.success(
        payload.statut === STATUTS_JUSTIFICATION.ACCEPTEE
          ? 'Justification acceptée, le tuteur est prévenu.'
          : 'Justification refusée, le tuteur est prévenu.'
      );
      await charger();
    } catch (err) {
      setErreur(err.message);
    } finally {
      setEnvoi(false);
    }
  };

  const changerFiltre = (valeur) => {
    setFiltreStatut(valeur);
    charger(valeur);
  };

  return (
    <div className="absences-page app-page">
      <header className="app-page-header">
        <p className="app-page-eyebrow">Vie scolaire</p>
        <h1 className="app-page-title">
          {peutValider ? 'Justificatifs d’absence' : 'Justifier une absence'}
        </h1>
        <p className="app-page-subtitle">
          {peutValider
            ? 'Motifs d’absence transmis par les familles, en attente de décision.'
            : 'Transmettez à l’école le motif d’une absence constatée ou prévue.'}
        </p>
      </header>

      {erreur && <Alert tone="danger">{erreur}</Alert>}

      {chargement ? (
        <LoadingState label="Chargement des absences…" variant="list" />
      ) : (
        <>
          {peutJustifier && (
            <>
              <section className="app-section absences-section-premiere">
                <h2 className="app-section-title">Absences à justifier</h2>
                {aJustifier.length === 0 ? (
                  <p className="app-empty">
                    Aucune absence en attente de justification sur les 60 derniers jours.
                  </p>
                ) : (
                  <DataTable
                    caption="Absences à justifier"
                    rowKey="presenceId"
                    rows={aJustifier}
                    columns={[
                      {
                        key: 'date',
                        header: 'Date',
                        primary: true,
                        nowrap: true,
                        render: (l) => formaterDate(l.datePresence),
                      },
                      { key: 'classe', header: 'Classe', render: (l) => l.classeNom || '-' },
                      {
                        key: 'statut',
                        header: 'Situation',
                        render: (l) => (
                          <Badge tone={l.statut === 'retard' ? 'warning' : 'danger'}>
                            {libelleStatutPresence(l.statut)}
                          </Badge>
                        ),
                      },
                      {
                        key: 'action',
                        header: <span className="ui-visuellement-cache">Action</span>,
                        align: 'right',
                        render: (l) => (
                          <Button variant="accent" size="sm" onClick={() => ouvrirFormulaire(l)}>
                            Justifier
                          </Button>
                        ),
                      },
                    ]}
                  />
                )}

                <div className="absences-annonce">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => ouvrirFormulaire(null)}
                  >
                    Annoncer une absence à venir
                  </button>
                </div>

                {formulaireOuvert && (
                  <FormulaireJustification
                    key={absenceSelectionnee?.presenceId || 'annonce'}
                    enfant={enfant}
                    absence={absenceSelectionnee}
                    onEnvoyer={envoyerDemande}
                    onAnnuler={fermerFormulaire}
                    enCours={envoi}
                  />
                )}
              </section>

              <section className="app-section">
                <h2 className="app-section-title">Mes demandes</h2>
                {justifications.length === 0 ? (
                  <p className="app-empty">Vous n’avez encore déposé aucune demande.</p>
                ) : (
                  <div className="absences-liste">
                    {justifications.map((justification) => (
                      <CarteJustification
                        key={justification.id}
                        justification={justification}
                        onOuvrirPiece={ouvrirPiece}
                      />
                    ))}
                  </div>
                )}
              </section>
            </>
          )}

          {peutValider && (
            <section className="app-section">
              <h2 className="app-section-title">File des demandes</h2>
              <div className="absences-filtres">
                {FILTRES_STATUT.map((filtre) => (
                  <button
                    key={filtre.valeur || 'toutes'}
                    type="button"
                    className={
                      filtre.valeur === filtreStatut
                        ? 'absences-filtre absences-filtre-actif'
                        : 'absences-filtre'
                    }
                    onClick={() => changerFiltre(filtre.valeur)}
                  >
                    {filtre.libelle}
                  </button>
                ))}
              </div>
              {justifications.length === 0 ? (
                <p className="app-empty">Aucune demande pour ce filtre.</p>
              ) : (
                <div className="absences-liste">
                  {justifications.map((justification) => (
                    <CarteJustification
                      key={justification.id}
                      justification={justification}
                      onTraiter={traiterDemande}
                      onOuvrirPiece={ouvrirPiece}
                      enCours={envoi}
                    />
                  ))}
                </div>
              )}
            </section>
          )}
        </>
      )}
    </div>
  );
}

export default Absences;
