import { useEffect, useState } from 'react';
import { useAuth } from '../../../app/providers/AuthProvider';
import { eduramApi } from '../../../shared/api/eduramApi';
import { roleAPermission, PERMISSIONS } from '../../../shared/rbac';
import {
  Alert,
  Button,
  ConfirmDialog,
  DataTable,
  EmptyState,
  Input,
  useToast,
} from '../../../shared/components/ui';
import { correspond } from '../../../shared/utils/recherche';
import { versValeurChampDate } from '../../../shared/utils/dates';
import './Enseignants.css';

function Enseignants() {
  const { utilisateur } = useAuth();
  const peutEcrire = roleAPermission(utilisateur.role, PERMISSIONS.ENSEIGNANTS_WRITE);
  const [liste, setListe] = useState([]);
  const [classes, setClasses] = useState([]);
  const [cours, setCours] = useState([]);
  const [selectionId, setSelectionId] = useState(null);
  const [erreur, setErreur] = useState('');
  const [recherche, setRecherche] = useState('');
  const toast = useToast();
  const [formEdit, setFormEdit] = useState(null);
  const [attrib, setAttrib] = useState({ coursId: '', classeId: '', volumeHoraireHebdo: 4 });
  const [aRetirer, setARetirer] = useState(null);
  const [retraitEnCours, setRetraitEnCours] = useState(false);

  const charger = async () => {
    try {
      const [ens, cls, crs] = await Promise.all([
        eduramApi.enseignants.lister(),
        eduramApi.classes(),
        eduramApi.enseignants.cours(),
      ]);
      setListe(ens);
      setClasses(cls);
      setCours(crs);
      if (ens.length && !selectionId) setSelectionId(ens[0].Id);
    } catch (err) {
      setErreur(err.message);
    }
  };

  useEffect(() => {
    charger();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const visibles = liste.filter((e) =>
    correspond(recherche, [
      e.Prenom,
      e.Postnom,
      e.Nom,
      e.Matricule,
      e.Specialite,
      ...(e.coursEnseignes || []),
    ])
  );
  const selection = liste.find((e) => e.Id === selectionId) || null;

  useEffect(() => {
    if (selection) {
      setFormEdit({
        nom: selection.Nom || '',
        postnom: selection.Postnom || '',
        prenom: selection.Prenom || '',
        telephone: selection.Telephone || '',
        matricule: selection.Matricule || '',
        diplome: selection.Diplome || '',
        specialite: selection.Specialite || '',
        dateEmbauche: selection.DateEmbauche ? versValeurChampDate(selection.DateEmbauche) : '',
        statutEmploi: selection.StatutEmploi || 'actif',
        statutCompte: selection.StatutCompte || 'actif',
      });
    }
  }, [selection]);

  const sauvegarder = async (e) => {
    e.preventDefault();
    try {
      await eduramApi.enseignants.mettreAJour(selectionId, formEdit);
      toast.success('Fiche enseignant mise à jour.');
      await charger();
    } catch (err) {
      setErreur(err.message);
    }
  };

  const ajouterAttribution = async (e) => {
    e.preventDefault();
    try {
      await eduramApi.enseignants.attribuer(selectionId, {
        coursId: Number(attrib.coursId),
        classeId: Number(attrib.classeId),
        volumeHoraireHebdo: Number(attrib.volumeHoraireHebdo) || 4,
        coefficient: 1,
      });
      toast.success('Cours attribué.');
      await charger();
    } catch (err) {
      setErreur(err.message);
    }
  };

  const retirer = async () => {
    const attribution = aRetirer;
    setRetraitEnCours(true);
    try {
      await eduramApi.enseignants.retirerAttribution(attribution.Id);
      await charger();
      toast.success(`${attribution.CoursNom} retiré pour ${attribution.ClasseNom}.`);
    } catch (err) {
      toast.error(err.message, { title: 'Retrait impossible' });
    } finally {
      setRetraitEnCours(false);
      setARetirer(null);
    }
  };

  return (
    <div className="enseignants-page app-page">
      <header className="app-page-header">
        <p className="app-page-eyebrow">Administration</p>
        <h1 className="app-page-title">Enseignants</h1>
        <p className="app-page-subtitle">
          Dossiers du personnel enseignant, statut d&apos;emploi, spécialités et attributions de
          cours.
        </p>
      </header>

      {erreur && <Alert tone="danger">{erreur}</Alert>}

      <div className="enseignants-layout">
        <aside className="enseignants-liste">
          <h2 className="app-section-title">Corps enseignant ({liste.length})</h2>
          <Input
            type="search"
            aria-label="Rechercher un enseignant"
            placeholder="Nom, matricule, cours…"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
          />
          <div className="enseignants-defilement">
            {visibles.length === 0 && liste.length > 0 && (
              <p className="comptes-aide" role="status">
                Aucun enseignant ne correspond.
              </p>
            )}
            {visibles.map((e) => (
              <button
                key={e.Id}
                type="button"
                aria-pressed={e.Id === selectionId}
                className={
                  e.Id === selectionId
                    ? 'enseignants-item enseignants-item-actif'
                    : 'enseignants-item'
                }
                onClick={() => {
                  setErreur('');
                  setSelectionId(e.Id);
                }}
              >
                <strong>{[e.Prenom, e.Postnom, e.Nom].filter(Boolean).join(' ')}</strong>
                <span>{e.Specialite || e.Matricule}</span>
                {/* Un seul cours identique à la spécialité ne se répète pas */}
                {(e.coursEnseignes || []).join() !== e.Specialite && (
                  <span className="enseignants-cours-mini">
                    {(e.coursEnseignes || []).slice(0, 3).join(' · ') || 'Aucun cours'}
                  </span>
                )}
              </button>
            ))}
          </div>
        </aside>

        {selection && formEdit && (
          <section className="enseignants-detail">
            <h2 className="app-section-title">
              {[selection.Prenom, selection.Nom].filter(Boolean).join(' ')}
            </h2>
            <p className="comptes-aide">{selection.Email}</p>

            <form className="enseignants-form" onSubmit={sauvegarder}>
              <div className="comptes-grille">
                <label className="comptes-champ">
                  Matricule
                  <input
                    value={formEdit.matricule}
                    disabled={!peutEcrire}
                    onChange={(e) => setFormEdit({ ...formEdit, matricule: e.target.value })}
                  />
                </label>
                <label className="comptes-champ">
                  Nom
                  <input
                    value={formEdit.nom}
                    disabled={!peutEcrire}
                    onChange={(e) => setFormEdit({ ...formEdit, nom: e.target.value })}
                  />
                </label>
                <label className="comptes-champ">
                  Post-nom
                  <input
                    value={formEdit.postnom}
                    disabled={!peutEcrire}
                    onChange={(e) => setFormEdit({ ...formEdit, postnom: e.target.value })}
                  />
                </label>
                <label className="comptes-champ">
                  Prénom
                  <input
                    value={formEdit.prenom}
                    disabled={!peutEcrire}
                    onChange={(e) => setFormEdit({ ...formEdit, prenom: e.target.value })}
                  />
                </label>
                <label className="comptes-champ">
                  Téléphone
                  <input
                    value={formEdit.telephone}
                    disabled={!peutEcrire}
                    onChange={(e) => setFormEdit({ ...formEdit, telephone: e.target.value })}
                  />
                </label>
                <label className="comptes-champ">
                  Spécialité
                  <input
                    value={formEdit.specialite}
                    disabled={!peutEcrire}
                    onChange={(e) => setFormEdit({ ...formEdit, specialite: e.target.value })}
                  />
                </label>
                <label className="comptes-champ">
                  Diplôme
                  <input
                    value={formEdit.diplome}
                    disabled={!peutEcrire}
                    onChange={(e) => setFormEdit({ ...formEdit, diplome: e.target.value })}
                  />
                </label>
                <label className="comptes-champ">
                  Date d&apos;embauche
                  <input
                    type="date"
                    value={formEdit.dateEmbauche}
                    disabled={!peutEcrire}
                    onChange={(e) => setFormEdit({ ...formEdit, dateEmbauche: e.target.value })}
                  />
                </label>
                <label className="comptes-champ">
                  Statut emploi
                  <select
                    value={formEdit.statutEmploi}
                    disabled={!peutEcrire}
                    onChange={(e) => setFormEdit({ ...formEdit, statutEmploi: e.target.value })}
                  >
                    <option value="actif">Actif</option>
                    <option value="conge">En congé</option>
                    <option value="suspendu">Suspendu</option>
                    <option value="parti">Parti</option>
                  </select>
                </label>
                <label className="comptes-champ">
                  Compte
                  <select
                    value={formEdit.statutCompte}
                    disabled={!peutEcrire}
                    onChange={(e) => setFormEdit({ ...formEdit, statutCompte: e.target.value })}
                  >
                    <option value="actif">Actif</option>
                    <option value="inactif">Inactif</option>
                  </select>
                </label>
              </div>
              {peutEcrire && (
                <button type="submit" className="btn btn-primary">
                  Enregistrer la fiche
                </button>
              )}
            </form>

            <h3 className="app-section-title enseignants-titre-affectations">
              Affectations cours / classes
            </h3>
            <DataTable
              caption="Affectations"
              rowKey="Id"
              rows={selection.attributions || []}
              columns={[
                { key: 'CoursNom', header: 'Cours', primary: true },
                {
                  key: 'classe',
                  header: 'Classe',
                  render: (a) => `${a.ClasseNom}${a.Niveau ? ` (${a.Niveau})` : ''}`,
                },
                {
                  key: 'VolumeHoraireHebdo',
                  header: 'Heures / semaine',
                  align: 'right',
                  render: (a) => a.VolumeHoraireHebdo ?? '-',
                },
                peutEcrire && {
                  key: 'actions',
                  header: <span className="ui-visuellement-cache">Actions</span>,
                  align: 'right',
                  render: (a) => (
                    <Button variant="ghost" size="sm" onClick={() => setARetirer(a)}>
                      Retirer
                    </Button>
                  ),
                },
              ].filter(Boolean)}
              empty={
                <EmptyState
                  compact
                  title="Aucun cours attribué"
                  description={
                    peutEcrire
                      ? 'Attribuez un cours à cet enseignant avec le formulaire ci-dessous.'
                      : 'Cet enseignant n’a pas encore de cours attribué.'
                  }
                />
              }
            />

            {peutEcrire && (
              <form className="enseignants-attrib" onSubmit={ajouterAttribution}>
                <select
                  required
                  aria-label="Cours à attribuer"
                  value={attrib.coursId}
                  onChange={(e) => setAttrib({ ...attrib, coursId: e.target.value })}
                >
                  <option value="">Cours…</option>
                  {cours.map((c) => (
                    <option key={c.Id} value={c.Id}>
                      {c.Nom}
                    </option>
                  ))}
                </select>
                <select
                  required
                  aria-label="Classe"
                  value={attrib.classeId}
                  onChange={(e) => setAttrib({ ...attrib, classeId: e.target.value })}
                >
                  <option value="">Classe…</option>
                  {classes.map((c) => (
                    <option key={c.Id} value={c.Id}>
                      {c.Nom}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={attrib.volumeHoraireHebdo}
                  onChange={(e) => setAttrib({ ...attrib, volumeHoraireHebdo: e.target.value })}
                  aria-label="Heures par semaine"
                  title="Heures / semaine"
                />
                <button type="submit" className="btn btn-primary">
                  Affecter
                </button>
              </form>
            )}
          </section>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(aRetirer)}
        tone="danger"
        title={
          aRetirer
            ? `Retirer ${aRetirer.CoursNom} en ${aRetirer.ClasseNom} à ${[
                selection?.Prenom,
                selection?.Nom,
              ]
                .filter(Boolean)
                .join(' ')} ?`
            : ''
        }
        description="Un cours qui a déjà des cotes, des devoirs ou des présences ne peut pas être retiré : ces données font partie du dossier des élèves. Les créneaux d’emploi du temps de ce cours seront supprimés."
        confirmLabel="Retirer le cours"
        loading={retraitEnCours}
        onConfirm={retirer}
        onCancel={() => setARetirer(null)}
      />
    </div>
  );
}

export default Enseignants;
