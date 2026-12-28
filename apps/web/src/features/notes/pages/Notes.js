import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../../app/providers/AuthProvider';
import { useEnfant } from '../../../app/providers/EnfantProvider';
import { eduramApi, mapEvaluation } from '../../../shared/api/eduramApi';
import {
  PERMISSIONS,
  ROLES,
  ROLES_SAISIE_NOTES,
  libelleTypeEvaluation,
  roleAPermission,
} from '../../../shared/rbac';
import {
  calculerTotaux,
  calculerPourcentage,
  FILTRES_RESULTAT,
  libellePeriode,
} from '../../../shared/utils/notes';
import TableauNotes from '../components/TableauNotes';
import CarteBulletin from '../components/CarteBulletin';
import SaisieNotes from '../components/SaisieNotes';
import {
  Alert,
  Button,
  Field,
  FilterPanel,
  Input,
  Modal,
  PageHeader,
  PageSkeleton,
  Select,
  useToast,
} from '../../../shared/components/ui';
import './Notes.css';

function nomComplet(e) {
  return [e.Prenom, e.Postnom, e.Nom].filter(Boolean).join(' ');
}

const FILTRES_VIDES = {
  annee: '',
  semestre: '',
  periode: '',
  classe: '',
  cours: '',
  type: '',
  resultat: '',
  recherche: '',
};

const TRIS = {
  date_desc: { libelle: 'Plus récentes d’abord', comparer: (a, b) => cle(b).localeCompare(cle(a)) },
  date_asc: { libelle: 'Plus anciennes d’abord', comparer: (a, b) => cle(a).localeCompare(cle(b)) },
  pct_desc: { libelle: 'Meilleurs résultats', comparer: (a, b) => pct(b) - pct(a) },
  pct_asc: { libelle: 'Résultats les plus faibles', comparer: (a, b) => pct(a) - pct(b) },
  cours: { libelle: 'Par matière', comparer: (a, b) => (a.coursNom || '').localeCompare(b.coursNom || '', 'fr') },
};

function cle(n) {
  return String(n.dateEvaluation || n.date || '');
}

function pct(n) {
  return n.pointsMax > 0 ? (n.pointsObtenus / n.pointsMax) * 100 : 0;
}

/** Valeurs distinctes non vides, triées, pour alimenter une liste de choix. */
function valeurs(lignes, lire, trier = (a, b) => String(a).localeCompare(String(b), 'fr')) {
  return [...new Set(lignes.map(lire).filter((v) => v !== null && v !== undefined && v !== ''))].sort(trier);
}

const clePeriode = (n) => (n.periodeType ? `${n.periodeType}:${n.periodeNumero}` : '');

