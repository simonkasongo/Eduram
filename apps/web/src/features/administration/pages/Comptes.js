import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../../app/providers/AuthProvider';
import { eduramApi, mapRetrait } from '../../../shared/api/eduramApi';
import {
  LIBELLES_ROLES,
  ROLES,
  ROLES_ADMIN_ECOLE,
  roleAPermission,
  PERMISSIONS,
} from '../../../shared/rbac';
import {
  Alert,
  Button,
  DataTable,
  EmptyState,
  Field,
  Input,
  LoadingState,
  PageHeader,
  Tabs,
  tabPanelProps,
  useToast,
} from '../../../shared/components/ui';
import { IconEleves } from '../../../shared/components/icons/Icons';
import DemandesRetrait from '../components/DemandesRetrait';
import FicheCompte from '../components/FicheCompte';
import './Comptes.css';

const sansAccents = (texte) =>
  String(texte || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

const ONGLETS = [
  { id: 'liste', label: 'Comptes' },
  { id: 'eleve', label: 'Nouvel élève' },
  { id: 'enseignant', label: 'Nouvel enseignant' },
  { id: 'parent', label: 'Compte parent' },
  { id: 'staff', label: 'Personnel admin.' },
  { id: 'retraits', label: 'Demandes de retrait' },
];

function Comptes() {
  const { utilisateur } = useAuth();
  const [recherchePage] = useSearchParams();
  const [ongletChoisi, setOnglet] = useState(recherchePage.get('onglet') || 'liste');
  const [retraits, setRetraits] = useState([]);
  const [comptes, setComptes] = useState([]);
  const [classes, setClasses] = useState([]);
  const [cours, setCours] = useState([]);
  const [elevesSansParent, setElevesSansParent] = useState([]);
  const [erreur, setErreur] = useState('');
  const [succes, setSucces] = useState(null);
  const [chargement, setChargement] = useState(true);
  const [recherche, setRecherche] = useState('');
  const [ficheOuverte, setFicheOuverte] = useState(null);
  const toast = useToast();

  const peutStaff = roleAPermission(utilisateur.role, PERMISSIONS.USERS_MANAGE);
  const peutEleves = roleAPermission(utilisateur.role, PERMISSIONS.ELEVES_WRITE) || peutStaff;
  const peutEnseignants =
    roleAPermission(utilisateur.role, PERMISSIONS.ENSEIGNANTS_WRITE) || peutStaff;

  const ongletsVisibles = useMemo(
    () =>
      ONGLETS.filter((o) => {
        if (['eleve', 'parent', 'retraits'].includes(o.id)) return peutEleves;
        if (o.id === 'enseignant') return peutEnseignants;
        if (o.id === 'staff') return peutStaff;
        return true;
      }),
    [peutEleves, peutEnseignants, peutStaff]
  );

  // Un lien direct vers un onglet non autorisé retombe sur la liste.
  const onglet = ongletsVisibles.some((o) => o.id === ongletChoisi) ? ongletChoisi : 'liste';

  const charger = async () => {
    setChargement(true);
    setErreur('');
    try {
      const [liste, cls, crs, sansParent, demandes] = await Promise.all([
        eduramApi.users.lister(),
        eduramApi.classes().catch(() => []),
        eduramApi.enseignants.cours().catch(() => []),
        peutEleves ? eduramApi.users.elevesSansParent().catch(() => []) : Promise.resolve([]),
        peutEleves ? eduramApi.parents.retraits().catch(() => []) : Promise.resolve([]),
      ]);
      setComptes(liste);
      setClasses(cls);
      setCours(crs);
      setElevesSansParent(sansParent);
      setRetraits(demandes.map(mapRetrait));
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

  const comptesAffiches = useMemo(() => {
    const mots = sansAccents(recherche).split(/\s+/).filter(Boolean);
    if (mots.length === 0) return comptes;
    return comptes.filter((u) => {
      const contenu = sansAccents(
        [
          LIBELLES_ROLES[u.Role],
          u.Prenom,
          u.Postnom,
          u.Nom,
          u.Email,
          u.MatriculeEleve,
          u.MatriculeEnseignant,
          u.ClasseNom,
        ].join(' ')
      );
      return mots.every((mot) => contenu.includes(mot));
    });
  }, [comptes, recherche]);

  const apresModification = async (nom) => {
    setFicheOuverte(null);
    toast.success(`Fiche de ${nom} mise à jour.`);
    await charger();
  };

  const apresRetrait = async (demande, statut) => {
    toast.success(
      statut === 'acceptee'
        ? `${demande.eleveNom} a été retiré du compte de ${demande.parentNom}.`
        : 'Demande refusée. Le parent est prévenu.'
    );
    await charger();
  };

  const apresCreation = async (reponse) => {
    setSucces({
      email: reponse.email,
      motDePasse: reponse.motDePasseTemporaire,
      message: reponse.message,
    });
    setOnglet('liste');
    await charger();
  };

  const gererErreur = (err) => {
    setSucces(null);
    setErreur(err.message || 'Création impossible.');
  };

  return (
    <div className="comptes app-page">
      <PageHeader
        eyebrow="Administration"
        title="Utilisateurs et accès"
        subtitle="Création des comptes du personnel et des élèves. Le compte d’un parent est créé à partir des coordonnées du tuteur saisies à l’inscription."
      />

      {succes && (
        <Alert tone="success" title="Identifiants à remettre" onClose={() => setSucces(null)}>
          <p>{succes.message}</p>
          <p>
            E-mail : <code>{succes.email}</code>
          </p>
          {succes.motDePasse && (
            <p>
              Mot de passe temporaire : <code>{succes.motDePasse}</code>
            </p>
          )}
        </Alert>
      )}

      {erreur && <Alert tone="danger">{erreur}</Alert>}

      <Tabs
        label="Gestion des comptes"
        idPrefix="comptes"
        tabs={ongletsVisibles.map((o) => ({
          id: o.id,
          label: o.label,
          count:
            o.id === 'liste' && !chargement
              ? comptes.length
              : o.id === 'retraits'
                ? retraits.length || undefined
                : undefined,
        }))}
        value={onglet}
        onChange={(id) => {
          setErreur('');
          setOnglet(id);
        }}
      />

      <div {...tabPanelProps('comptes', onglet)}>
        {onglet === 'retraits' &&
          (chargement ? (
            <LoadingState label="Chargement des demandes…" variant="table" />
          ) : (
            <DemandesRetrait demandes={retraits} onTraitee={apresRetrait} />
          ))}

        {onglet === 'liste' && (
          <section>
            {chargement ? (
              <LoadingState label="Chargement des comptes…" variant="table" />
            ) : (
              <>
                {comptes.length > 0 && (
                  <Field label="Rechercher un compte" className="comptes-recherche">
                    <Input
                      type="search"
                      value={recherche}
                      onChange={(e) => setRecherche(e.target.value)}
                      placeholder="Nom, e-mail, matricule, classe ou rôle"
                    />
                  </Field>
                )}
                <DataTable
                  caption="Comptes de l’établissement"
                  rowKey="Id"
                  rows={comptesAffiches}
                  pageSize={25}
                  columns={[
                    { key: 'role', header: 'Rôle', render: (u) => LIBELLES_ROLES[u.Role] || u.Role },
                    {
                      key: 'nom',
                      header: 'Nom',
                      primary: true,
                      render: (u) => [u.Prenom, u.Postnom, u.Nom].filter(Boolean).join(' '),
                    },
                    { key: 'Email', header: 'E-mail' },
                    {
                      key: 'detail',
                      header: 'Détail',
                      render: (u) =>
                        u.MatriculeEleve || u.MatriculeEnseignant || u.ClasseNom || '-',
                    },
                    peutEleves && {
                      key: 'actions',
                      header: <span className="ui-visuellement-cache">Actions</span>,
                      align: 'right',
                      render: (u) =>
                        [ROLES.ELEVE, ROLES.PARENT].includes(u.Role) ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => setFicheOuverte(u)}
                            aria-label={`Modifier la fiche de ${[u.Prenom, u.Nom].filter(Boolean).join(' ')}`}
                          >
                            Modifier
                          </Button>
                        ) : null,
                    },
                  ].filter(Boolean)}
                  empty={
                    comptes.length > 0 ? (
                      <EmptyState compact title="Aucun compte ne correspond à cette recherche" />
                    ) : (
                      <EmptyState
                        icon={<IconEleves size={26} />}
                        title="Aucun compte pour le moment"
                        description="Commencez par inscrire un élève ou un enseignant."
                        action={
                          ongletsVisibles.some((o) => o.id === 'eleve') && (
                            <Button onClick={() => setOnglet('eleve')}>Inscrire un élève</Button>
                          )
                        }
                      />
                    )
                  }
                />
              </>
            )}
          </section>
        )}

        {onglet === 'eleve' && (
          <FormEleve classes={classes} onSucces={apresCreation} onErreur={gererErreur} />
        )}
        {onglet === 'enseignant' && (
          <FormEnseignant cours={cours} onSucces={apresCreation} onErreur={gererErreur} />
        )}
        {onglet === 'parent' && (
          <FormParent
            eleves={elevesSansParent}
            onSucces={apresCreation}
            onErreur={gererErreur}
          />
        )}
        {onglet === 'staff' && <FormStaff onSucces={apresCreation} onErreur={gererErreur} />}
      </div>

      {ficheOuverte && (
        <FicheCompte
          compte={ficheOuverte}
          onFermer={() => setFicheOuverte(null)}
          onEnregistre={apresModification}
        />
      )}
    </div>
  );
}

function Champ({ label, children }) {
  return (
    <label className="comptes-champ">
      {label}
      {children}
    </label>
  );
}

function FormEleve({ classes, onSucces, onErreur }) {
  const [f, setF] = useState({
    matricule: '',
    nom: '',
    postnom: '',
    prenom: '',
    email: '',
    telephone: '',
    dateNaissance: '',
    lieuNaissance: '',
    sexe: 'M',
    adresse: '',
    optionScolaire: '',
    classeId: classes[0]?.Id || '',
    tuteurNom: '',
    tuteurPostnom: '',
    tuteurPrenom: '',
    tuteurTelephone: '',
    tuteurEmail: '',
    tuteurProfession: '',
    tuteurAdresse: '',
    tuteurLienParente: 'Père',
  });

  useEffect(() => {
    if (classes[0]?.Id && !f.classeId) {
      setF((p) => ({ ...p, classeId: classes[0].Id }));
    }
  }, [classes, f.classeId]);

  const submit = async (e) => {
    e.preventDefault();
    try {
      const r = await eduramApi.users.creerEleve({
        matricule: f.matricule,
        nom: f.nom,
        postnom: f.postnom,
        prenom: f.prenom,
        email: f.email,
        telephone: f.telephone,
        dateNaissance: f.dateNaissance,
        lieuNaissance: f.lieuNaissance,
        sexe: f.sexe,
        adresse: f.adresse,
        optionScolaire: f.optionScolaire,
        classeId: Number(f.classeId),
        tuteur: {
          nom: f.tuteurNom,
          postnom: f.tuteurPostnom,
          prenom: f.tuteurPrenom,
          telephone: f.tuteurTelephone,
          email: f.tuteurEmail,
          profession: f.tuteurProfession,
          adresse: f.tuteurAdresse,
          lienParente: f.tuteurLienParente,
        },
      });
      onSucces(r);
    } catch (err) {
      onErreur(err);
    }
  };

  return (
    <form className="comptes-form" onSubmit={submit}>
      <h2 className="app-section-title">Inscrire un élève</h2>
      <div className="comptes-grille">
        <Champ label="N° / Matricule *">
          <input required value={f.matricule} onChange={(e) => setF({ ...f, matricule: e.target.value })} />
        </Champ>
        <Champ label="Nom *">
          <input required value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} />
        </Champ>
        <Champ label="Post-nom">
          <input value={f.postnom} onChange={(e) => setF({ ...f, postnom: e.target.value })} />
        </Champ>
        <Champ label="Prénom *">
          <input required value={f.prenom} onChange={(e) => setF({ ...f, prenom: e.target.value })} />
        </Champ>
        <Champ label="Date de naissance">
          <input type="date" value={f.dateNaissance} onChange={(e) => setF({ ...f, dateNaissance: e.target.value })} />
        </Champ>
        <Champ label="Genre">
          <select value={f.sexe} onChange={(e) => setF({ ...f, sexe: e.target.value })}>
            <option value="M">Masculin</option>
            <option value="F">Féminin</option>
          </select>
        </Champ>
        <Champ label="Lieu de naissance">
          <input value={f.lieuNaissance} onChange={(e) => setF({ ...f, lieuNaissance: e.target.value })} />
        </Champ>
        <Champ label="Classe / niveau *">
          <select required value={f.classeId} onChange={(e) => setF({ ...f, classeId: e.target.value })}>
            <option value="">Choisir…</option>
            {classes.map((c) => (
              <option key={c.Id} value={c.Id}>
                {c.Nom} ({c.Niveau})
              </option>
            ))}
          </select>
        </Champ>
        <Champ label="Option (humanités)">
          <input
            value={f.optionScolaire}
            onChange={(e) => setF({ ...f, optionScolaire: e.target.value })}
            placeholder="Scientifique, Commerciale…"
          />
        </Champ>
        <Champ label="Adresse">
          <input value={f.adresse} onChange={(e) => setF({ ...f, adresse: e.target.value })} />
        </Champ>
        <Champ label="E-mail de connexion élève *">
          <input type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        </Champ>
        <Champ label="Téléphone élève">
          <input value={f.telephone} onChange={(e) => setF({ ...f, telephone: e.target.value })} />
        </Champ>
      </div>

      <h3 className="app-section-title" style={{ marginTop: 28 }}>
        Tuteur / responsable légal
      </h3>
      <div className="comptes-grille">
        <Champ label="Nom du tuteur *">
          <input required value={f.tuteurNom} onChange={(e) => setF({ ...f, tuteurNom: e.target.value })} />
        </Champ>
        <Champ label="Post-nom">
          <input value={f.tuteurPostnom} onChange={(e) => setF({ ...f, tuteurPostnom: e.target.value })} />
        </Champ>
        <Champ label="Prénom *">
          <input required value={f.tuteurPrenom} onChange={(e) => setF({ ...f, tuteurPrenom: e.target.value })} />
        </Champ>
        <Champ label="Lien de parenté">
          <select
            value={f.tuteurLienParente}
            onChange={(e) => setF({ ...f, tuteurLienParente: e.target.value })}
          >
            <option>Père</option>
            <option>Mère</option>
            <option>Tuteur légal</option>
            <option>Oncle / Tante</option>
            <option>Grand-parent</option>
            <option>Autre</option>
          </select>
        </Champ>
        <Champ label="Téléphone tuteur *">
          <input
            required
            value={f.tuteurTelephone}
            onChange={(e) => setF({ ...f, tuteurTelephone: e.target.value })}
          />
        </Champ>
        <Champ label="E-mail tuteur (pour compte parent)">
          <input
            type="email"
            value={f.tuteurEmail}
            onChange={(e) => setF({ ...f, tuteurEmail: e.target.value })}
          />
        </Champ>
        <Champ label="Profession">
          <input
            value={f.tuteurProfession}
            onChange={(e) => setF({ ...f, tuteurProfession: e.target.value })}
          />
        </Champ>
        <Champ label="Adresse tuteur">
          <input
            value={f.tuteurAdresse}
            onChange={(e) => setF({ ...f, tuteurAdresse: e.target.value })}
          />
        </Champ>
      </div>
      <p className="comptes-aide">
        Un mot de passe temporaire sera généré pour l&apos;élève. Le compte parent se
        crée ensuite séparément à partir de ces données tuteur.
      </p>
      <button type="submit" className="btn btn-primary">
        Créer le compte élève
      </button>
    </form>
  );
}

