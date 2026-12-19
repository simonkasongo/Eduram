import { useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { eduramApi } from '../../../shared/api/eduramApi';
import { STATUTS_PRESENCE_APPEL } from '../../../shared/rbac';
import {
  Alert,
  Badge,
  Button,
  DataTable,
  EmptyState,
  Field,
  Input,
  LoadingState,
  Select,
} from '../../../shared/components/ui';
import { dateDuJourIso } from '../../../shared/utils/dates';
import './FeuilleAppel.css';

/**
 * Appel d'une classe pour une journée. Tout le monde est « présent » par
 * défaut : on ne touche qu'aux exceptions. Un appel déjà fait ce jour-là est
 * rechargé pour être corrigé.
 */
function FeuilleAppel({ onEnregistre, onAnnuler }) {
  const [contexte, setContexte] = useState(null);
  const [erreurChargement, setErreurChargement] = useState('');
  const [classeId, setClasseId] = useState('');
  const [date, setDate] = useState(dateDuJourIso);
  const [statuts, setStatuts] = useState({});
  const [motifs, setMotifs] = useState({});
  const [justifiees, setJustifiees] = useState({});
  const [dejaFait, setDejaFait] = useState(false);
  const [chargementAppel, setChargementAppel] = useState(false);
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);

  useEffect(() => {
    let annule = false;
    eduramApi.presences
      .contexteSaisie()
      .then((donnees) => {
        if (annule) return;
        setContexte(donnees);
        // La classe dont on est titulaire d'abord.
        const premiere = donnees.classes.find((c) => c.titulaire) || donnees.classes[0];
        if (premiere) setClasseId(String(premiere.id));
      })
      .catch((err) => {
        if (!annule) setErreurChargement(err.message);
      });
    return () => {
      annule = true;
    };
  }, []);

  const eleves = useMemo(
    () => (contexte ? contexte.eleves.filter((e) => String(e.classeId) === classeId) : []),
    [contexte, classeId]
  );

  // Recharge l'appel existant à chaque changement de classe ou de date.
  useEffect(() => {
    if (!classeId || !date) return undefined;
    let annule = false;
    setChargementAppel(true);
    setErreur('');
    eduramApi.presences
      .appelExistant(classeId, date)
      .then((lignes) => {
        if (annule) return;
        const s = {};
        const m = {};
        const j = {};
        lignes.forEach((l) => {
          s[l.eleveId] = l.justifiee ? 'absent' : l.statut;
          m[l.eleveId] = l.justificatif;
          if (l.justifiee) j[l.eleveId] = true;
        });
        setStatuts(s);
        setMotifs(m);
        setJustifiees(j);
        setDejaFait(lignes.length > 0);
      })
      .catch((err) => {
        if (annule) return;
        setStatuts({});
        setMotifs({});
        setJustifiees({});
        setDejaFait(false);
        setErreur(err.message);
      })
      .finally(() => {
        if (!annule) setChargementAppel(false);
      });
    return () => {
      annule = true;
    };
  }, [classeId, date]);

  const statutDe = (eleveId) => statuts[eleveId] || 'present';
  const compteurs = eleves.reduce(
    (acc, e) => ({ ...acc, [statutDe(e.id)]: (acc[statutDe(e.id)] || 0) + 1 }),
    {}
  );

  const marquer = (eleveId, statut) => setStatuts((p) => ({ ...p, [eleveId]: statut }));
  const tousPresents = () =>
    setStatuts(Object.fromEntries(eleves.filter((e) => !justifiees[e.id]).map((e) => [e.id, 'present'])));

  const envoyer = async (evenement) => {
    evenement.preventDefault();
    setErreur('');
    if (!date) return setErreur('Choisissez la date de l’appel.');
    if (date > dateDuJourIso()) return setErreur('L’appel ne peut pas porter sur une date future.');
    if (eleves.length === 0) return setErreur('Cette classe n’a aucun élève.');

    setEnvoi(true);
    try {
      const resultat = await eduramApi.presences.creer({
        classeId: Number(classeId),
        datePresence: date,
        lignes: eleves
          .filter((e) => !justifiees[e.id])
          .map((e) => ({
            eleveId: e.id,
            statut: statutDe(e.id),
            justificatif: statutDe(e.id) === 'present' ? '' : (motifs[e.id] || '').trim(),
          })),
      });
      const classe = contexte.classes.find((c) => String(c.id) === classeId);
      onEnregistre({ ...resultat, classeNom: classe?.nom || '', date, compteurs });
    } catch (err) {
      setErreur(err.message);
    } finally {
      setEnvoi(false);
    }
  };

  if (erreurChargement) return <Alert tone="danger">{erreurChargement}</Alert>;
  if (!contexte) return <LoadingState label="Chargement de vos classes…" />;
  if (contexte.classes.length === 0) {
    return (
      <EmptyState
        compact
        title="Aucune classe"
        description="Vous n’êtes titulaire d’aucune classe et n’y donnez aucun cours cette année."
      />
    );
  }

  const colonnes = [
    { key: 'nom', header: 'Élève', primary: true },
    {
      key: 'statut',
      header: 'Présence',
      render: (e) =>
        justifiees[e.id] ? (
          <Badge tone="info">Absence justifiée</Badge>
        ) : (
          <div className="feuille-appel-choix" role="radiogroup" aria-label={`Présence de ${e.nom}`}>
            {STATUTS_PRESENCE_APPEL.map((s) => (
              <label
                key={s.cle}
                className={`feuille-appel-option feuille-appel-option-${s.cle}${
                  statutDe(e.id) === s.cle ? ' feuille-appel-option-active' : ''
                }`}
              >
                <input
                  type="radio"
                  name={`presence-${e.id}`}
                  value={s.cle}
                  checked={statutDe(e.id) === s.cle}
                  onChange={() => marquer(e.id, s.cle)}
                />
                {s.libelle}
              </label>
            ))}
          </div>
        ),
    },
    {
      key: 'motif',
      header: 'Motif',
      render: (e) =>
        !justifiees[e.id] && statutDe(e.id) !== 'present' ? (
          <Input
            value={motifs[e.id] || ''}
            onChange={(ev) => setMotifs((p) => ({ ...p, [e.id]: ev.target.value }))}
            placeholder="Facultatif"
            maxLength={300}
            aria-label={`Motif pour ${e.nom}`}
          />
        ) : (
          <span className="feuille-appel-vide">—</span>
        ),
    },
  ];

  return (
    <form className="feuille-appel" onSubmit={envoyer} noValidate>
      <div className="feuille-appel-entete">
        <Field label="Classe" required>
          <Select value={classeId} onChange={(e) => setClasseId(e.target.value)}>
            {contexte.classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nom}
                {c.titulaire ? ' (titulaire)' : ''}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Date" required>
          <Input type="date" value={date} max={dateDuJourIso()} onChange={(e) => setDate(e.target.value)} />
        </Field>
      </div>

      {dejaFait && (
        <Alert tone="info">
          L’appel de ce jour a déjà été fait : vos modifications le corrigeront.
        </Alert>
      )}

      <div className="feuille-appel-bandeau">
        <span>
          <strong>{compteurs.present || 0}</strong> présent{(compteurs.present || 0) > 1 ? 's' : ''} ·{' '}
          <strong>{compteurs.retard || 0}</strong> en retard ·{' '}
          <strong>{compteurs.absent || 0}</strong> absent{(compteurs.absent || 0) > 1 ? 's' : ''}
        </span>
        <Button variant="ghost" size="sm" onClick={tousPresents} disabled={chargementAppel}>
          Tous présents
        </Button>
      </div>

      {chargementAppel ? (
        <LoadingState label="Chargement de l’appel…" />
      ) : (
        <DataTable
          columns={colonnes}
          rows={eleves}
          rowKey="id"
          dense
          caption="Élèves de la classe"
          empty={<EmptyState compact title="Aucun élève" description="Cette classe n’a aucun élève inscrit." />}
        />
      )}

      {erreur && <Alert tone="danger">{erreur}</Alert>}

      <div className="feuille-appel-actions">
        <Button variant="secondary" onClick={onAnnuler} disabled={envoi}>
          Annuler
        </Button>
        <Button type="submit" loading={envoi} disabled={chargementAppel}>
          Enregistrer l’appel
        </Button>
      </div>
    </form>
  );
}

FeuilleAppel.propTypes = {
  onEnregistre: PropTypes.func.isRequired,
  onAnnuler: PropTypes.func.isRequired,
};

export default FeuilleAppel;
