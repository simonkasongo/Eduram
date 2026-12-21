import { useEffect, useState } from 'react';
import { eduramApi, mapEnfant } from '../../../shared/api/eduramApi';
import {
  Alert,
  Button,
  ConfirmDialog,
  EmptyState,
  Field,
  Input,
  LoadingState,
  PageHeader,
  Section,
  useToast,
} from '../../../shared/components/ui';
import { IconParent } from '../../../shared/components/icons/Icons';
import './MesEnfants.css';

const FORMULAIRE_VIDE = { matricule: '', dateNaissance: '' };

function MesEnfants() {
  const [enfants, setEnfants] = useState([]);
  const [formulaire, setFormulaire] = useState(FORMULAIRE_VIDE);
  const [erreur, setErreur] = useState('');
  const toast = useToast();
  const [chargement, setChargement] = useState(true);
  const [envoi, setEnvoi] = useState(false);
  const [aRetirer, setARetirer] = useState(null);
  const [retraitEnCours, setRetraitEnCours] = useState(false);

  const charger = async () => {
    try {
      const rows = await eduramApi.parents.mesEnfants();
      setEnfants(rows.map(mapEnfant));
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

  const rattacher = async (evenement) => {
    evenement.preventDefault();
    setErreur('');
    setEnvoi(true);
    try {
      const enfant = mapEnfant(await eduramApi.parents.rattacher(formulaire));
      setEnfants((precedents) => [...precedents, enfant]);
      setFormulaire(FORMULAIRE_VIDE);
      toast.success(`${enfant.nom} est désormais rattaché à votre compte.`);
    } catch (err) {
      setErreur(err.message);
    } finally {
      setEnvoi(false);
    }
  };

  const detacher = async () => {
    const enfant = aRetirer;
    setErreur('');
    setRetraitEnCours(true);
    try {
      await eduramApi.parents.detacher(enfant.id);
      setEnfants((precedents) => precedents.filter((e) => e.id !== enfant.id));
      toast.success(`${enfant.nom} a été retiré de votre compte.`);
    } catch (err) {
      setErreur(err.message);
    } finally {
      setRetraitEnCours(false);
      setARetirer(null);
    }
  };

  return (
    <div className="mes-enfants-page app-page">
      <PageHeader
        eyebrow="Familles et finances"
        title="Mes enfants"
        subtitle="Rattachez chaque enfant à votre compte pour suivre ses résultats, ses absences et ses frais scolaires."
      />

      {erreur && <Alert tone="danger">{erreur}</Alert>}

      {chargement ? (
        <LoadingState label="Chargement de vos enfants…" variant="cards" count={2} />
      ) : enfants.length === 0 ? (
        <EmptyState
          icon={<IconParent size={28} />}
          title="Aucun enfant rattaché pour le moment"
          description="Saisissez le matricule et la date de naissance de votre enfant dans le formulaire ci-dessous."
        />
      ) : (
        <div className="mes-enfants-liste">
          {enfants.map((enfant) => (
            <article key={enfant.id} className="carte-enfant">
              <div className="carte-enfant-entete">
                <div>
                  <span className="carte-enfant-lien">{enfant.lienParente || 'tuteur'}</span>
                  <h2 className="carte-enfant-nom">{enfant.nom}</h2>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setARetirer(enfant)}>
                  Retirer
                </Button>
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
                <div>
                  <dt>Niveau</dt>
                  <dd>{enfant.niveau || '-'}</dd>
                </div>
                <div>
                  <dt>Statut</dt>
                  <dd>{enfant.statutScolaire || '-'}</dd>
                </div>
              </dl>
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

      <ConfirmDialog
        open={Boolean(aRetirer)}
        tone="danger"
        title={aRetirer ? `Retirer ${aRetirer.nom} de votre compte ?` : ''}
        description="Vous ne verrez plus ses notes, absences ni son état de compte. Vous pourrez le rattacher à nouveau avec son matricule."
        confirmLabel="Retirer"
        loading={retraitEnCours}
        onConfirm={detacher}
        onCancel={() => setARetirer(null)}
      />
    </div>
  );
}

export default MesEnfants;
