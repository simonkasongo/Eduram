import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../../app/providers/AuthProvider';
import { eduramApi, mapDevoir } from '../../../shared/api/eduramApi';
import { PERMISSIONS, ROLES, libelleTypeDevoir, roleAPermission } from '../../../shared/rbac';
import DevoirCard from '../components/DevoirCard';
import FormulaireDevoir from '../components/FormulaireDevoir';
import {
  Alert,
  Button,
  EmptyState,
  Field,
  FilterPanel,
  Input,
  Modal,
  PageHeader,
  PageSkeleton,
  Select,
  useToast,
} from '../../../shared/components/ui';
import { IconCoursDevoirs } from '../../../shared/components/icons/Icons';
import { dateDuJourIso, formaterDate } from '../../../shared/utils/dates';
import { libellesStatutSoumission, statutRemise } from '../../../shared/utils/devoirs';
import { libellePeriode } from '../../../shared/utils/notes';
import './Devoirs.css';

const FILTRES_VIDES = {
  eleve: '',
  annee: '',
  semestre: '',
  periode: '',
  classe: '',
  cours: '',
  type: '',
  echeance: '',
  statut: '',
  recherche: '',
};

const ECHEANCES = {
  a_venir: 'À venir',
  semaine: 'Dans les 7 prochains jours',
  depassee: 'Échéance passée',
};

const TRIS = {
  echeance_asc: {
    libelle: 'Échéance croissante',
    comparer: (a, b) => jour(a.dateLimite).localeCompare(jour(b.dateLimite)),
  },
  echeance_desc: {
    libelle: 'Échéance décroissante',
    comparer: (a, b) => jour(b.dateLimite).localeCompare(jour(a.dateLimite)),
  },
  publication: {
    libelle: 'Publiés récemment',
    comparer: (a, b) => jour(b.datePublication).localeCompare(jour(a.datePublication)),
  },
  cours: {
    libelle: 'Par matière',
    comparer: (a, b) => (a.coursNom || '').localeCompare(b.coursNom || '', 'fr'),
  },
};

function jour(valeur) {
  return String(valeur || '').slice(0, 10);
}

function ajouterJours(iso, n) {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
}

function valeurs(lignes, lire, trier = (a, b) => String(a).localeCompare(String(b), 'fr')) {
  return [...new Set(lignes.map(lire).filter((v) => v !== null && v !== undefined && v !== ''))].sort(trier);
}

const clePeriode = (d) => (d.periodeType ? `${d.periodeType}:${d.periodeNumero}` : '');