function FormEnseignant({ cours, onSucces, onErreur }) {
  const [f, setF] = useState({
    matricule: '',
    nom: '',
    postnom: '',
    prenom: '',
    email: '',
    telephone: '',
    diplome: '',
    specialite: '',
    dateEmbauche: '',
    coursIds: [],
  });

  const toggleCours = (id) => {
    setF((prev) => ({
      ...prev,
      coursIds: prev.coursIds.includes(id)
        ? prev.coursIds.filter((x) => x !== id)
        : [...prev.coursIds, id],
    }));
  };

  const submit = async (e) => {
    e.preventDefault();
    try {
      onSucces(await eduramApi.users.creerEnseignant(f));
    } catch (err) {
      onErreur(err);
    }
  };

  return (
    <form className="comptes-form" onSubmit={submit}>
      <h2 className="app-section-title">Créer un compte enseignant</h2>
      <div className="comptes-grille">
        <Champ label="Matricule *">
          <input required value={f.matricule} onChange={(e) => setF({ ...f, matricule: e.target.value })} />
        </Champ>
        <Champ label="Nom *">
          <input required value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} />
        </Champ>
        <Champ label="Post-nom">
          <input value={f.postnom} onChange={(e) => setF({ ...f, postnom: e.target.value })} />
        </Champ>
        <Champ label="Prénom *">
          <input required value={f.prenom} onChange={(e) => setF({ ...f, prenom: e.target.value })} />
        </Champ>
        <Champ label="Spécialité">
          <input value={f.specialite} onChange={(e) => setF({ ...f, specialite: e.target.value })} />
        </Champ>
        <Champ label="Diplôme">
          <input value={f.diplome} onChange={(e) => setF({ ...f, diplome: e.target.value })} />
        </Champ>
        <Champ label="Date d&apos;embauche">
          <input type="date" value={f.dateEmbauche} onChange={(e) => setF({ ...f, dateEmbauche: e.target.value })} />
        </Champ>
        <Champ label="E-mail *">
          <input type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        </Champ>
        <Champ label="Téléphone">
          <input value={f.telephone} onChange={(e) => setF({ ...f, telephone: e.target.value })} />
        </Champ>
      </div>
      <fieldset className="comptes-eleves">
        <legend>Cours enseigné(s)</legend>
        <p className="comptes-aide">Sélectionnez un ou plusieurs cours de la liste.</p>
        <div className="comptes-cours-grille">
          {cours.map((c) => (
            <label key={c.Id} className="comptes-check">
              <input
                type="checkbox"
                checked={f.coursIds.includes(c.Id)}
                onChange={() => toggleCours(c.Id)}
              />
              {c.Nom} ({c.Code})
            </label>
          ))}
        </div>
      </fieldset>
      <button type="submit" className="btn btn-primary">
        Créer le compte enseignant
      </button>
    </form>
  );
}

