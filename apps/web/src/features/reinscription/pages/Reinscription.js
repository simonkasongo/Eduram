import { useEffect, useState } from 'react';
import { useAuth } from '../../../app/providers/AuthProvider';
import { useEnfant } from '../../../app/providers/EnfantProvider';
import { eduramApi, mapDemandeReinscription } from '../../../shared/api/eduramApi';
import { PERMISSIONS, STATUTS_REINSCRIPTION } from '../../../shared/rbac';
import CarteDemande from '../components/CarteDemande';
import FormulaireConfirmation from '../components/FormulaireConfirmation';
import GestionCampagnes from '../components/GestionCampagnes';
import { Alert, ConfirmDialog, PageSkeleton, useToast } from '../../../shared/components/ui';
import './Reinscription.css';

const FILTRES = [
  { valeur: '', libelle: 'Toutes' },
  { valeur: STATUTS_REINSCRIPTION.EN_ATTENTE, libelle: 'À confirmer' },
  { valeur: STATUTS_REINSCRIPTION.CONFIRMEE, libelle: 'Confirmées' },
  { valeur: STATUTS_REINSCRIPTION.VALIDEE, libelle: 'Validées' },
  { valeur: STATUTS_REINSCRIPTION.REFUSEE, libelle: 'Refusées' },
  { valeur: STATUTS_REINSCRIPTION.ABANDON, libelle: 'Départs' },
];

