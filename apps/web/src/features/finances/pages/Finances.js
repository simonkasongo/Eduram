import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../../app/providers/AuthProvider';
import { eduramApi } from '../../../shared/api/eduramApi';
import {
  PERMISSIONS,
  ROLES,
  ROLES_GESTION_FINANCES,
  formaterMontant,
  roleAPermission,
} from '../../../shared/rbac';
import {
  Alert,
  Badge,
  Button,
  DataTable,
  EmptyState,
  Field,
  Input,
  LoadingState,
  Modal,
  PageHeader,
  Select,
  useToast,
} from '../../../shared/components/ui';
import { IconPaiement } from '../../../shared/components/icons/Icons';
import DetailCompte from '../components/DetailCompte';
import TauxChange from '../components/TauxChange';
import { formaterDate } from '../../../shared/utils/dates';
import './Finances.css';

const STATUTS_COMPTE = {
  solde: { libelle: 'Soldé', ton: 'success' },
  partiel: { libelle: 'Partiel', ton: 'warning' },
  impaye: { libelle: 'Impayé', ton: 'danger' },
};

const FILTRES_VIDES = {
  nom: '',
  prenom: '',
  postnom: '',
  classeId: '',
  option: '',
  statut: '',
  matricule: '',
};

function nomEleve(e) {
  return [e.Prenom, e.Postnom, e.Nom].filter(Boolean).join(' ');
}

