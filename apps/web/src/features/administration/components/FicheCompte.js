import { useEffect, useId, useState } from 'react';
import PropTypes from 'prop-types';
import { eduramApi } from '../../../shared/api/eduramApi';
import {
  Alert,
  Button,
  Field,
  Input,
  LoadingState,
  Modal,
  Select,
} from '../../../shared/components/ui';
import { dateDuJourIso, versValeurChampDate } from '../../../shared/utils/dates';
import './FicheCompte.css';

const LIENS_PARENTE = ['Père', 'Mère', 'Tuteur légal', 'Oncle / Tante', 'Grand-parent', 'Autre'];

const nomComplet = (p) => [p.Prenom, p.Postnom, p.Nom].filter(Boolean).join(' ');

/** Garde dans la liste une valeur ancienne qui n'y figure pas. */
const avecValeur = (liste, valeur) =>
  valeur && !liste.includes(valeur) ? [valeur, ...liste] : liste;

const versFormEleve = (f) => ({
  matricule: f.Matricule || '',
  nom: f.Nom || '',
  postnom: f.Postnom || '',
  prenom: f.Prenom || '',
  dateNaissance: versValeurChampDate(f.DateNaissance),
  sexe: f.Sexe || '',
  lieuNaissance: f.LieuNaissance || '',
  classeId: f.ClasseActuelleId ? String(f.ClasseActuelleId) : '',
  optionScolaire: f.OptionScolaire || '',
  adresse: f.Adresse || '',
  email: f.Email || '',
  telephone: f.Telephone || '',
  statutCompte: f.StatutCompte || 'actif',
  tuteur: {
    nom: f.TuteurNom || '',
    postnom: f.TuteurPostnom || '',
    prenom: f.TuteurPrenom || '',
    lienParente: f.TuteurLienParente || '',
    telephone: f.TuteurTelephone || '',
    email: f.TuteurEmail || '',
    profession: f.TuteurProfession || '',
    adresse: f.TuteurAdresse || '',
  },
});

const versFormParent = (f) => ({
  nom: f.Nom || '',
  postnom: f.Postnom || '',
  prenom: f.Prenom || '',
  telephone: f.Telephone || '',
  email: f.Email || '',
  profession: f.Profession || '',
  adresse: f.Adresse || '',
  statutCompte: f.StatutCompte || 'actif',
  enfants: f.Enfants.map((e) => ({ eleveId: e.Id, lienParente: e.LienParente || '' })),
});

function ChoixLien({ valeur, ...reste }) {
  return (
    <Select value={valeur} {...reste}>
      <option value="">Non précisé</option>
      {avecValeur(LIENS_PARENTE, valeur).map((l) => (
        <option key={l} value={l}>
          {l}
        </option>
      ))}
    </Select>
  );
}

ChoixLien.propTypes = { valeur: PropTypes.string.isRequired };

function ChoixStatut(props) {
  return (
    <Select {...props}>
      {avecValeur(['actif', 'inactif'], props.value).map((s) => (
        <option key={s} value={s}>
          {s.charAt(0).toUpperCase() + s.slice(1)}
        </option>
      ))}
    </Select>
  );
}

ChoixStatut.propTypes = { value: PropTypes.string };

