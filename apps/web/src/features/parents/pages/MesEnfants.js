import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useEnfant } from '../../../app/providers/EnfantProvider';
import { eduramApi, mapEnfant } from '../../../shared/api/eduramApi';
import {
  Alert,
  Badge,
  Button,
  EmptyState,
  Field,
  Input,
  LoadingState,
  Modal,
  PageHeader,
  Section,
  Textarea,
  useToast,
} from '../../../shared/components/ui';
import { IconParent } from '../../../shared/components/icons/Icons';
import { formaterDate } from '../../../shared/utils/dates';
import './MesEnfants.css';

const FORMULAIRE_VIDE = { matricule: '', dateNaissance: '' };

/** Accueil du parent : il choisit l'enfant dont il veut consulter les modules. */
function MesEnfants() {
  const { enfant: choisi, enfants, erreur: erreurListe, choisir, recharger } = useEnfant();
  const navigate = useNavigate();
  const { state } = useLocation();
  const toast = useToast();
  const [formulaire, setFormulaire] = useState(FORMULAIRE_VIDE);
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [aRetirer, setARetirer] = useState(null);
  const [motif, setMotif] = useState('');
  const [erreurRetrait, setErreurRetrait] = useState('');
  const [demandeEnCours, setDemandeEnCours] = useState(false);

  useEffect(() => {
    recharger();
  }, [recharger]);

  const consulter = (enfant) => {
    choisir(enfant);
    // La page demandée avant le choix (lien d'une notification, favori), sinon l'accueil.
    const depuis = state?.depuis;
    navigate(depuis?.pathname ? `${depuis.pathname}${depuis.search || ''}` : '/tableau-de-bord');
  };

  const rattacher = async (evenement) => {
    evenement.preventDefault();
    setErreur('');
    setEnvoi(true);
    try {
      const enfant = mapEnfant(await eduramApi.parents.rattacher(formulaire));
      await recharger();
      setFormulaire(FORMULAIRE_VIDE);
      toast.success(`${enfant.nom} est désormais rattaché à votre compte.`);
    } catch (err) {
      setErreur(err.message);
    } finally {
      setEnvoi(false);
    }
  };

  const ouvrirRetrait = (enfant) => {
    setMotif('');
    setErreurRetrait('');
    setARetirer(enfant);
  };

  const demanderRetrait = async () => {
    setErreurRetrait('');
    setDemandeEnCours(true);
    try {
      await eduramApi.parents.demanderRetrait({
        eleveId: aRetirer.id,
        motif: motif.trim() || undefined,
      });
      await recharger();
      toast.success('Demande envoyée. L’administration vous répondra dans l’application.');
      setARetirer(null);
    } catch (err) {
      setErreurRetrait(err.message);
    } finally {
      setDemandeEnCours(false);
    }
  };

  return (
    <div className="mes-enfants-page app-page">
      <PageHeader
        eyebrow="Espace parent"
        title="Mes enfants"
        subtitle={
          enfants?.length
            ? 'Choisissez l’enfant dont vous voulez consulter les notes, l’agenda, les absences et les frais.'
            : 'Rattachez chaque enfant à votre compte pour suivre sa scolarité.'
        }
      />

      {(erreur || erreurListe) && <Alert tone="danger">{erreur || erreurListe}</Alert>}

      {!enfants ? (
        !erreurListe && <LoadingState label="Chargement de vos enfants…" variant="cards" count={2} />
      ) : enfants.length === 0 ? (
        <EmptyState
          icon={<IconParent size={28} />}
          title="Aucun enfant rattaché pour le moment"
          description="Saisissez le matricule et la date de naissance de votre enfant dans le formulaire ci-dessous."
        />
      ) : (
        <div className="mes-enfants-liste">
          {enfants.map((enfant) => (
            <article
              key={enfant.id}
              className={`carte-enfant${choisi?.id === enfant.id ? ' carte-enfant-choisi' : ''}`}
            >
              <div className="carte-enfant-entete">
                <div>
                  <span className="carte-enfant-lien">{enfant.lienParente || 'tuteur'}</span>
                  <h2 className="carte-enfant-nom">
                    <button type="button" className="carte-enfant-ouvrir" onClick={() => consulter(enfant)}>
                      {enfant.nom}
                    </button>
                  </h2>
                </div>
                <span className="carte-enfant-fleche" aria-hidden="true">
                  →
                </span>
              </div>
              <dl className="carte-enfant-infos">
                <div>
                  <dt>Matricule</dt>
                  <dd>{enfant.matricule}</dd>
                </div>
                <div>
                  <dt>Classe</dt>
                  <dd>{enfant.classeNom || 'Non affecté'}</dd>
                </div>
              </dl>
              <div className="carte-enfant-pied">
                {enfant.retraitDemandeLe ? (
                  <Badge tone="warning">
                    Retrait demandé le {formaterDate(enfant.retraitDemandeLe)}, en attente de l’école
                  </Badge>
                ) : (
                  <Button variant="ghost" size="sm" onClick={() => ouvrirRetrait(enfant)}>
                    Demander le retrait
                  </Button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <Section
        title="Rattacher un enfant"
        description="Le matricule figure sur le bulletin, la carte d’élève et la fiche remise par l’école ; la date de naissance confirme que l’enfant est bien le vôtre."
      >
        <form className="mes-enfants-formulaire" onSubmit={rattacher}>
          <Field label="Matricule de l’élève" required>
            <Input
              type="text"
              value={formulaire.matricule}
              onChange={(evenement) =>
                setFormulaire({ ...formulaire, matricule: evenement.target.value })
              }
              placeholder="Ex. ELV-2024-0187"
              autoComplete="off"
            />
          </Field>
          <Field label="Date de naissance" required>
            <Input
              type="date"
              value={formulaire.dateNaissance}
              onChange={(evenement) =>
                setFormulaire({ ...formulaire, dateNaissance: evenement.target.value })
              }
            />
          </Field>
          <Button type="submit" loading={envoi}>
            {envoi ? 'Rattachement…' : 'Rattacher cet enfant'}
          </Button>
        </form>
      </Section>

      <Modal
        open={Boolean(aRetirer)}
        onClose={demandeEnCours ? () => {} : () => setARetirer(null)}
        size="sm"
        title={aRetirer ? `Demander le retrait de ${aRetirer.nom} ?` : ''}
        description="L’administration de l’école examinera votre demande. L’enfant reste sur votre compte jusqu’à son accord."
        footer={
          <>
            <Button variant="secondary" onClick={() => setARetirer(null)} disabled={demandeEnCours}>
              Annuler
            </Button>
            <Button onClick={demanderRetrait} loading={demandeEnCours}>
              Envoyer la demande
            </Button>
          </>
        }
      >
        {erreurRetrait && <Alert tone="danger">{erreurRetrait}</Alert>}
        <Field label="Motif (facultatif)">
          <Textarea
            rows={3}
            maxLength={500}
            value={motif}
            onChange={(e) => setMotif(e.target.value)}
          />
        </Field>
      </Modal>
    </div>
  );
}

export default MesEnfants;