function Devoirs() {
  const { utilisateur } = useAuth();
  const [devoirs, setDevoirs] = useState([]);
  const [erreur, setErreur] = useState('');
  const [chargement, setChargement] = useState(true);
  const [formulaireOuvert, setFormulaireOuvert] = useState(false);
  const [version, setVersion] = useState(0);
  const toast = useToast();
  const peutCreer = roleAPermission(utilisateur.role, PERMISSIONS.DEVOIRS_WRITE);
  const [filtres, setFiltres] = useState(FILTRES_VIDES);
  const [tri, setTri] = useState('echeance_desc');
  const vueFamille = [ROLES.ELEVE, ROLES.PARENT].includes(utilisateur.role);
  const aujourdhui = dateDuJourIso();

  useEffect(() => {
    let annule = false;
    eduramApi.devoirs
      .lister()
      .then((rows) => {
        if (!annule) setDevoirs(rows.map(mapDevoir));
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
  }, [version]);

  const terminerCreation = (devoir) => {
    setFormulaireOuvert(false);
    const { eleves = 0, parents = 0 } = devoir.Notifies || {};
    const prevenus =
      eleves + parents > 0
        ? ` ${eleves} élève${eleves > 1 ? 's' : ''} et ${parents} parent${parents > 1 ? 's' : ''} prévenu${eleves + parents > 1 ? 's' : ''}.`
        : '';
    toast.success(
      `Devoir « ${devoir.Titre} » publié pour ${devoir.ClasseNom || 'la classe'}, ` +
        `à rendre le ${formaterDate(devoir.DateLimite, 'long')}.${prevenus}`
    );
    setVersion((v) => v + 1);
  };

  // Statut de remise : seulement pour l'élève et ses parents.
  const lignes = useMemo(
    () => devoirs.map((d) => ({ ...d, statut: vueFamille ? statutRemise(d, aujourdhui) : null })),
    [devoirs, vueFamille, aujourdhui]
  );

  const choix = useMemo(
    () => ({
      eleves: valeurs(lignes, (d) => d.eleveNom),
      annees: valeurs(lignes, (d) => d.anneeLibelle, (a, b) => b.localeCompare(a)),
      semestres: valeurs(lignes, (d) => d.semestreLibelle),
      periodes: valeurs(lignes, clePeriode, (a, b) => {
        const [ta, na] = a.split(':');
        const [tb, nb] = b.split(':');
        return ta === tb ? Number(na) - Number(nb) : ta.localeCompare(tb);
      }),
      classes: valeurs(lignes, (d) => d.classeNom),
      cours: valeurs(lignes, (d) => d.coursNom),
      types: valeurs(lignes, (d) => d.type),
    }),
    [lignes]
  );

  const devoirsFiltres = useMemo(() => {
    const recherche = filtres.recherche.trim().toLowerCase();
    const dansSemaine = ajouterJours(aujourdhui, 7);
    return lignes
      .filter((d) => !filtres.eleve || d.eleveNom === filtres.eleve)
      .filter((d) => !filtres.annee || d.anneeLibelle === filtres.annee)
      .filter((d) => !filtres.semestre || d.semestreLibelle === filtres.semestre)
      .filter((d) => !filtres.periode || clePeriode(d) === filtres.periode)
      .filter((d) => !filtres.classe || d.classeNom === filtres.classe)
      .filter((d) => !filtres.cours || d.coursNom === filtres.cours)
      .filter((d) => !filtres.type || d.type === filtres.type)
      .filter((d) => {
        const echeance = jour(d.dateLimite);
        if (filtres.echeance === 'a_venir') return echeance >= aujourdhui;
        if (filtres.echeance === 'semaine') return echeance >= aujourdhui && echeance <= dansSemaine;
        if (filtres.echeance === 'depassee') return echeance < aujourdhui;
        return true;
      })
      .filter((d) => !filtres.statut || d.statut === filtres.statut)
      .filter(
        (d) =>
          !recherche ||
          [d.titre, d.description, d.coursNom].some((v) => (v || '').toLowerCase().includes(recherche))
      )
      .sort(TRIS[tri].comparer);
  }, [lignes, filtres, tri, aujourdhui]);

  const nbFiltresActifs = Object.values(filtres).filter(Boolean).length;
  const modifierFiltre = (champ) => (e) => setFiltres((f) => ({ ...f, [champ]: e.target.value }));

  const titre =
    utilisateur.role === ROLES.ENSEIGNANT
      ? 'Devoirs de mes classes'
      : utilisateur.role === ROLES.ELEVE
        ? 'Mes devoirs'
        : utilisateur.role === ROLES.PARENT
          ? 'Devoirs de mes enfants'
          : 'Devoirs de l’établissement';

  if (chargement) return <PageSkeleton label="Chargement des devoirs…" variant="list" />;
  if (erreur) {
    return (
      <div className="app-page">
        <Alert tone="danger">{erreur}</Alert>
      </div>
    );
  }

  return (
    <div className="devoirs-page app-page">
      <PageHeader
        eyebrow="Pédagogie"
        title={titre}
        subtitle={
          devoirs.length === 0
            ? 'Aucun devoir pour le moment.'
            : `${devoirs.length} devoir${devoirs.length > 1 ? 's' : ''}.`
        }
        actions={
          peutCreer && <Button onClick={() => setFormulaireOuvert(true)}>Nouveau devoir</Button>
        }
      />

      {peutCreer && (
        <Modal
          open={formulaireOuvert}
          onClose={() => setFormulaireOuvert(false)}
          title="Nouveau devoir"
          description="Les élèves de la classe et leurs parents sont prévenus dans l’application."
          size="lg"
        >
          <FormulaireDevoir onAnnuler={() => setFormulaireOuvert(false)} onCree={terminerCreation} />
        </Modal>
      )}

      {devoirs.length === 0 ? (
        <EmptyState
          icon={<IconCoursDevoirs size={24} />}
          title="Aucun devoir"
          description={
            peutCreer
              ? 'Publiez un premier devoir pour l’une de vos classes.'
              : 'Les devoirs donnés par les enseignants apparaîtront ici.'
          }
          action={
            peutCreer && (
              <Button variant="secondary" onClick={() => setFormulaireOuvert(true)}>
                Nouveau devoir
              </Button>
            )
          }
        />
      ) : (
        <>
          <FilterPanel
            actifs={nbFiltresActifs}
            resultats={devoirsFiltres.length}
            total={lignes.length}
            onReset={() => setFiltres(FILTRES_VIDES)}
          >
            {choix.eleves.length > 1 && (
              <Field label="Enfant">
                <Select value={filtres.eleve} onChange={modifierFiltre('eleve')}>
                  <option value="">Tous</option>
                  {choix.eleves.map((v) => (
                    <option key={v} value={v}>
                      {v}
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
            <Field label="Type">
              <Select value={filtres.type} onChange={modifierFiltre('type')}>
                <option value="">Tous</option>
                {choix.types.map((v) => (
                  <option key={v} value={v}>
                    {libelleTypeDevoir(v)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Échéance">
              <Select value={filtres.echeance} onChange={modifierFiltre('echeance')}>
                <option value="">Toutes</option>
                {Object.entries(ECHEANCES).map(([valeur, libelle]) => (
                  <option key={valeur} value={valeur}>
                    {libelle}
                  </option>
                ))}
              </Select>
            </Field>
            {vueFamille && (
              <Field label="Remise">
                <Select value={filtres.statut} onChange={modifierFiltre('statut')}>
                  <option value="">Toutes</option>
                  {Object.entries(libellesStatutSoumission).map(([valeur, libelle]) => (
                    <option key={valeur} value={valeur}>
                      {libelle}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            <Field label="Rechercher">
              <Input
                type="search"
                value={filtres.recherche}
                onChange={modifierFiltre('recherche')}
                placeholder="Titre, consigne…"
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

          {devoirsFiltres.length === 0 ? (
            <EmptyState
              compact
              icon={<IconCoursDevoirs size={24} />}
              title="Aucun devoir pour ces critères"
              description="Modifiez ou réinitialisez les filtres."
              action={
                <Button variant="secondary" onClick={() => setFiltres(FILTRES_VIDES)}>
                  Réinitialiser les filtres
                </Button>
              }
            />
          ) : (
            <div className="devoirs-liste">
              {devoirsFiltres.map((devoir) => (
                <DevoirCard
                  key={`${devoir.id}-${devoir.eleveId ?? ''}`}
                  devoir={devoir}
                  statut={devoir.statut || undefined}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default Devoirs;