function ChampsEleve({ fiche, form, champ, champTuteur }) {
  const classeConnue = fiche.Classes.some((c) => String(c.Id) === form.classeId);
  return (
    <>
      <div className="fiche-grille">
        <Field label="Matricule" required>
          <Input {...champ('matricule')} maxLength={40} />
        </Field>
        <Field label="Nom" required>
          <Input {...champ('nom')} maxLength={80} />
        </Field>
        <Field label="Post-nom">
          <Input {...champ('postnom')} maxLength={80} />
        </Field>
        <Field label="Prénom" required>
          <Input {...champ('prenom')} maxLength={80} />
        </Field>
        <Field label="Date de naissance">
          <Input type="date" max={dateDuJourIso()} {...champ('dateNaissance')} />
        </Field>
        <Field label="Genre">
          <Select {...champ('sexe')}>
            <option value="">Non précisé</option>
            <option value="M">Masculin</option>
            <option value="F">Féminin</option>
          </Select>
        </Field>
        <Field label="Lieu de naissance">
          <Input {...champ('lieuNaissance')} maxLength={100} />
        </Field>
        <Field label="Classe" required>
          <Select {...champ('classeId')}>
            {!classeConnue && <option value={form.classeId}>Choisir…</option>}
            {fiche.Classes.map((c) => (
              <option key={c.Id} value={c.Id}>
                {c.Nom}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Option (humanités)">
          <Input {...champ('optionScolaire')} maxLength={100} />
        </Field>
        <Field label="Adresse">
          <Input {...champ('adresse')} maxLength={250} />
        </Field>
        <Field label="E-mail de connexion" required>
          <Input type="email" {...champ('email')} maxLength={150} />
        </Field>
        <Field label="Téléphone">
          <Input type="tel" {...champ('telephone')} maxLength={40} />
        </Field>
        <Field label="Compte" hint="Un compte inactif ne peut plus se connecter.">
          <ChoixStatut {...champ('statutCompte')} />
        </Field>
      </div>

      <h3 className="fiche-titre">Tuteur / responsable légal</h3>
      {fiche.Parents.length > 0 && (
        <p className="fiche-note">
          Compte{fiche.Parents.length > 1 ? 's' : ''} parent rattaché
          {fiche.Parents.length > 1 ? 's' : ''} : {fiche.Parents.map(nomComplet).join(', ')}. Pour
          corriger les coordonnées d’un parent partout, modifiez plutôt sa propre fiche.
        </p>
      )}
      <div className="fiche-grille">
        <Field label="Nom du tuteur" required>
          <Input {...champTuteur('nom')} maxLength={80} />
        </Field>
        <Field label="Post-nom du tuteur">
          <Input {...champTuteur('postnom')} maxLength={80} />
        </Field>
        <Field label="Prénom du tuteur" required>
          <Input {...champTuteur('prenom')} maxLength={80} />
        </Field>
        <Field label="Lien de parenté">
          <ChoixLien
            valeur={form.tuteur.lienParente}
            onChange={champTuteur('lienParente').onChange}
          />
        </Field>
        <Field label="Téléphone du tuteur" required>
          <Input type="tel" {...champTuteur('telephone')} maxLength={40} />
        </Field>
        <Field label="E-mail du tuteur">
          <Input type="email" {...champTuteur('email')} maxLength={150} />
        </Field>
        <Field label="Profession du tuteur">
          <Input {...champTuteur('profession')} maxLength={100} />
        </Field>
        <Field label="Adresse du tuteur">
          <Input {...champTuteur('adresse')} maxLength={250} />
        </Field>
      </div>
    </>
  );
}

ChampsEleve.propTypes = {
  fiche: PropTypes.object.isRequired,
  form: PropTypes.object.isRequired,
  champ: PropTypes.func.isRequired,
  champTuteur: PropTypes.func.isRequired,
};

function ChampsParent({ fiche, form, champ, changerLien }) {
  return (
    <>
      <div className="fiche-grille">
        <Field label="Nom" required>
          <Input {...champ('nom')} maxLength={80} />
        </Field>
        <Field label="Post-nom">
          <Input {...champ('postnom')} maxLength={80} />
        </Field>
        <Field label="Prénom" required>
          <Input {...champ('prenom')} maxLength={80} />
        </Field>
        <Field label="Téléphone" required hint="Sert aussi d’identifiant de connexion.">
          <Input type="tel" {...champ('telephone')} maxLength={40} />
        </Field>
        <Field label="E-mail de connexion">
          <Input type="email" {...champ('email')} maxLength={150} />
        </Field>
        <Field label="Profession">
          <Input {...champ('profession')} maxLength={100} />
        </Field>
        <Field label="Adresse">
          <Input {...champ('adresse')} maxLength={250} />
        </Field>
        <Field label="Compte" hint="Un compte inactif ne peut plus se connecter.">
          <ChoixStatut {...champ('statutCompte')} />
        </Field>
      </div>

      <h3 className="fiche-titre">Enfants rattachés</h3>
      {fiche.Enfants.length === 0 ? (
        <p className="fiche-note">Aucun enfant n’est rattaché à ce compte.</p>
      ) : (
        <div className="fiche-grille">
          {fiche.Enfants.map((e, index) => (
            <Field
              key={e.Id}
              label={`Lien avec ${nomComplet(e)}`}
              hint={[e.Matricule, e.ClasseNom].filter(Boolean).join(' · ')}
            >
              <ChoixLien
                valeur={form.enfants[index].lienParente}
                onChange={(ev) => changerLien(index, ev.target.value)}
              />
            </Field>
          ))}
        </div>
      )}
    </>
  );
}

ChampsParent.propTypes = {
  fiche: PropTypes.object.isRequired,
  form: PropTypes.object.isRequired,
  champ: PropTypes.func.isRequired,
  changerLien: PropTypes.func.isRequired,
};

/** Fiche d'un élève ou d'un parent, modifiable par l'administration. */
function FicheCompte({ compte, onFermer, onEnregistre }) {
  const estEleve = compte.Role === 'eleve';
  const idForm = useId();
  const [fiche, setFiche] = useState(null);
  const [form, setForm] = useState(null);
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);

  useEffect(() => {
    let annule = false;
    const lire = estEleve ? eduramApi.users.ficheEleve : eduramApi.users.ficheParent;
    lire(compte.Id)
      .then((f) => {
        if (annule) return;
        setForm(estEleve ? versFormEleve(f) : versFormParent(f));
        setFiche(f);
      })
      .catch((err) => !annule && setErreur(err.message));
    return () => {
      annule = true;
    };
  }, [compte.Id, estEleve]);

  const champ = (nom) => ({
    value: form[nom],
    onChange: (e) => {
      const { value } = e.target;
      setForm((f) => ({ ...f, [nom]: value }));
    },
  });
  const champTuteur = (nom) => ({
    value: form.tuteur[nom],
    onChange: (e) => {
      const { value } = e.target;
      setForm((f) => ({ ...f, tuteur: { ...f.tuteur, [nom]: value } }));
    },
  });
  const changerLien = (index, lienParente) =>
    setForm((f) => ({
      ...f,
      enfants: f.enfants.map((e, i) => (i === index ? { ...e, lienParente } : e)),
    }));

  const enregistrer = async (evenement) => {
    evenement.preventDefault();
    setErreur('');
    setEnvoi(true);
    try {
      const modifier = estEleve ? eduramApi.users.modifierEleve : eduramApi.users.modifierParent;
      onEnregistre(nomComplet(await modifier(compte.Id, form)));
    } catch (err) {
      setErreur(err.message);
      setEnvoi(false);
    }
  };

  return (
    <Modal
      open
      onClose={onFermer}
      size="lg"
      title={`Fiche de ${nomComplet(compte)}`}
      description={estEleve ? 'Élève' : 'Parent'}
      footer={
        <>
          <Button variant="secondary" onClick={onFermer} disabled={envoi}>
            Annuler
          </Button>
          <Button type="submit" form={idForm} loading={envoi} disabled={!fiche}>
            Enregistrer
          </Button>
        </>
      }
    >
      {!fiche && !erreur && <LoadingState label="Chargement de la fiche…" />}
      {fiche && (
        <form id={idForm} onSubmit={enregistrer}>
          {estEleve ? (
            <ChampsEleve fiche={fiche} form={form} champ={champ} champTuteur={champTuteur} />
          ) : (
            <ChampsParent fiche={fiche} form={form} champ={champ} changerLien={changerLien} />
          )}
        </form>
      )}
      {erreur && <Alert tone="danger">{erreur}</Alert>}
    </Modal>
  );
}

FicheCompte.propTypes = {
  compte: PropTypes.shape({
    Id: PropTypes.number.isRequired,
    Role: PropTypes.oneOf(['eleve', 'parent']).isRequired,
  }).isRequired,
  onFermer: PropTypes.func.isRequired,
  onEnregistre: PropTypes.func.isRequired,
};

export default FicheCompte;