function Notes() {
  const { utilisateur } = useAuth();
  const [evaluations, setEvaluations] = useState([]);
  const [eleves, setEleves] = useState([]);
  const { enfant } = useEnfant();
  const [eleveId, setEleveId] = useState(enfant ? String(enfant.id) : '');
  const [filtres, setFiltres] = useState(FILTRES_VIDES);
  const [tri, setTri] = useState('date_desc');
  const [erreur, setErreur] = useState('');
  const [chargement, setChargement] = useState(true);
  const [saisieOuverte, setSaisieOuverte] = useState(false);
  // Incrémenté après une saisie pour recharger les évaluations.
  const [version, setVersion] = useState(0);
  const toast = useToast();
  const peutSaisir =
    ROLES_SAISIE_NOTES.includes(utilisateur.role) &&
    roleAPermission(utilisateur.role, PERMISSIONS.NOTES_WRITE);

  useEffect(() => {
    let annule = false;
    Promise.all([eduramApi.notes.lister(), eduramApi.notes.eleves().catch(() => [])])
      .then(([rows, elevesRows]) => {
        if (annule) return;
        setEvaluations(rows.map(mapEvaluation));
        setEleves(elevesRows);
        if (utilisateur.role === ROLES.ELEVE) {
          setEleveId(String(utilisateur.id));
        } else if (elevesRows[0]) {
          // Après une saisie, on reste sur l'élève consulté.
          setEleveId((precedent) => precedent || String(elevesRows[0].Id));
        }
      })
      .catch((err) => {
        if (!annule) setErreur(err.message);
      })
      .finally(() => {
        if (!annule) setChargement(false);
      });
    return () => {
      annule = true;
    };
  }, [utilisateur.id, utilisateur.role, version]);

  // Évaluations de l'élève choisi (ou de tous), avant les autres filtres.
  const notesEleve = useMemo(() => {
    if (!eleveId) return evaluations;
    return evaluations.filter((n) => String(n.eleveId) === String(eleveId));
  }, [evaluations, eleveId]);

  const choix = useMemo(
    () => ({
      annees: valeurs(notesEleve, (n) => n.anneeLibelle, (a, b) => b.localeCompare(a)),
      semestres: valeurs(notesEleve, (n) => n.semestreLibelle),
      periodes: valeurs(notesEleve, clePeriode, (a, b) => {
        const [ta, na] = a.split(':');
        const [tb, nb] = b.split(':');
        return ta === tb ? Number(na) - Number(nb) : ta.localeCompare(tb);
      }),
      classes: valeurs(notesEleve, (n) => n.classeNom),
      cours: valeurs(notesEleve, (n) => n.coursNom),
      types: valeurs(notesEleve, (n) => n.type),
    }),
    [notesEleve]
  );

  const notesFiltrees = useMemo(() => {
    const recherche = filtres.recherche.trim().toLowerCase();
    const bande = FILTRES_RESULTAT.find((r) => r.cle === filtres.resultat);
    return notesEleve
      .filter((n) => !filtres.annee || n.anneeLibelle === filtres.annee)
      .filter((n) => !filtres.semestre || n.semestreLibelle === filtres.semestre)
      .filter((n) => !filtres.periode || clePeriode(n) === filtres.periode)
      .filter((n) => !filtres.classe || n.classeNom === filtres.classe)
      .filter((n) => !filtres.cours || n.coursNom === filtres.cours)
      .filter((n) => !filtres.type || n.type === filtres.type)
      .filter((n) => !bande || bande.teste(pct(n)))
      .filter(
        (n) =>
          !recherche ||
          [n.intitule, n.coursNom, n.eleveNom].some((v) => (v || '').toLowerCase().includes(recherche))
      )
      .sort(TRIS[tri].comparer);
  }, [notesEleve, filtres, tri]);

  const nbFiltresActifs = Object.values(filtres).filter(Boolean).length;

  // Ce que couvre le total affiché : les critères de temps et de matière choisis.
  const portee =
    [
      filtres.periode && libellePeriode(...filtres.periode.split(':')),
      !filtres.periode && filtres.semestre,
      filtres.cours,
      filtres.annee,
    ]
      .filter(Boolean)
      .join(' · ') || 'Toutes les évaluations';
  const modifierFiltre = (champ) => (e) => setFiltres((f) => ({ ...f, [champ]: e.target.value }));

  const eleveCourant = eleves.find((e) => String(e.Id) === String(eleveId));
  const { pointsObtenus, pointsMax } = useMemo(
    () => calculerTotaux(notesFiltrees),
    [notesFiltrees]
  );
  const pourcentage = useMemo(
    () => calculerPourcentage(notesFiltrees),
    [notesFiltrees]
  );

  const terminerSaisie = ({ creees, enAttente, intitule, cours, eleveIds }) => {
    setSaisieOuverte(false);
    // Afficher un élève qui vient d'être coté plutôt que l'élève consulté avant.
    if (eleveIds?.length) setEleveId(String(eleveIds[0]));
    if (enAttente > 0) {
      toast.info(
        `Hors ligne : ${enAttente} cote${enAttente > 1 ? 's' : ''} « ${intitule} » seront envoyées à la reconnexion.`
      );
      return;
    }
    toast.success(
      `${creees} cote${creees > 1 ? 's' : ''} enregistrée${creees > 1 ? 's' : ''} : « ${intitule} », ${cours}.`
    );
    setVersion((v) => v + 1);
  };

  if (chargement) return <PageSkeleton label="Chargement des notes…" variant="table" />;
  if (erreur) {
    return (
      <div className="app-page">
        <Alert tone="danger">{erreur}</Alert>
      </div>
    );
  }

  return (
    <div className="notes-page app-page">
      <PageHeader
        eyebrow="Pédagogie"
        title="Notes"
        subtitle={
          utilisateur.role === ROLES.ELEVE
            ? 'Vos évaluations et votre moyenne, par période, matière ou type d’évaluation.'
            : enfant
              ? `Évaluations et moyenne de ${enfant.nom}, par période, matière ou type d’évaluation.`
              : 'Évaluations et moyenne d’un élève ; affinez par année, période, matière ou résultat.'
        }
        actions={
          peutSaisir && <Button onClick={() => setSaisieOuverte(true)}>Saisir des notes</Button>
        }
      />

      {peutSaisir && (
        <Modal
          open={saisieOuverte}
          onClose={() => setSaisieOuverte(false)}
          title="Saisir des notes"
          description="Une évaluation pour toute la classe : chaque élève reçoit sa cote."
          size="lg"
        >
          <SaisieNotes onAnnuler={() => setSaisieOuverte(false)} onEnregistre={terminerSaisie} />
        </Modal>
      )}

      <FilterPanel
        actifs={nbFiltresActifs}
        resultats={notesFiltrees.length}
        total={notesEleve.length}
        onReset={() => setFiltres(FILTRES_VIDES)}
      >
      {utilisateur.role !== ROLES.ELEVE && !enfant && eleves.length > 0 && (
        <Field label="Élève" className="notes-filtre-eleve">
          <Select value={eleveId} onChange={(e) => setEleveId(e.target.value)}>
            {eleves.length > 1 && <option value="">Tous les élèves</option>}
            {eleves.map((e) => (
              <option key={e.Id} value={e.Id}>
                {nomComplet(e)}
                {e.ClasseNom ? ` - ${e.ClasseNom}` : ''}
                {e.OptionScolaire ? ` (${e.OptionScolaire})` : ''}
              </option>
            ))}
          </Select>
        </Field>
      )}
        <Field label="Année scolaire">
          <Select value={filtres.annee} onChange={modifierFiltre('annee')}>
            <option value="">Toutes</option>
            {choix.annees.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Semestre">
          <Select value={filtres.semestre} onChange={modifierFiltre('semestre')}>
            <option value="">Tous</option>
            {choix.semestres.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Période">
          <Select value={filtres.periode} onChange={modifierFiltre('periode')}>
            <option value="">Toutes</option>
            {choix.periodes.map((v) => {
              const [type, numero] = v.split(':');
              return (
                <option key={v} value={v}>
                  {libellePeriode(type, numero)}
                </option>
              );
            })}
          </Select>
        </Field>
        {choix.classes.length > 1 && (
          <Field label="Classe">
            <Select value={filtres.classe} onChange={modifierFiltre('classe')}>
              <option value="">Toutes</option>
              {choix.classes.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <Field label="Matière">
          <Select value={filtres.cours} onChange={modifierFiltre('cours')}>
            <option value="">Toutes</option>
            {choix.cours.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Type d’évaluation">
          <Select value={filtres.type} onChange={modifierFiltre('type')}>
            <option value="">Tous</option>
            {choix.types.map((v) => (
              <option key={v} value={v}>
                {libelleTypeEvaluation(v)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Résultat">
          <Select value={filtres.resultat} onChange={modifierFiltre('resultat')}>
            <option value="">Tous</option>
            {FILTRES_RESULTAT.map((r) => (
              <option key={r.cle} value={r.cle}>
                {r.libelle}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Rechercher">
          <Input
            type="search"
            value={filtres.recherche}
            onChange={modifierFiltre('recherche')}
            placeholder="Intitulé, matière…"
          />
        </Field>
        <Field label="Trier">
          <Select value={tri} onChange={(e) => setTri(e.target.value)}>
            {Object.entries(TRIS).map(([valeur, { libelle }]) => (
              <option key={valeur} value={valeur}>
                {libelle}
              </option>
            ))}
          </Select>
        </Field>
      </FilterPanel>

      {eleveCourant && (
        <CarteBulletin
          eleveNom={nomComplet(eleveCourant)}
          portee={portee}
          nombre={notesFiltrees.length}
          pointsObtenus={pointsObtenus}
          pointsMax={pointsMax}
          pourcentage={pourcentage}
          rang={null}
          effectif={null}
        />
      )}

      <TableauNotes
        lignes={notesFiltrees}
        colonneEleve={!eleveId && utilisateur.role !== ROLES.ELEVE}
        filtresActifs={nbFiltresActifs > 0}
      />
    </div>
  );
}

export default Notes;
