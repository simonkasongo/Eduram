import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../app/providers/AuthProvider';
import { eduramApi } from '../../../shared/api/eduramApi';
import { LIBELLES_ROLES } from '../../../shared/rbac';
import {
  Alert,
  Button,
  Card,
  Field,
  Input,
  PageHeader,
  useToast,
} from '../../../shared/components/ui';
import './MonCompte.css';

export const LONGUEUR_MIN_MOT_DE_PASSE = 8;

/** Contrôles faits avant l'envoi ; le serveur revérifie la longueur et l'ancien mot de passe. */
export function erreursMotDePasse({ actuel, nouveau, confirmation }) {
  const erreurs = {};
  if (!actuel) erreurs.actuel = 'Saisissez votre mot de passe actuel.';
  if (nouveau.length < LONGUEUR_MIN_MOT_DE_PASSE) {
    erreurs.nouveau = `Au moins ${LONGUEUR_MIN_MOT_DE_PASSE} caractères.`;
  } else if (nouveau === actuel) {
    erreurs.nouveau = 'Choisissez un mot de passe différent de l’actuel.';
  }
  if (confirmation !== nouveau) erreurs.confirmation = 'Les deux saisies ne correspondent pas.';
  return erreurs;
}

const VIDE = { actuel: '', nouveau: '', confirmation: '' };

function MonCompte() {
  const { utilisateur, mettreAJourUtilisateur } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const { state } = useLocation();
  const [form, setForm] = useState(VIDE);
  const [erreurs, setErreurs] = useState({});
  const [erreurServeur, setErreurServeur] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [visible, setVisible] = useState(false);

  const obligatoire = Boolean(utilisateur.doitChangerMotDePasse);
  const role = utilisateur.libelleRole || LIBELLES_ROLES[utilisateur.role] || utilisateur.role;

  const modifier = (champ) => (event) => {
    setForm((f) => ({ ...f, [champ]: event.target.value }));
    setErreurs((e) => ({ ...e, [champ]: undefined }));
  };

  const soumettre = async (event) => {
    event.preventDefault();
    const trouvees = erreursMotDePasse(form);
    setErreurs(trouvees);
    setErreurServeur('');
    if (Object.keys(trouvees).length) return;

    setEnvoi(true);
    try {
      await eduramApi.changerMotDePasse(form.actuel, form.nouveau);
      setForm(VIDE);
      mettreAJourUtilisateur({ doitChangerMotDePasse: false });
      toast.success('Votre mot de passe a été changé.');
      if (obligatoire) {
        const depuis = state?.depuis?.pathname;
        navigate(depuis && depuis !== '/mon-compte' ? depuis : '/tableau-de-bord', {
          replace: true,
        });
      }
    } catch (err) {
      setErreurServeur(err.message);
    } finally {
      setEnvoi(false);
    }
  };

  const typeChamp = visible ? 'text' : 'password';

  return (
    <div className="mon-compte app-page">
      <PageHeader
        eyebrow={role}
        title="Mon compte"
        subtitle="Informations de connexion et sécurité de votre compte."
      />

      {obligatoire && (
        <Alert tone="warning" title="Choisissez votre mot de passe">
          Votre compte a été créé par l’école avec un mot de passe provisoire. Remplacez-le
          par un mot de passe connu de vous seul pour accéder à votre espace.
        </Alert>
      )}

      <div className="mon-compte-grille">
        <Card title="Profil">
          <dl className="mon-compte-profil">
            <div>
              <dt>Nom</dt>
              <dd>{[utilisateur.prenom, utilisateur.postnom, utilisateur.nom].filter(Boolean).join(' ')}</dd>
            </div>
            <div>
              <dt>Rôle</dt>
              <dd>{role}</dd>
            </div>
            {utilisateur.email && (
              <div>
                <dt>Identifiant</dt>
                <dd>{utilisateur.email}</dd>
              </div>
            )}
            {utilisateur.telephone && (
              <div>
                <dt>Téléphone</dt>
                <dd>{utilisateur.telephone}</dd>
              </div>
            )}
          </dl>
          <p className="mon-compte-note">
            Pour corriger ces informations, adressez-vous au secrétariat de l’école.
          </p>
        </Card>

        <Card title="Changer de mot de passe">
          <form className="mon-compte-formulaire" onSubmit={soumettre} noValidate>
            {erreurServeur && <Alert tone="danger">{erreurServeur}</Alert>}
            <Field label="Mot de passe actuel" error={erreurs.actuel} required>
              <Input
                type={typeChamp}
                autoComplete="current-password"
                value={form.actuel}
                onChange={modifier('actuel')}
              />
            </Field>
            <Field
              label="Nouveau mot de passe"
              hint={`Au moins ${LONGUEUR_MIN_MOT_DE_PASSE} caractères. Une courte phrase se retient bien.`}
              error={erreurs.nouveau}
              required
            >
              <Input
                type={typeChamp}
                autoComplete="new-password"
                value={form.nouveau}
                onChange={modifier('nouveau')}
              />
            </Field>
            <Field label="Confirmer le nouveau mot de passe" error={erreurs.confirmation} required>
              <Input
                type={typeChamp}
                autoComplete="new-password"
                value={form.confirmation}
                onChange={modifier('confirmation')}
              />
            </Field>
            <label className="mon-compte-afficher">
              <input
                type="checkbox"
                checked={visible}
                onChange={(event) => setVisible(event.target.checked)}
              />
              Afficher les mots de passe
            </label>
            <div className="mon-compte-actions">
              <Button type="submit" loading={envoi}>
                Enregistrer le mot de passe
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}

export default MonCompte;