function Finances() {
  const { utilisateur } = useAuth();
  const [etats, setEtats] = useState([]);
  const [classes, setClasses] = useState([]);
  const [filtres, setFiltres] = useState(FILTRES_VIDES);
  const [erreur, setErreur] = useState('');
  const [chargement, setChargement] = useState(true);
  // Filtres dépliés sur grand écran, repliés sur téléphone pour montrer les résultats.
  const [filtresOuverts, setFiltresOuverts] = useState(
    () => typeof window.matchMedia !== 'function' || window.matchMedia('(min-width: 641px)').matches
  );
  const nombreFiltresActifs = Object.values(filtres).filter(Boolean).length;
  const [compteOuvert, setCompteOuvert] = useState(null);
  const [tauxOuvert, setTauxOuvert] = useState(false);
  const [taux, setTaux] = useState(null);
  const toast = useToast();
  // Encaissement au guichet : économat et direction.
  const peutEncaisser =
    ROLES_GESTION_FINANCES.includes(utilisateur.role) &&
    roleAPermission(utilisateur.role, PERMISSIONS.FINANCES_MANAGE);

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

  useEffect(() => {
    if (!peutEncaisser) return;
    eduramApi.finances
      .taux()
      .then(setTaux)
      .catch(() => setTaux(null));
  }, [peutEncaisser]);

  /** Après un encaissement : mise à jour des soldes sans squelette de chargement. */
  const rafraichir = () => {
    eduramApi.finances
      .etatComptes(filtres)
      .then(setEtats)
      .catch(() => {});
  };

  const enregistrerTaux = async (payload) => {
    const enregistre = await eduramApi.finances.definirTaux(payload);
    const nouveau = await eduramApi.finances.taux().catch(() => null);
    setTaux(nouveau);
    setTauxOuvert(false);
    const valeur = `1 USD = ${Number(enregistre.taux).toLocaleString('fr-FR')} FC`;
    toast.success(
      nouveau && nouveau.taux === enregistre.taux && !nouveau.valeurIndicative
        ? `Taux enregistré : ${valeur}.`
        : `Taux enregistré : ${valeur}, appliqué à partir du ${formaterDate(enregistre.dateEffet, 'long')}.`
    );
  };

  // Totaux par devise : additionner des USD et des CDF n'aurait pas de sens.
  const totaux = useMemo(() => {
    const parDevise = new Map();
    etats.forEach((e) => {
      const devise = e.Devise || 'USD';
      const acc = parDevise.get(devise) || { du: 0, paye: 0, solde: 0 };
      acc.du += Number(e.MontantDu || 0);
      acc.paye += Number(e.MontantPaye || 0);
      acc.solde += Number(e.Solde || 0);
      parDevise.set(devise, acc);
    });
    return [...parDevise.entries()];
  }, [etats]);

  // Un élève facturé dans deux devises occupe deux lignes.
  const nombreEleves = useMemo(() => new Set(etats.map((e) => e.EleveId)).size, [etats]);

  const resumeTotaux = totaux
    .map(
      ([devise, t]) =>
        `solde ${formaterMontant(t.solde, devise)} (payé ${formaterMontant(
          t.paye,
          devise
        )} sur ${formaterMontant(t.du, devise)})`
    )
    .join(' · ');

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
      <PageHeader
        eyebrow="Familles et finances"
        title="Frais scolaires"
        subtitle={
          chargement
            ? 'Situation des frais scolaires par élève.'
            : [`${nombreEleves} élève${nombreEleves > 1 ? 's' : ''}`, resumeTotaux]
                .filter(Boolean)
                .join(' · ')
        }
        actions={
          peutEncaisser && (
            <Button variant="secondary" onClick={() => setTauxOuvert(true)}>
              Taux de change
            </Button>
          )
        }
      />

      {peutEncaisser && taux?.valeurIndicative && (
        <Alert
          tone="warning"
          title="Aucun taux de change enregistré"
          action={
            <Button size="sm" variant="secondary" onClick={() => setTauxOuvert(true)}>
              Saisir le taux
            </Button>
          }
        >
          Les encaissements en francs congolais utilisent la valeur indicative de{' '}
          {Number(taux.taux).toLocaleString('fr-FR')} FC pour 1 USD.
        </Alert>
      )}

      {peutEncaisser && (
        <Modal
          open={tauxOuvert}
          onClose={() => setTauxOuvert(false)}
          title="Taux de change"
          description="Taux USD → CDF appliqué aux encaissements en francs congolais."
        >
          {taux ? (
            <TauxChange taux={taux} onEnregistrer={enregistrerTaux} />
          ) : (
            <LoadingState label="Chargement du taux…" />
          )}
        </Modal>
      )}

      <Modal
        open={Boolean(compteOuvert)}
        onClose={() => setCompteOuvert(null)}
        title={compteOuvert ? `Compte de ${nomEleve(compteOuvert)}` : 'Compte'}
        description={
          compteOuvert &&
          [compteOuvert.Matricule, compteOuvert.ClasseNom].filter(Boolean).join(' · ')
        }
        size="lg"
      >
        {compteOuvert && (
          <DetailCompte
            eleveId={compteOuvert.EleveId}
            peutEncaisser={peutEncaisser}
            taux={taux}
            onPaiement={rafraichir}
          />
        )}
      </Modal>

      {estAdmin && (
        <details
          className="etat-filtres-panneau"
          open={filtresOuverts}
          onToggle={(e) => setFiltresOuverts(e.currentTarget.open)}
        >
          <summary>
            Filtres
            {nombreFiltresActifs > 0 && (
              <span className="etat-filtres-compteur">{nombreFiltresActifs}</span>
            )}
          </summary>
          <form className="etat-filtres" onSubmit={appliquer} aria-label="Filtrer les états de compte">
            <Field label="Nom">
              <Input
                value={filtres.nom}
                onChange={(e) => setFiltres({ ...filtres, nom: e.target.value })}
              />
            </Field>
            <Field label="Post-nom">
              <Input
                value={filtres.postnom}
                onChange={(e) => setFiltres({ ...filtres, postnom: e.target.value })}
              />
            </Field>
            <Field label="Prénom">
              <Input
                value={filtres.prenom}
                onChange={(e) => setFiltres({ ...filtres, prenom: e.target.value })}
              />
            </Field>
            <Field label="Matricule">
              <Input
                value={filtres.matricule}
                onChange={(e) => setFiltres({ ...filtres, matricule: e.target.value })}
              />
            </Field>
            <Field label="Classe">
              <Select
                value={filtres.classeId}
                onChange={(e) => setFiltres({ ...filtres, classeId: e.target.value })}
              >
                <option value="">Toutes les classes</option>
                {classes.map((c) => (
                  <option key={c.Id} value={c.Id}>
                    {c.Nom}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Option">
              <Input
                value={filtres.option}
                onChange={(e) => setFiltres({ ...filtres, option: e.target.value })}
              />
            </Field>
            <Field label="Statut">
              <Select
                value={filtres.statut}
                onChange={(e) => setFiltres({ ...filtres, statut: e.target.value })}
              >
                <option value="">Tous les statuts</option>
                {Object.entries(STATUTS_COMPTE).map(([valeur, { libelle }]) => (
                  <option key={valeur} value={valeur}>
                    {libelle}
                  </option>
                ))}
              </Select>
            </Field>
            <div className="etat-filtres-actions">
              <Button type="submit">Filtrer</Button>
              <Button variant="secondary" onClick={reset}>
                Réinitialiser
              </Button>
            </div>
          </form>
        </details>
      )}

      {erreur && <Alert tone="danger">{erreur}</Alert>}
      {chargement ? (
        <LoadingState label="Chargement de l’état de compte…" variant="table" />
      ) : (
        <DataTable
          caption="Situation par élève"
          rowKey={(e) => `${e.EleveId}-${e.Devise}`}
          rows={etats}
          pageSize={25}
          columns={[
            {
              key: 'eleve',
              header: 'Élève',
              primary: true,
              render: nomEleve,
            },
            { key: 'Matricule', header: 'Matricule', nowrap: true },
            { key: 'classe', header: 'Classe', render: (e) => e.ClasseNom || '—' },
            { key: 'option', header: 'Option', render: (e) => e.OptionScolaire || '—' },
            {
              key: 'du',
              header: 'Dû',
              align: 'right',
              nowrap: true,
              render: (e) => formaterMontant(e.MontantDu, e.Devise),
            },
            {
              key: 'paye',
              header: 'Payé',
              align: 'right',
              nowrap: true,
              render: (e) => formaterMontant(e.MontantPaye, e.Devise),
            },
            {
              key: 'solde',
              header: 'Solde',
              align: 'right',
              nowrap: true,
              render: (e) => <strong>{formaterMontant(e.Solde, e.Devise)}</strong>,
            },
            {
              key: 'statut',
              header: 'Statut',
              render: (e) => {
                const statut = STATUTS_COMPTE[e.StatutCompte];
                return (
                  <Badge tone={statut?.ton || 'neutral'}>{statut?.libelle || e.StatutCompte}</Badge>
                );
              },
            },
            {
              key: 'actions',
              header: <span className="ui-visuellement-cache">Actions</span>,
              align: 'right',
              render: (e) =>
                peutEncaisser && Number(e.Solde) > 0 ? (
                  <Button size="sm" variant="secondary" onClick={() => setCompteOuvert(e)}>
                    Encaisser
                  </Button>
                ) : (
                  <Button size="sm" variant="ghost" onClick={() => setCompteOuvert(e)}>
                    Détail
                  </Button>
                ),
            },
          ]}
          empty={
            <EmptyState
              compact
              icon={<IconPaiement size={24} />}
              title="Aucun état de compte pour ces critères"
              description={estAdmin ? 'Modifiez ou réinitialisez les filtres.' : undefined}
              action={
                estAdmin && (
                  <Button variant="secondary" onClick={reset}>
                    Réinitialiser les filtres
                  </Button>
                )
              }
            />
          }
        />
      )}
    </div>
  );
}

export default Finances;