function Reinscription() {
  const { utilisateur } = useAuth();
  const peutGerer = (utilisateur.permissions || []).includes(PERMISSIONS.REINSCRIPTION_MANAGE);
  const { enfant } = useEnfant();
  const [demandes, setDemandes] = useState([]);
  const [classes, setClasses] = useState([]);
  const [campagnes, setCampagnes] = useState([]);
  const [annees, setAnnees] = useState([]);
  const [filtre, setFiltre] = useState(peutGerer ? STATUTS_REINSCRIPTION.CONFIRMEE : '');
  const [classesAffectation, setClassesAffectation] = useState({});
  const [commentaires, setCommentaires] = useState({});
  const [aRefuser, setARefuser] = useState(null);
  const [refusEnCours, setRefusEnCours] = useState(false);
  const [erreur, setErreur] = useState('');
  const toast = useToast();
  const [chargement, setChargement] = useState(true);

  const charger = async (statut = filtre) => {
    setChargement(true);
    setErreur('');
    try {
      const [reponseDemandes, reponseCampagnes] = await Promise.all([
        eduramApi.reinscription.demandes(statut ? { statut } : {}),
        peutGerer
          ? eduramApi.reinscription.campagnes()
          : Promise.resolve({ campagnes: [], annees: [] }),
      ]);
      const liste = Array.isArray(reponseDemandes)
        ? reponseDemandes
        : reponseDemandes?.demandes || [];
      setDemandes(
        liste.map(mapDemandeReinscription).filter((d) => !enfant || d.eleveId === enfant.id)
      );
      setClasses(reponseDemandes?.classes || []);
      setCampagnes(reponseCampagnes?.campagnes || []);
      setAnnees(reponseCampagnes?.annees || []);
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

  const changerFiltre = (valeur) => {
    setFiltre(valeur);
    charger(valeur);
  };

  const confirmer = async (id, payload) => {
    setErreur('');
    try {
      await eduramApi.reinscription.confirmer(id, payload);
      toast.success('Votre décision a été enregistrée.');
      charger();
    } catch (err) {
      setErreur(err.message);
    }
  };

  const traiter = async (id, statut) => {
    setErreur('');
    try {
      await eduramApi.reinscription.traiter(id, {
        statut,
        classeSouhaiteeId: classesAffectation[id]
          ? Number(classesAffectation[id])
          : undefined,
        commentaireEcole: commentaires[id] || undefined,
      });
      toast.success(statut === STATUTS_REINSCRIPTION.VALIDEE ? 'Inscription créée.' : 'Demande refusée.');
      charger();
    } catch (err) {
      setErreur(err.message);
    }
  };

  const creerCampagne = async (payload) => {
    setErreur('');
    try {
      const cree = await eduramApi.reinscription.creerCampagne(payload);
      setCampagnes((precedentes) => [cree, ...precedentes]);
      toast.success('Campagne créée. Lancez-la pour prévenir les tuteurs.');
      charger();
      return true;
    } catch (err) {
      setErreur(err.message);
      return false;
    }
  };

  const lancerCampagne = async (id) => {
    setErreur('');
    try {
      const resultat = await eduramApi.reinscription.lancerCampagne(id);
      toast.success(
        `${resultat.demandesCreees || 0} demande(s) créée(s), ${resultat.tuteursPrevenus || 0} tuteur(s) prévenu(s).`
      );
      charger();
    } catch (err) {
      setErreur(err.message);
    }
  };

  if (chargement) return <PageSkeleton label="Chargement de la réinscription…" variant="list" />;

  return (
    <div className="reinscription-page app-page">
      <header className="app-page-header">
        <p className="app-page-eyebrow">Familles et finances</p>
        <h1 className="app-page-title">
          {peutGerer ? 'Réinscriptions' : `Réinscription de ${enfant?.nom || 'mes enfants'}`}
        </h1>
        <p className="app-page-subtitle">
          {peutGerer
            ? 'Ouverture de la campagne et validation des confirmations des familles ; chaque validation crée l’inscription de l’année suivante.'
            : 'Confirmez la poursuite de la scolarité de votre enfant, ou signalez un départ, avant la date limite.'}
        </p>
      </header>

      {erreur && <Alert tone="danger">{erreur}</Alert>}

      {peutGerer && (
        <GestionCampagnes
          campagnes={campagnes}
          annees={annees}
          onCreer={creerCampagne}
          onLancer={lancerCampagne}
        />
      )}

      <section className={peutGerer ? 'app-section' : undefined}>
        {peutGerer && (
          <div className="reinscription-filtres">
            {FILTRES.map((item) => (
              <button
                key={item.valeur || 'toutes'}
                type="button"
                className={
                  filtre === item.valeur
                    ? 'reinscription-filtre reinscription-filtre-actif'
                    : 'reinscription-filtre'
                }
                onClick={() => changerFiltre(item.valeur)}
              >
                {item.libelle}
              </button>
            ))}
          </div>
        )}

        {demandes.length === 0 ? (
          <p className="app-empty">Aucune demande à afficher.</p>
        ) : (
          <div className="reinscription-liste">
            {demandes.map((demande) => (
              <CarteDemande
                key={demande.id}
                demande={demande}
                action={
                  !peutGerer && demande.statut === STATUTS_REINSCRIPTION.EN_ATTENTE ? (
                    <FormulaireConfirmation
                      demande={demande}
                      classes={classes}
                      onConfirmer={confirmer}
                    />
                  ) : peutGerer && demande.statut === STATUTS_REINSCRIPTION.CONFIRMEE ? (
                    <div className="reinscription-actions">
                      <label className="reinscription-champ">
                        Classe d’affectation
                        <select
                          value={
                            classesAffectation[demande.id] ||
                            demande.classeSouhaiteeId ||
                            ''
                          }
                          onChange={(e) =>
                            setClassesAffectation((precedents) => ({
                              ...precedents,
                              [demande.id]: e.target.value,
                            }))
                          }
                        >
                          <option value="">Choisir…</option>
                          {classes.map((classe) => (
                            <option key={classe.Id} value={classe.Id}>
                              {classe.Nom}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="reinscription-champ">
                        Commentaire interne
                        <input
                          value={commentaires[demande.id] || ''}
                          onChange={(e) =>
                            setCommentaires((precedents) => ({
                              ...precedents,
                              [demande.id]: e.target.value,
                            }))
                          }
                        />
                      </label>
                      <div className="reinscription-boutons">
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => traiter(demande.id, STATUTS_REINSCRIPTION.VALIDEE)}
                        >
                          Valider
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={() => setARefuser(demande)}
                        >
                          Refuser
                        </button>
                      </div>
                    </div>
                  ) : null
                }
              />
            ))}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(aRefuser)}
        tone="danger"
        title={aRefuser ? `Refuser la réinscription de ${aRefuser.eleveNom} ?` : ''}
        description="Le tuteur sera prévenu du refus. La demande ne pourra plus être validée ensuite."
        confirmLabel="Refuser la demande"
        loading={refusEnCours}
        onConfirm={async () => {
          setRefusEnCours(true);
          try {
            await traiter(aRefuser.id, STATUTS_REINSCRIPTION.REFUSEE);
          } finally {
            setRefusEnCours(false);
            setARefuser(null);
          }
        }}
        onCancel={() => setARefuser(null)}
      />
    </div>
  );
}

export default Reinscription;
