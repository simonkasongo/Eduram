import { useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { eduramApi } from '../../../shared/api/eduramApi';
import { TYPES_EVALUATION } from '../../../shared/rbac';
import {
  Alert,
  Button,
  DataTable,
  EmptyState,
  Field,
  Input,
  LoadingState,
  Select,
} from '../../../shared/components/ui';
import { dateDuJourIso } from '../../../shared/utils/dates';
import './SaisieNotes.css';

/** Période ouverte qui contient la date du jour, sinon la première ouverte. */
function periodeParDefaut(periodes) {
  const ouvertes = periodes.filter((p) => !p.cloturee);
  const jour = dateDuJourIso();
  const courante = ouvertes.find(
    (p) => p.dateDebut && p.dateFin && p.dateDebut <= jour && jour <= p.dateFin
  );
  return courante || ouvertes[0] || null;
}

const ENTETE_VIDE = {
  attributionCoursId: '',
  periodeId: '',
  type: 'interrogation',
  intitule: '',
  dateEvaluation: '',
  pointsMax: '20',
};

/** Texte saisi → nombre, en acceptant la virgule décimale. */
function lireCote(texte) {
  const propre = String(texte).trim().replace(',', '.');
  if (propre === '') return null;
  return Number(propre);
}

/**
 * Saisie d'une évaluation pour toute une classe : l'en-tête est commun, chaque
 * élève reçoit sa cote. Une case vide signifie « non coté » (absent, dispensé).
 */
function SaisieNotes({ onEnregistre, onAnnuler }) {
  const [contexte, setContexte] = useState(null);
  const [erreurChargement, setErreurChargement] = useState('');
  const [entete, setEntete] = useState(ENTETE_VIDE);
  const [cotes, setCotes] = useState({});
  const [erreur, setErreur] = useState('');
  const [tentative, setTentative] = useState(false);
  const [envoi, setEnvoi] = useState(false);

  useEffect(() => {
    let annule = false;
    eduramApi.notes
      .contexteSaisie()
      .then((donnees) => {
        if (annule) return;
        setContexte(donnees);
        setEntete((precedent) => ({
          ...precedent,
          attributionCoursId: donnees.attributions[0] ? String(donnees.attributions[0].id) : '',
          periodeId: String(periodeParDefaut(donnees.periodes)?.id || ''),
          dateEvaluation: dateDuJourIso(),
        }));
      })
      .catch((err) => {
        if (!annule) setErreurChargement(err.message);
      });
    return () => {
      annule = true;
    };
  }, []);

  const attribution = contexte?.attributions.find(
    (a) => String(a.id) === entete.attributionCoursId
  );
  const eleves = useMemo(
    () => (contexte && attribution ? contexte.eleves.filter((e) => e.classeId === attribution.classeId) : []),
    [contexte, attribution]
  );
  const periodesOuvertes = contexte ? contexte.periodes.filter((p) => !p.cloturee) : [];

  const maximum = Number(String(entete.pointsMax).replace(',', '.'));
  const maximumValide = Number.isFinite(maximum) && maximum > 0;

  const erreurCote = (eleveId) => {
    const valeur = lireCote(cotes[eleveId] ?? '');
    if (valeur === null) return '';
    if (!Number.isFinite(valeur) || valeur < 0) return 'Cote invalide';
    if (maximumValide && valeur > maximum) return `Au plus ${maximum}`;
    return '';
  };

  const saisies = eleves.filter((e) => lireCote(cotes[e.id] ?? '') !== null);
  const nombreErreurs = eleves.filter((e) => erreurCote(e.id)).length;

  const modifierEntete = (champ) => (evenement) => {
    const valeur = evenement.target.value;
    setEntete((precedent) => ({ ...precedent, [champ]: valeur }));
    // Changer de cours change la liste des élèves : les cotes ne suivent pas.
    if (champ === 'attributionCoursId') setCotes({});
  };

  const envoyer = async (evenement) => {
    evenement.preventDefault();
    setTentative(true);
    setErreur('');

    if (!entete.intitule.trim()) return setErreur('Indiquez l’intitulé de l’évaluation.');
    if (!maximumValide) return setErreur('Le maximum doit être un nombre positif.');
    if (nombreErreurs > 0) return setErreur('Corrigez les cotes signalées en rouge.');
    if (saisies.length === 0) return setErreur('Saisissez au moins une cote.');

    setEnvoi(true);
    try {
      const resultat = await eduramApi.notes.creerLot({
        attributionCoursId: Number(entete.attributionCoursId),
        periodeId: Number(entete.periodeId),
        type: entete.type,
        intitule: entete.intitule.trim(),
        dateEvaluation: entete.dateEvaluation || undefined,
        pointsMax: maximum,
        notes: saisies.map((e) => ({ eleveId: e.id, pointsObtenus: lireCote(cotes[e.id]) })),
      });
      onEnregistre({
        ...resultat,
        intitule: entete.intitule.trim(),
        eleveIds: saisies.map((e) => e.id),
        cours: attribution ? `${attribution.coursNom} — ${attribution.classeNom}` : '',
      });
    } catch (err) {
      setErreur(err.message);
    } finally {
      setEnvoi(false);
    }
  };

  if (erreurChargement) return <Alert tone="danger">{erreurChargement}</Alert>;
  if (!contexte) return <LoadingState label="Chargement de vos cours…" />;
  if (contexte.attributions.length === 0) {
    return (
      <EmptyState
        compact
        title="Aucun cours attribué"
        description="Aucun cours ne vous est attribué pour l’année en cours. La direction peut vous en attribuer depuis la page Enseignants."
      />
    );
  }
  if (periodesOuvertes.length === 0) {
    return (
      <Alert tone="warning" title="Aucune période ouverte">
        Toutes les périodes de l’année sont clôturées : les cotes ne peuvent plus être saisies.
      </Alert>
    );
  }

  const colonnes = [
    { key: 'nom', header: 'Élève', primary: true },
    { key: 'matricule', header: 'Matricule', render: (e) => e.matricule || '—', nowrap: true },
    {
      key: 'cote',
      header: maximumValide ? `Cote sur ${maximum}` : 'Cote',
      width: '9rem',
      render: (e) => {
        const message = tentative || cotes[e.id] ? erreurCote(e.id) : '';
        return (
          <div className="saisie-notes-cote">
            <Input
              inputMode="decimal"
              value={cotes[e.id] ?? ''}
              onChange={(evenement) =>
                setCotes((precedent) => ({ ...precedent, [e.id]: evenement.target.value }))
              }
              aria-label={`Cote de ${e.nom}`}
              aria-invalid={message ? true : undefined}
              placeholder="—"
            />
            {message && <span className="saisie-notes-cote-erreur">{message}</span>}
          </div>
        );
      },
    },
  ];

  return (
    <form className="saisie-notes" onSubmit={envoyer} noValidate>
      <div className="saisie-notes-entete">
        <Field label="Cours" required className="saisie-notes-large">
          <Select value={entete.attributionCoursId} onChange={modifierEntete('attributionCoursId')}>
            {contexte.attributions.map((a) => (
              <option key={a.id} value={a.id}>
                {a.coursNom} — {a.classeNom}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Période" required>
          <Select value={entete.periodeId} onChange={modifierEntete('periodeId')}>
            {periodesOuvertes.map((p) => (
              <option key={p.id} value={p.id}>
                {p.libelle}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Type" required>
          <Select value={entete.type} onChange={modifierEntete('type')}>
            {TYPES_EVALUATION.map((t) => (
              <option key={t.cle} value={t.cle}>
                {t.libelle}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Intitulé" required className="saisie-notes-large">
          <Input
            value={entete.intitule}
            onChange={modifierEntete('intitule')}
            placeholder="Ex. Interrogation n°3"
            maxLength={200}
          />
        </Field>
        <Field label="Date" required>
          <Input type="date" value={entete.dateEvaluation} onChange={modifierEntete('dateEvaluation')} />
        </Field>
        <Field label="Noté sur" required>
          <Input
            inputMode="decimal"
            value={entete.pointsMax}
            onChange={modifierEntete('pointsMax')}
          />
        </Field>
      </div>

      <div className="saisie-notes-bandeau">
        <span>
          <strong>{saisies.length}</strong> / {eleves.length} cote{eleves.length > 1 ? 's' : ''}{' '}
          saisie{saisies.length > 1 ? 's' : ''}
        </span>
        <span className="saisie-notes-aide">Laissez vide pour un élève non coté.</span>
      </div>

      <DataTable
        columns={colonnes}
        rows={eleves}
        rowKey="id"
        dense
        caption={`Élèves de ${attribution?.classeNom || 'la classe'}`}
        empty={
          <EmptyState compact title="Aucun élève" description="Cette classe n’a aucun élève inscrit." />
        }
      />

      {erreur && <Alert tone="danger">{erreur}</Alert>}

      <div className="saisie-notes-actions">
        <Button variant="secondary" onClick={onAnnuler} disabled={envoi}>
          Annuler
        </Button>
        <Button type="submit" loading={envoi}>
          {saisies.length > 0
            ? `Enregistrer ${saisies.length} cote${saisies.length > 1 ? 's' : ''}`
            : 'Enregistrer les cotes'}
        </Button>
      </div>
    </form>
  );
}

SaisieNotes.propTypes = {
  onEnregistre: PropTypes.func.isRequired,
  onAnnuler: PropTypes.func.isRequired,
};

export default SaisieNotes;
