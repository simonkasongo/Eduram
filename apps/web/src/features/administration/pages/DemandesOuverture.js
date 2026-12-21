import { useCallback, useEffect, useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import { eduramApi, mapDemandeOuverture } from '../../../shared/api/eduramApi';
import {
  STATUTS_DEMANDE_OUVERTURE,
  libelleFonctionResponsable,
  libelleStatutLegal,
  libelleTypeEtablissement,
} from '../../../shared/rbac';
import {
  Alert,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Field,
  Modal,
  PageHeader,
  PageSkeleton,
  Tabs,
  Textarea,
  tabPanelProps,
  useToast,
} from '../../../shared/components/ui';
import { IconEcole } from '../../../shared/components/icons/Icons';
import { formaterDate } from '../../../shared/utils/dates';
import './DemandesOuverture.css';

const TONS_STATUT = { en_attente: 'warning', validee: 'success', refusee: 'danger' };

function Ligne({ libelle, children }) {
  if (!children) return null;
  return (
    <div className="demande-ligne">
      <dt>{libelle}</dt>
      <dd>{children}</dd>
    </div>
  );
}

Ligne.propTypes = { libelle: PropTypes.string.isRequired, children: PropTypes.node };

function CarteDemande({ demande, onValider, onRefuser }) {
  const { etablissement: e, responsable: r } = demande;
  const enAttente = demande.statut === 'en_attente';
  return (
    <Card
      className="demande-carte"
      title={
        <span className="demande-titre">
          {e.nom} <span className="demande-sigle">{e.sigle}</span>
        </span>
      }
      subtitle={`${demande.reference} · reçue le ${formaterDate(demande.dateDemande, 'long')}`}
      actions={
        <Badge tone={TONS_STATUT[demande.statut]}>{STATUTS_DEMANDE_OUVERTURE[demande.statut]}</Badge>
      }
      footer={
        enAttente ? (
          <div className="demande-actions">
            <Button variant="secondary" onClick={() => onRefuser(demande)}>
              Refuser
            </Button>
            <Button onClick={() => onValider(demande)}>Valider et ouvrir l’espace</Button>
          </div>
        ) : null
      }
    >
      <div className="demande-colonnes">
        <section>
          <h3 className="demande-rubrique">Établissement</h3>
          <dl>
            <Ligne libelle="Type">
              {libelleTypeEtablissement(e.type)} · {libelleStatutLegal(e.statutLegal)}
            </Ligne>
            <Ligne libelle="Agrément">
              <span className="demande-agrement">{e.numeroMinistere}</span>
            </Ligne>
            <Ligne libelle="Localisation">
              {[e.adresse, e.commune, e.ville, e.province].filter(Boolean).join(', ')}
            </Ligne>
            <Ligne libelle="Élèves">{e.effectif ? e.effectif.toLocaleString('fr-FR') : null}</Ligne>
            <Ligne libelle="Contact">{[e.telephone, e.email].filter(Boolean).join(' · ')}</Ligne>
          </dl>
        </section>
        <section>
          <h3 className="demande-rubrique">Responsable</h3>
          <dl>
            <Ligne libelle="Nom">{r.nom}</Ligne>
            <Ligne libelle="Fonction">{libelleFonctionResponsable(r.fonction)}</Ligne>
            <Ligne libelle="Téléphone">
              <a href={`tel:${r.telephone.replace(/\s/g, '')}`}>{r.telephone}</a>
            </Ligne>
            <Ligne libelle="E-mail">
              <a href={`mailto:${r.email}`}>{r.email}</a>
            </Ligne>
          </dl>
        </section>
      </div>
      {demande.message && <p className="demande-message">« {demande.message} »</p>}
      {!enAttente && (
        <p className="demande-traitement">
          {demande.statut === 'validee' ? 'Validée' : 'Refusée'} le{' '}
          {formaterDate(demande.dateTraitement, 'long')}
          {demande.traitePar ? ` par ${demande.traitePar}` : ''}
          {demande.motifRefus ? ` - motif : ${demande.motifRefus}` : ''}
        </p>
      )}
    </Card>
  );
}

CarteDemande.propTypes = {
  demande: PropTypes.object.isRequired,
  onValider: PropTypes.func.isRequired,
  onRefuser: PropTypes.func.isRequired,
};

/**
 * Examen des demandes d'ouverture par l'équipe Eduram : vérifier l'agrément
 * et joindre le responsable avant de valider.
 */
function DemandesOuverture() {
  const [demandes, setDemandes] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState('');
  const [onglet, setOnglet] = useState('en_attente');
  const [aValider, setAValider] = useState(null);
  const [aRefuser, setARefuser] = useState(null);
  const [motif, setMotif] = useState('');
  const [enCours, setEnCours] = useState(false);
  const [acces, setAcces] = useState(null);
  const toast = useToast();

  const charger = useCallback(async () => {
    setErreur('');
    try {
      const lignes = await eduramApi.ouverture.lister();
      setDemandes(lignes.map(mapDemandeOuverture));
    } catch (err) {
      setErreur(err.message);
    } finally {
      setChargement(false);
    }
  }, []);

  useEffect(() => {
    charger();
  }, [charger]);

  const enAttente = useMemo(() => demandes.filter((d) => d.statut === 'en_attente'), [demandes]);
  const traitees = useMemo(() => demandes.filter((d) => d.statut !== 'en_attente'), [demandes]);
  const affichees = onglet === 'en_attente' ? enAttente : traitees;

  const valider = async () => {
    setEnCours(true);
    try {
      const resultat = await eduramApi.ouverture.valider(aValider.id);
      setAcces({ ...resultat, demande: aValider });
      setAValider(null);
      await charger();
    } catch (err) {
      toast.error(err.message, { title: 'Validation impossible' });
      setAValider(null);
    } finally {
      setEnCours(false);
    }
  };

  const refuser = async (e) => {
    e.preventDefault();
    setEnCours(true);
    try {
      await eduramApi.ouverture.refuser(aRefuser.id, motif);
      toast.success(`Demande ${aRefuser.reference} refusée.`);
      setARefuser(null);
      setMotif('');
      await charger();
    } catch (err) {
      toast.error(err.message, { title: 'Refus impossible' });
    } finally {
      setEnCours(false);
    }
  };

  if (chargement) return <PageSkeleton />;

  return (
    <div className="app-page demandes-ouverture">
      <PageHeader
        eyebrow="Administration de la plateforme"
        title="Demandes d’ouverture"
        subtitle="Vérifiez le numéro d’agrément et joignez le responsable avant d’ouvrir un espace."
      />

      {erreur && <Alert tone="danger">{erreur}</Alert>}

      <Tabs
        idPrefix="demandes"
        label="Statut des demandes"
        value={onglet}
        onChange={setOnglet}
        tabs={[
          { id: 'en_attente', label: 'À examiner', count: enAttente.length },
          { id: 'traitees', label: 'Traitées', count: traitees.length },
        ]}
      />

      <div {...tabPanelProps('demandes', onglet)} className="demandes-liste">
        {affichees.length === 0 ? (
          <EmptyState
            icon={<IconEcole size={24} />}
            title={onglet === 'en_attente' ? 'Aucune demande à examiner' : 'Aucune demande traitée'}
            description={
              onglet === 'en_attente'
                ? 'Les nouvelles demandes déposées depuis le site apparaîtront ici.'
                : 'Les demandes validées ou refusées sont conservées ici.'
            }
          />
        ) : (
          affichees.map((d) => (
            <CarteDemande key={d.id} demande={d} onValider={setAValider} onRefuser={setARefuser} />
          ))
        )}
      </div>

      <ConfirmDialog
        open={Boolean(aValider)}
        title="Ouvrir l’espace de cet établissement ?"
        description={
          aValider && (
            <>
              L’espace de <strong>{aValider.etablissement.nom}</strong> sera créé, avec un compte
              administrateur pour {aValider.responsable.nom}. Ses identifiants provisoires lui
              seront envoyés par SMS et par e-mail.
            </>
          )
        }
        confirmLabel="Valider et ouvrir"
        loading={enCours}
        onConfirm={valider}
        onCancel={() => setAValider(null)}
      />

      <Modal
        open={Boolean(aRefuser)}
        onClose={() => {
          setARefuser(null);
          setMotif('');
        }}
        title="Refuser la demande"
        description={aRefuser ? `${aRefuser.etablissement.nom} · ${aRefuser.reference}` : null}
        footer={
          <>
            <Button variant="secondary" onClick={() => setARefuser(null)}>
              Annuler
            </Button>
            <Button variant="danger" type="submit" form="form-refus" loading={enCours}>
              Refuser la demande
            </Button>
          </>
        }
      >
        <form id="form-refus" onSubmit={refuser}>
          <Field label="Motif du refus" hint="Il sera communiqué au demandeur." required>
            <Textarea
              rows={4}
              value={motif}
              onChange={(e) => setMotif(e.target.value)}
              placeholder="Ex. numéro d’agrément introuvable, merci de joindre l’arrêté."
              required
            />
          </Field>
        </form>
      </Modal>

      <Modal
        open={Boolean(acces)}
        onClose={() => setAcces(null)}
        title="Espace ouvert"
        description={acces?.demande.etablissement.nom}
        footer={<Button onClick={() => setAcces(null)}>Terminer</Button>}
      >
        {acces && (
          <div className="demande-acces">
            <p>
              Les identifiants ont été envoyés à {acces.demande.responsable.nom} par SMS et par
              e-mail. Ils restent affichés ici une seule fois, en cas de remise en main propre.
            </p>
            <dl>
              <Ligne libelle="Identifiant">
                <code>{acces.identifiant}</code>
              </Ligne>
              <Ligne libelle="Mot de passe provisoire">
                <code>{acces.motDePasseTemporaire}</code>
              </Ligne>
            </dl>
            <p className="demande-acces-note">
              Le mot de passe devra être changé à la première connexion.
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}

export default DemandesOuverture;
