import { useMemo, useState } from 'react';
import PropTypes from 'prop-types';
import {
  BANQUES_RDC,
  convertir,
  DEVISES,
  formaterMontant,
  LIBELLES_DEVISES,
  METHODES_PAIEMENT,
  TAUX_USD_CDF_PAR_DEFAUT,
} from '../../../shared/rbac';
import { imprimerRecu } from '../imprimerRecu';
import { Alert } from '../../../shared/components/ui';
import { formaterDate } from '../../../shared/utils/dates';
import './FormulairePaiement.css';

const SAISIE_VIDE = {
  montant: '',
  devise: DEVISES.USD,
  methode: 'mobile_money',
  operateur: '',
  numeroPayeur: '',
  reference: '',
};

/**
 * Encaissement d'un frais : le tuteur paie souvent en francs congolais une
 * facture libellée en dollars, la contre-valeur imputée est donc affichée
 * avant validation.
 */
function FormulairePaiement({
  facture,
  taux = null,
  operateurs = [],
  methodes = METHODES_PAIEMENT,
  onPayer,
}) {
  const [saisie, setSaisie] = useState({ ...SAISIE_VIDE, devise: facture.devise });
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);
  const [paiement, setPaiement] = useState(null);
  const [impression, setImpression] = useState(false);

  const tauxCourant = Number(taux?.taux) || TAUX_USD_CDF_PAR_DEFAUT;
  const conversion = saisie.devise !== facture.devise;

  const definitionMethode = useMemo(
    () => methodes.find((m) => m.cle === saisie.methode),
    [methodes, saisie.methode]
  );

  const choixOperateurs = useMemo(() => {
    if (saisie.methode === 'mobile_money') {
      return operateurs
        .filter((o) => o.actif !== false)
        .filter((o) => !o.devises?.length || o.devises.includes(saisie.devise))
        .map((o) => ({ cle: o.cle, libelle: o.libelle }));
    }
    if (definitionMethode?.exigeOperateur) {
      return BANQUES_RDC.map((b) => ({ cle: b.cle, libelle: b.libelle }));
    }
    return [];
  }, [operateurs, saisie.methode, saisie.devise, definitionMethode]);

  const montantSaisi = Number(saisie.montant) || 0;
  const montantImpute = conversion
    ? convertir(montantSaisi, saisie.devise, facture.devise, tauxCourant)
    : montantSaisi;
  const soldeDansDeviseSaisie = conversion
    ? convertir(facture.solde, facture.devise, saisie.devise, tauxCourant)
    : facture.solde;

  const modifier = (champ, valeur) =>
    setSaisie((precedent) => ({
      ...precedent,
      [champ]: valeur,
      ...(champ === 'methode' ? { operateur: '' } : null),
    }));

  const gererEnvoi = async (evenement) => {
    evenement.preventDefault();
    setErreur('');

    if (montantSaisi <= 0) {
      setErreur('Indiquez un montant strictement positif.');
      return;
    }
    if (montantImpute > facture.solde) {
      setErreur(
        `Le montant dépasse le solde restant (${formaterMontant(facture.solde, facture.devise)}).`
      );
      return;
    }
    if (definitionMethode?.exigeOperateur && !saisie.operateur) {
      setErreur('Choisissez un opérateur.');
      return;
    }

    setEnvoi(true);
    try {
      const enregistre = await onPayer({
        montant: montantSaisi,
        devise: saisie.devise,
        methode: saisie.methode,
        operateur: saisie.operateur || undefined,
        numeroPayeur: saisie.numeroPayeur || undefined,
        reference: saisie.reference || undefined,
      });
      setPaiement(enregistre);
    } catch (err) {
      setErreur(err.message);
    } finally {
      setEnvoi(false);
    }
  };

  const lancerImpression = async () => {
    setErreur('');
    setImpression(true);
    try {
      await imprimerRecu(paiement.id);
    } catch (err) {
      setErreur(err.message);
    } finally {
      setImpression(false);
    }
  };

  if (paiement) {
    return (
      <div className="formulaire-paiement formulaire-paiement-confirme">
        <p className="formulaire-paiement-succes">
          Paiement de {formaterMontant(paiement.montant, paiement.devise)} enregistré — reçu{' '}
          <strong>{paiement.recuNumero}</strong>.
        </p>
        {erreur && <Alert tone="danger">{erreur}</Alert>}
        <div className="formulaire-paiement-ligne">
          <button
            type="button"
            className="btn btn-accent"
            onClick={lancerImpression}
            disabled={impression}
          >
            {impression ? 'Préparation…' : 'Imprimer le reçu'}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setPaiement(null);
              setSaisie({ ...SAISIE_VIDE, devise: facture.devise });
            }}
          >
            Nouvel encaissement
          </button>
        </div>
      </div>
    );
  }

  return (
    <form className="formulaire-paiement" onSubmit={gererEnvoi}>
      <div className="formulaire-paiement-ligne">
        <label className="formulaire-paiement-label">
          Montant
          <input
            type="number"
            step={saisie.devise === DEVISES.CDF ? '1' : '0.01'}
            min="0"
            value={saisie.montant}
            onChange={(evenement) => modifier('montant', evenement.target.value)}
            className="formulaire-paiement-champ formulaire-paiement-champ-court"
            placeholder="0"
          />
        </label>

        <label className="formulaire-paiement-label">
          Devise
          <select
            value={saisie.devise}
            onChange={(evenement) => modifier('devise', evenement.target.value)}
            className="formulaire-paiement-champ"
          >
            {Object.values(DEVISES).map((devise) => (
              <option key={devise} value={devise}>
                {devise} — {LIBELLES_DEVISES[devise]}
              </option>
            ))}
          </select>
        </label>

        <label className="formulaire-paiement-label">
          Méthode
          <select
            value={saisie.methode}
            onChange={(evenement) => modifier('methode', evenement.target.value)}
            className="formulaire-paiement-champ"
          >
            {methodes.map((methode) => (
              <option key={methode.cle} value={methode.cle}>
                {methode.libelle}
              </option>
            ))}
          </select>
        </label>

        {definitionMethode?.exigeOperateur && (
          <label className="formulaire-paiement-label">
            {saisie.methode === 'mobile_money' ? 'Opérateur' : 'Établissement bancaire'}
            <select
              value={saisie.operateur}
              onChange={(evenement) => modifier('operateur', evenement.target.value)}
              className="formulaire-paiement-champ"
            >
              <option value="">À choisir</option>
              {choixOperateurs.map((choix) => (
                <option key={choix.cle} value={choix.cle}>
                  {choix.libelle}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="formulaire-paiement-ligne">
        {saisie.methode === 'mobile_money' && (
          <label className="formulaire-paiement-label">
            Numéro du payeur
            <input
              type="tel"
              value={saisie.numeroPayeur}
              onChange={(evenement) => modifier('numeroPayeur', evenement.target.value)}
              className="formulaire-paiement-champ"
              placeholder="0810000000"
            />
          </label>
        )}

        <label className="formulaire-paiement-label">
          Référence de la transaction
          <input
            type="text"
            value={saisie.reference}
            onChange={(evenement) => modifier('reference', evenement.target.value)}
            className="formulaire-paiement-champ"
            placeholder="Facultatif"
          />
        </label>

        <button type="submit" className="btn btn-primary" disabled={envoi}>
          {envoi ? 'Enregistrement…' : 'Encaisser'}
        </button>
      </div>

      <p className="formulaire-paiement-note">
        Solde restant : {formaterMontant(facture.solde, facture.devise)}
        {conversion && ` (soit ${formaterMontant(soldeDansDeviseSaisie, saisie.devise)})`}.
        {conversion && (
          <>
            {' '}
            Imputé à la facture : <strong>{formaterMontant(montantImpute, facture.devise)}</strong>{' '}
            au taux de 1 {DEVISES.USD} = {tauxCourant.toLocaleString('fr-CD')} FC
            {taux?.valeurIndicative
              ? ' (taux indicatif : l’école n’a pas encore saisi le sien).'
              : `, en vigueur depuis le ${formaterDate(taux?.dateEffet, 'long')}.`}
          </>
        )}
      </p>

      {erreur && <Alert tone="danger">{erreur}</Alert>}
    </form>
  );
}

FormulairePaiement.propTypes = {
  facture: PropTypes.shape({
    id: PropTypes.number.isRequired,
    solde: PropTypes.number.isRequired,
    devise: PropTypes.string.isRequired,
  }).isRequired,
  taux: PropTypes.shape({
    taux: PropTypes.number,
    dateEffet: PropTypes.string,
    valeurIndicative: PropTypes.bool,
  }),
  operateurs: PropTypes.arrayOf(
    PropTypes.shape({
      cle: PropTypes.string.isRequired,
      libelle: PropTypes.string.isRequired,
      devises: PropTypes.arrayOf(PropTypes.string),
      actif: PropTypes.bool,
    })
  ),
  methodes: PropTypes.arrayOf(
    PropTypes.shape({
      cle: PropTypes.string.isRequired,
      libelle: PropTypes.string.isRequired,
      exigeOperateur: PropTypes.bool,
    })
  ),
  onPayer: PropTypes.func.isRequired,
};

export default FormulairePaiement;
