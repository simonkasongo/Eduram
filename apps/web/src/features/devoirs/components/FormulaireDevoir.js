import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import { eduramApi } from '../../../shared/api/eduramApi';
import { TYPES_DEVOIR } from '../../../shared/rbac';
import {
  Alert,
  Button,
  EmptyState,
  Field,
  Input,
  LoadingState,
  Select,
  Textarea,
} from '../../../shared/components/ui';
import { dateDuJourIso } from '../../../shared/utils/dates';
import './FormulaireDevoir.css';

const VIDE = { attributionCoursId: '', type: 'devoir', titre: '', description: '', dateLimite: '', noteSur: '' };

/** Donne un devoir à une classe, pour l'un des cours de l'enseignant. */
function FormulaireDevoir({ onCree, onAnnuler }) {
  const [attributions, setAttributions] = useState(null);
  const [erreurChargement, setErreurChargement] = useState('');
  const [valeurs, setValeurs] = useState(VIDE);
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);

  useEffect(() => {
    let annule = false;
    eduramApi.devoirs
      .contexteSaisie()
      .then(({ attributions: liste }) => {
        if (annule) return;
        setAttributions(liste);
        if (liste[0]) setValeurs((v) => ({ ...v, attributionCoursId: String(liste[0].id) }));
      })
      .catch((err) => {
        if (!annule) setErreurChargement(err.message);
      });
    return () => {
      annule = true;
    };
  }, []);

  const modifier = (champ) => (evenement) =>
    setValeurs((v) => ({ ...v, [champ]: evenement.target.value }));

  const envoyer = async (evenement) => {
    evenement.preventDefault();
    setErreur('');
    if (!valeurs.titre.trim()) return setErreur('Indiquez le titre du devoir.');
    if (!valeurs.dateLimite) return setErreur('Indiquez la date limite.');
    if (valeurs.dateLimite < dateDuJourIso()) return setErreur('La date limite est déjà passée.');
    const bareme = valeurs.noteSur.trim() ? Number(valeurs.noteSur.replace(',', '.')) : null;
    if (bareme !== null && (!Number.isFinite(bareme) || bareme <= 0)) {
      return setErreur('Le barème doit être un nombre positif.');
    }

    setEnvoi(true);
    try {
      const devoir = await eduramApi.devoirs.creer({
        attributionCoursId: Number(valeurs.attributionCoursId),
        type: valeurs.type,
        titre: valeurs.titre.trim(),
        description: valeurs.description.trim(),
        dateLimite: valeurs.dateLimite,
        noteSur: bareme,
      });
      onCree(devoir);
    } catch (err) {
      setErreur(err.message);
    } finally {
      setEnvoi(false);
    }
  };

  if (erreurChargement) return <Alert tone="danger">{erreurChargement}</Alert>;
  if (!attributions) return <LoadingState label="Chargement de vos cours…" />;
  if (attributions.length === 0) {
    return (
      <EmptyState
        compact
        title="Aucun cours attribué"
        description="Aucun cours ne vous est attribué pour l’année en cours."
      />
    );
  }

  return (
    <form className="formulaire-devoir" onSubmit={envoyer} noValidate>
      <div className="formulaire-devoir-grille">
        <Field label="Cours" required className="formulaire-devoir-large">
          <Select value={valeurs.attributionCoursId} onChange={modifier('attributionCoursId')}>
            {attributions.map((a) => (
              <option key={a.id} value={a.id}>
                {a.coursNom} — {a.classeNom}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Type">
          <Select value={valeurs.type} onChange={modifier('type')}>
            {TYPES_DEVOIR.map((t) => (
              <option key={t.cle} value={t.cle}>
                {t.libelle}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Titre" required className="formulaire-devoir-plein">
          <Input
            value={valeurs.titre}
            onChange={modifier('titre')}
            placeholder="Ex. Exercices 4 à 7 page 52"
            maxLength={200}
          />
        </Field>
        <Field label="Consignes" className="formulaire-devoir-plein">
          <Textarea
            value={valeurs.description}
            onChange={modifier('description')}
            rows={4}
            maxLength={5000}
            placeholder="Ce que les élèves doivent faire, le matériel, la forme du rendu…"
          />
        </Field>
        <Field label="À rendre pour le" required>
          <Input
            type="date"
            value={valeurs.dateLimite}
            min={dateDuJourIso()}
            onChange={modifier('dateLimite')}
          />
        </Field>
        <Field label="Noté sur" hint="Facultatif : laissez vide si non noté.">
          <Input inputMode="decimal" value={valeurs.noteSur} onChange={modifier('noteSur')} />
        </Field>
      </div>

      {erreur && <Alert tone="danger">{erreur}</Alert>}

      <div className="formulaire-devoir-actions">
        <Button variant="secondary" onClick={onAnnuler} disabled={envoi}>
          Annuler
        </Button>
        <Button type="submit" loading={envoi}>
          Publier le devoir
        </Button>
      </div>
    </form>
  );
}

FormulaireDevoir.propTypes = {
  onCree: PropTypes.func.isRequired,
  onAnnuler: PropTypes.func.isRequired,
};

export default FormulaireDevoir;