function FormParent({ eleves, onSucces, onErreur }) {
  const [eleveId, setEleveId] = useState(eleves[0]?.Id || '');
  const selection = eleves.find((e) => String(e.Id) === String(eleveId));

  useEffect(() => {
    if (eleves[0]?.Id && !eleveId) setEleveId(eleves[0].Id);
  }, [eleves, eleveId]);

  const submit = async (e) => {
    e.preventDefault();
    try {
      onSucces(await eduramApi.users.creerParent({ eleveId: Number(eleveId) }));
    } catch (err) {
      onErreur(err);
    }
  };

  return (
    <form className="comptes-form" onSubmit={submit}>
      <h2 className="app-section-title">Créer les identifiants parent</h2>
      <p className="comptes-aide">
        Les coordonnées du tuteur ont déjà été saisies à l&apos;inscription de
        l&apos;élève. Choisissez l&apos;élève : seul le compte de connexion est créé.
      </p>
      <Champ label="Élève (tuteur renseigné, sans compte parent)">
        <select required value={eleveId} onChange={(e) => setEleveId(e.target.value)}>
          <option value="">Choisir…</option>
          {eleves.map((el) => (
            <option key={el.Id} value={el.Id}>
              {[el.Prenom, el.Postnom, el.Nom].filter(Boolean).join(' ')} - tuteur:{' '}
              {[el.TuteurPrenom, el.TuteurNom].filter(Boolean).join(' ')}
            </option>
          ))}
        </select>
      </Champ>
      {selection && (
        <div className="comptes-credentials" style={{ marginTop: 16 }}>
          <strong>Données tuteur (déjà enregistrées)</strong>
          <p>
            {[selection.TuteurPrenom, selection.TuteurPostnom, selection.TuteurNom]
              .filter(Boolean)
              .join(' ')}{' '}
            · {selection.TuteurLienParente}
          </p>
          <p>
            {selection.TuteurTelephone}
            {selection.TuteurEmail ? ` · ${selection.TuteurEmail}` : ''}
          </p>
          <p>{selection.TuteurProfession || '-'}</p>
        </div>
      )}
      {eleves.length === 0 && (
        <p className="comptes-aide">
          Aucun élève en attente. Inscrivez d&apos;abord un élève avec tuteur + e-mail.
        </p>
      )}
      <button type="submit" className="btn btn-primary" disabled={!eleveId} style={{ marginTop: 16 }}>
        Générer les identifiants parent
      </button>
    </form>
  );
}

