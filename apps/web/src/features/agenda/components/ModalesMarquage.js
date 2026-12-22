import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import {
  CATEGORIES_EVENEMENT,
  PUBLICS_EVENEMENT,
  libelleCategorieEvenement,
  libellePublicEvenement,
} from '../../../shared/rbac';
import {
  Alert,
  Button,
  ConfirmDialog,
  Field,
  Input,
  Modal,
  Select,
  Textarea,
} from '../../../shared/components/ui';
import { periodeEvenement } from '../marquages';

const formeEvenement = PropTypes.shape({
  id: PropTypes.number,
  titre: PropTypes.string,
  message: PropTypes.string,
  categorie: PropTypes.string,
  dateDebut: PropTypes.string,
  dateFin: PropTypes.string,
  publicCible: PropTypes.string,
  classeId: PropTypes.number,
  classeNom: PropTypes.string,
  auteur: PropTypes.string,
});

/** Détail d'une date importante : titre, période, public et message. */
export function ModaleDetailMarquage({ evenement, peutModifier, onFermer, onModifier, onSupprimer }) {
  const [confirmation, setConfirmation] = useState(false);
  if (!evenement) return null;
  const publicLibelle =
    evenement.publicCible === 'classe' && evenement.classeNom
      ? `Classe ${evenement.classeNom}`
      : libellePublicEvenement(evenement.publicCible);

  return (
    <>
      <Modal
        open
        onClose={onFermer}
        title={evenement.titre}
        description={periodeEvenement(evenement)}
        footer={
          peutModifier ? (
            <>
              <Button variant="ghost" onClick={() => setConfirmation(true)}>
                Supprimer
              </Button>
              <Button variant="secondary" onClick={() => onModifier(evenement)}>
                Modifier
              </Button>
              <Button onClick={onFermer}>Fermer</Button>
            </>
          ) : (
            <Button onClick={onFermer}>Fermer</Button>
          )
        }
      >
        <div className="marquage-detail">
          <div className="marquage-detail-etiquettes">
            <span className={`marquage-etiquette marquage-${evenement.categorie}`}>
              {libelleCategorieEvenement(evenement.categorie)}
            </span>
            <span className="marquage-public">{publicLibelle}</span>
          </div>
          {evenement.message ? (
            <p className="marquage-detail-message">{evenement.message}</p>
          ) : (
            <p className="marquage-detail-vide">Aucune précision n’a été ajoutée.</p>
          )}
          {evenement.auteur && <p className="marquage-detail-auteur">Ajoutée par {evenement.auteur}</p>}
        </div>
      </Modal>
      <ConfirmDialog
        open={confirmation}
        tone="danger"
        title="Supprimer cette date ?"
        description={`« ${evenement.titre} » disparaîtra de l’agenda de tous les utilisateurs.`}
        confirmLabel="Supprimer"
        onCancel={() => setConfirmation(false)}
        onConfirm={() => {
          setConfirmation(false);
          onSupprimer(evenement);
        }}
      />
    </>
  );
}

ModaleDetailMarquage.propTypes = {
  evenement: formeEvenement,
  peutModifier: PropTypes.bool,
  onFermer: PropTypes.func.isRequired,
  onModifier: PropTypes.func.isRequired,
  onSupprimer: PropTypes.func.isRequired,
};

const VIDE = {
  titre: '',
  categorie: 'evenement',
  dateDebut: '',
  dateFin: '',
  publicCible: 'tous',
  classeId: '',
  message: '',
};

/** Création ou modification d'une date importante. */
export function ModaleFormulaireMarquage({ ouvert, evenement, dateParDefaut, classes, onFermer, onEnregistrer }) {
  const [form, setForm] = useState(VIDE);
  const [erreur, setErreur] = useState('');
  const [enCours, setEnCours] = useState(false);

  useEffect(() => {
    if (!ouvert) return;
    setErreur('');
    setForm(
      evenement
        ? {
            titre: evenement.titre,
            categorie: evenement.categorie,
            dateDebut: evenement.dateDebut,
            dateFin: evenement.dateFin,
            publicCible: evenement.publicCible,
            classeId: evenement.classeId ? String(evenement.classeId) : '',
            message: evenement.message,
          }
        : { ...VIDE, dateDebut: dateParDefaut, dateFin: dateParDefaut }
    );
  }, [ouvert, evenement, dateParDefaut]);

  const changer = (champ) => (e) => {
    const valeur = e.target.value;
    setForm((f) => {
      const suivant = { ...f, [champ]: valeur };
      if (champ === 'dateDebut' && (!f.dateFin || f.dateFin < valeur)) suivant.dateFin = valeur;
      return suivant;
    });
  };

  const envoyer = async (e) => {
    e.preventDefault();
    setEnCours(true);
    setErreur('');
    try {
      await onEnregistrer({
        ...form,
        classeId: form.publicCible === 'classe' ? Number(form.classeId) || null : null,
      });
    } catch (err) {
      setErreur(err.message);
    } finally {
      setEnCours(false);
    }
  };

  return (
    <Modal
      open={ouvert}
      onClose={onFermer}
      title={evenement ? 'Modifier la date' : 'Marquer une date importante'}
      description="Elle apparaît en couleur dans l’agenda ; un clic affiche le message."
      size="md"
      footer={
        <>
          <Button variant="secondary" onClick={onFermer}>
            Annuler
          </Button>
          <Button type="submit" form="form-marquage" loading={enCours}>
            Enregistrer
          </Button>
        </>
      }
    >
      <form id="form-marquage" className="marquage-formulaire" onSubmit={envoyer}>
        {erreur && <Alert tone="danger">{erreur}</Alert>}
        <Field label="Titre" required>
          <Input
            value={form.titre}
            onChange={changer('titre')}
            maxLength={150}
            placeholder="Ex. Congé de Noël, réunion des parents…"
            required
          />
        </Field>
        <div className="marquage-formulaire-ligne">
          <Field label="Catégorie" required>
            <Select value={form.categorie} onChange={changer('categorie')}>
              {CATEGORIES_EVENEMENT.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Concerne" required>
            <Select value={form.publicCible} onChange={changer('publicCible')}>
              {PUBLICS_EVENEMENT.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        {form.publicCible === 'classe' && (
          <Field label="Classe" required>
            <Select value={form.classeId} onChange={changer('classeId')} required>
              <option value="">Choisir…</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nom}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <div className="marquage-formulaire-ligne">
          <Field label="Du" required>
            <Input type="date" value={form.dateDebut} onChange={changer('dateDebut')} required />
          </Field>
          <Field label="Au" hint="Même jour pour une seule date.">
            <Input type="date" value={form.dateFin} min={form.dateDebut} onChange={changer('dateFin')} />
          </Field>
        </div>
        <Field label="Message explicatif" hint="Affiché quand on clique sur la date.">
          <Textarea
            rows={4}
            maxLength={2000}
            value={form.message}
            onChange={changer('message')}
            placeholder="Horaires, consignes, personnes concernées…"
          />
        </Field>
      </form>
    </Modal>
  );
}

ModaleFormulaireMarquage.propTypes = {
  ouvert: PropTypes.bool.isRequired,
  evenement: formeEvenement,
  dateParDefaut: PropTypes.string,
  classes: PropTypes.arrayOf(PropTypes.shape({ id: PropTypes.number, nom: PropTypes.string }))
    .isRequired,
  onFermer: PropTypes.func.isRequired,
  onEnregistrer: PropTypes.func.isRequired,
};
