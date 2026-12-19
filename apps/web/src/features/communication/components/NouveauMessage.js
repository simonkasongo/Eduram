import { useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { eduramApi } from '../../../shared/api/eduramApi';
import { LIBELLES_ROLES } from '../../../shared/rbac';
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
import './NouveauMessage.css';

const MAX_PROPOSITIONS = 200;

const sansAccents = (texte) =>
  String(texte || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/**
 * Écrit un message à une personne de l'établissement. L'annuaire ne propose
 * que les personnes autorisées pour le rôle de l'utilisateur.
 */
function NouveauMessage({ reponse = null, onEnvoye, onAnnuler }) {
  const [annuaire, setAnnuaire] = useState(null);
  const [erreurChargement, setErreurChargement] = useState('');
  const [recherche, setRecherche] = useState('');
  const [destinataireId, setDestinataireId] = useState(
    reponse ? String(reponse.destinataireId) : ''
  );
  const [objet, setObjet] = useState(
    reponse ? (/^re\s*:/i.test(reponse.objet) ? reponse.objet : `RE : ${reponse.objet}`) : ''
  );
  const [contenu, setContenu] = useState('');
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);

  useEffect(() => {
    let annule = false;
    eduramApi.communication
      .destinataires()
      .then((liste) => {
        if (!annule) setAnnuaire(liste);
      })
      .catch((err) => {
        if (!annule) setErreurChargement(err.message);
      });
    return () => {
      annule = true;
    };
  }, []);

  const filtres = useMemo(() => {
    if (!annuaire) return [];
    const terme = sansAccents(recherche.trim());
    const liste = terme
      ? annuaire.filter((p) =>
          sansAccents(`${p.nom} ${LIBELLES_ROLES[p.role] || p.role}`).includes(terme)
        )
      : annuaire;
    return liste.slice(0, MAX_PROPOSITIONS);
  }, [annuaire, recherche]);

  // Le destinataire choisi reste sélectionnable même s'il sort du filtre.
  const choisi = annuaire?.find((p) => String(p.id) === destinataireId);
  const options = choisi && !filtres.includes(choisi) ? [choisi, ...filtres] : filtres;
  const groupes = options.reduce((acc, p) => {
    (acc[p.role] = acc[p.role] || []).push(p);
    return acc;
  }, {});

  const envoyer = async (evenement) => {
    evenement.preventDefault();
    setErreur('');
    if (!destinataireId) return setErreur('Choisissez le destinataire.');
    if (!objet.trim()) return setErreur('Indiquez l’objet du message.');
    if (!contenu.trim()) return setErreur('Écrivez votre message.');

    setEnvoi(true);
    try {
      await eduramApi.communication.envoyerMessage({
        destinataireId: Number(destinataireId),
        objet: objet.trim(),
        contenu: contenu.trim(),
      });
      onEnvoye({ destinataire: choisi?.nom || reponse?.destinataireNom || '' });
    } catch (err) {
      setErreur(err.message);
    } finally {
      setEnvoi(false);
    }
  };

  if (erreurChargement) return <Alert tone="danger">{erreurChargement}</Alert>;
  if (!annuaire) return <LoadingState label="Chargement des destinataires…" />;
  if (annuaire.length === 0) {
    return (
      <EmptyState
        compact
        title="Aucun destinataire"
        description="Personne de votre établissement ne peut recevoir vos messages pour l’instant."
      />
    );
  }

  const reponseImpossible = reponse && !choisi;

  return (
    <form className="nouveau-message" onSubmit={envoyer} noValidate>
      {reponseImpossible ? (
        <Alert tone="warning">
          Vous ne pouvez pas répondre directement à {reponse.destinataireNom || 'cette personne'}.
        </Alert>
      ) : (
        <div className="nouveau-message-destinataire">
          {!reponse && (
            <Field label="Rechercher" hint={`${annuaire.length} destinataire${annuaire.length > 1 ? 's' : ''} possibles.`}>
              <Input
                type="search"
                value={recherche}
                onChange={(e) => setRecherche(e.target.value)}
                placeholder="Nom ou fonction"
              />
            </Field>
          )}
          <Field label="Destinataire" required>
            <Select
              value={destinataireId}
              onChange={(e) => setDestinataireId(e.target.value)}
              disabled={Boolean(reponse)}
            >
              <option value="">
                {filtres.length === 0 ? 'Aucun résultat' : 'Choisir…'}
              </option>
              {Object.entries(groupes).map(([role, personnes]) => (
                <optgroup key={role} label={LIBELLES_ROLES[role] || role}>
                  {personnes.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nom}
                    </option>
                  ))}
                </optgroup>
              ))}
            </Select>
          </Field>
        </div>
      )}

      <Field label="Objet" required>
        <Input value={objet} onChange={(e) => setObjet(e.target.value)} maxLength={200} />
      </Field>
      <Field label="Message" required>
        <Textarea
          value={contenu}
          onChange={(e) => setContenu(e.target.value)}
          rows={6}
          maxLength={5000}
        />
      </Field>

      {erreur && <Alert tone="danger">{erreur}</Alert>}

      <div className="nouveau-message-actions">
        <Button variant="secondary" onClick={onAnnuler} disabled={envoi}>
          Annuler
        </Button>
        <Button type="submit" loading={envoi} disabled={reponseImpossible}>
          Envoyer
        </Button>
      </div>
    </form>
  );
}

NouveauMessage.propTypes = {
  reponse: PropTypes.shape({
    destinataireId: PropTypes.number.isRequired,
    destinataireNom: PropTypes.string,
    objet: PropTypes.string.isRequired,
  }),
  onEnvoye: PropTypes.func.isRequired,
  onAnnuler: PropTypes.func.isRequired,
};

export default NouveauMessage;