function FormStaff({ onSucces, onErreur }) {
  const [f, setF] = useState({
    role: ROLES.SECRETAIRE,
    nom: '',
    postnom: '',
    prenom: '',
    email: '',
    telephone: '',
  });

  const submit = async (e) => {
    e.preventDefault();
    try {
      onSucces(await eduramApi.users.creerStaff(f));
    } catch (err) {
      onErreur(err);
    }
  };

  return (
    <form className="comptes-form" onSubmit={submit}>
      <h2 className="app-section-title">Créer un compte administratif</h2>
      <div className="comptes-grille">
        <Champ label="Fonction *">
          <select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
            {ROLES_ADMIN_ECOLE.map((r) => (
              <option key={r} value={r}>
                {LIBELLES_ROLES[r]}
              </option>
            ))}
          </select>
        </Champ>
        <Champ label="Nom *">
          <input required value={f.nom} onChange={(e) => setF({ ...f, nom: e.target.value })} />
        </Champ>
        <Champ label="Post-nom">
          <input value={f.postnom} onChange={(e) => setF({ ...f, postnom: e.target.value })} />
        </Champ>
        <Champ label="Prénom *">
          <input required value={f.prenom} onChange={(e) => setF({ ...f, prenom: e.target.value })} />
        </Champ>
        <Champ label="E-mail *">
          <input type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        </Champ>
        <Champ label="Téléphone">
          <input value={f.telephone} onChange={(e) => setF({ ...f, telephone: e.target.value })} />
        </Champ>
      </div>
      <button type="submit" className="btn btn-primary">
        Créer le compte
      </button>
    </form>
  );
}

export default Comptes;
