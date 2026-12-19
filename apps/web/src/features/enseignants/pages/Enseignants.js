import { useEffect, useState } from 'react';
import { useAuth } from '../../../app/providers/AuthProvider';
import { eduramApi } from '../../../shared/api/eduramApi';
import { roleAPermission, PERMISSIONS } from '../../../shared/rbac';
import './Enseignants.css';
import { Alert } from '../../../shared/components/ui';

function Enseignants() {
  const { utilisateur } = useAuth();
  const peutEcrire = roleAPermission(utilisateur.role, PERMISSIONS.ENSEIGNANTS_WRITE);
  const [liste, setListe] = useState([]);
  const [classes, setClasses] = useState([]);
  const [cours, setCours] = useState([]);
  const [selectionId, setSelectionId] = useState(null);
  const [erreur, setErreur] = useState('');
  const [message, setMessage] = useState('');
  const [formEdit, setFormEdit] = useState(null);
  const [attrib, setAttrib] = useState({ coursId: '', classeId: '', volumeHoraireHebdo: 4 });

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
        dateEmbauche: selection.DateEmbauche
          ? String(selection.DateEmbauche).slice(0, 10)
          : '',
        statutEmploi: selection.StatutEmploi || 'actif',
        statutCompte: selection.StatutCompte || 'actif',
      });
    }
  }, [selection]);

  const sauvegarder = async (e) => {
    e.preventDefault();
    setMessage('');
    try {
      await eduramApi.enseignants.mettreAJour(selectionId, formEdit);
      setMessage('Fiche enseignant mise à jour.');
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
      setMessage('Cours attribué.');
      await charger();
    } catch (err) {
      setErreur(err.message);
    }
  };

  const retirer = async (attributionId) => {
    try {
      await eduramApi.enseignants.retirerAttribution(attributionId);
      await charger();
    } catch (err) {
      setErreur(err.message);
    }
  };

  return (
    <div className="enseignants-page app-page">
      <header className="app-page-header">
        <p className="app-page-eyebrow">Personnel pédagogique</p>
        <h1 className="app-page-title">Gestion des enseignants</h1>
        <p className="app-page-subtitle">
          Fiches, statut d&apos;emploi, spécialités et affectations de cours / classes.
        </p>
      </header>

      {erreur && <Alert tone="danger">{erreur}</Alert>}
      {message && <p className="enseignants-ok">{message}</p>}

      <div className="enseignants-layout">
        <aside className="enseignants-liste">
          <h2 className="app-section-title">Corps enseignant ({liste.length})</h2>
          {liste.map((e) => (
            <button
              key={e.Id}
              type="button"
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
              <strong>
                {[e.Prenom, e.Postnom, e.Nom].filter(Boolean).join(' ')}
              </strong>
              <span>{e.Specialite || e.Matricule}</span>
              <span className="enseignants-cours-mini">
                {(e.coursEnseignes || []).slice(0, 3).join(' · ') || 'Aucun cours'}
              </span>
            </button>
          ))}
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

            <h3 className="app-section-title" style={{ marginTop: 32 }}>
              Affectations cours / classes
            </h3>
            <table className="tableau-notes">
              <thead>
                <tr>
                  <th>Cours</th>
                  <th>Classe</th>
                  <th>H/sem</th>
                  {peutEcrire && <th />}
                </tr>
              </thead>
              <tbody>
                {(selection.attributions || []).map((a) => (
                  <tr key={a.Id}>
                    <td>{a.CoursNom}</td>
                    <td>
                      {a.ClasseNom} ({a.Niveau})
                    </td>
                    <td>{a.VolumeHoraireHebdo}</td>
                    {peutEcrire && (
                      <td>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={() => retirer(a.Id)}
                        >
                          Retirer
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>

            {peutEcrire && (
              <form className="enseignants-attrib" onSubmit={ajouterAttribution}>
                <select
                  required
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
                  onChange={(e) =>
                    setAttrib({ ...attrib, volumeHoraireHebdo: e.target.value })
                  }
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
    </div>
  );
}

export default Enseignants;
