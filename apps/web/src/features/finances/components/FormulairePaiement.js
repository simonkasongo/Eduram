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
import { Alert, Button, Field, Input, Select } from '../../../shared/components/ui';
import { formaterDate } from '../../../shared/utils/dates';
import './FormulairePaiement.css';

const saisieVide = (devise) => ({
  montant: '',
  devise,
  methode: 'especes',
  operateur: '',
  numeroPayeur: '',
  reference: '',
});

/**
 * Encaissement d'une facture au guichet. Le tuteur paie souvent en francs
 * congolais une facture libellée en dollars : la contre-valeur imputée est
 * affichée avant validation.
 */
function FormulairePaiement({ facture, taux = null, operateurs = [], onPayer }) {
  const [saisie, setSaisie] = useState(() => saisieVide(facture.devise));
  const [erreur, setErreur] = useState('');
  const [envoi, setEnvoi] = useState(false);

  const tauxCourant = Number(taux?.taux) || TAUX_USD_CDF_PAR_DEFAUT;
  const conversion = saisie.devise !== facture.devise;
  const definitionMethode = METHODES_PAIEMENT.find((m) => m.cle === saisie.methode);

  const choixOperateurs = useMemo(() => {
    if (saisie.methode === 'mobile_money') {
      return operateurs
        .filter((o) => o.actif !== false)
        .filter((o) => !o.devises?.length || o.devises.includes(saisie.devise));
    }
    return definitionMethode?.exigeOperateur ? BANQUES_RDC : [];
  }, [operateurs, saisie.methode, saisie.devise, definitionMethode]);

  const montantSaisi = Number(String(saisie.montant).replace(',', '.')) || 0;
  const montantImpute = conversion
    ? convertir(montantSaisi, saisie.devise, facture.devise, tauxCourant)
    : montantSaisi;
  const soldeDansDeviseSaisie = conversion
    ? convertir(facture.solde, facture.devise, saisie.devise, tauxCourant)
    : facture.solde;

  const modifier = (champ) => (evenement) => {
    const valeur = evenement.target.value;
    setSaisie((precedent) => ({
      ...precedent,
      [champ]: valeur,
      ...(champ === 'methode' || champ === 'devise' ? { operateur: '' } : null),
    }));
  };

  const gererEnvoi = async (evenement) => {
    evenement.preventDefault();
    setErreur('');

    if (montantSaisi <= 0) return setErreur('Indiquez un montant strictement positif.');
    if (montantImpute > facture.solde) {
      return setErreur(
        `Le montant dépasse le reste à payer (${formaterMontant(facture.solde, facture.devise)}).`
      );
    }
    if (definitionMethode?.exigeOperateur && !saisie.operateur) {
      return setErreur(
        saisie.methode === 'mobile_money' ? 'Choisissez l’opérateur.' : 'Choisissez la banque.'
      );
    }

    setEnvoi(true);
    try {
      await onPayer({
        factureId: facture.id,
        montant: montantSaisi,
        devise: saisie.devise,
        methode: saisie.methode,
        operateur: saisie.operateur || undefined,
        numeroPayeur: saisie.numeroPayeur.trim() || undefined,
        reference: saisie.reference.trim() || undefined,
      });
      setSaisie(saisieVide(facture.devise));
    } catch (err) {
      setErreur(err.message);
    } finally {
      setEnvoi(false);
    }
  };

  return (
    <form className="formulaire-paiement" onSubmit={gererEnvoi} noValidate>
      <p className="formulaire-paiement-titre">Nouvel encaissement</p>
      <div className="formulaire-paiement-grille">
        <Field label="Montant" required>
          <Input
            inputMode="decimal"
            value={saisie.montant}
            onChange={modifier('montant')}
          />
        </Field>
        <Field label="Devise">
          <Select value={saisie.devise} onChange={modifier('devise')}>
            {Object.values(DEVISES).map((devise) => (
              <option key={devise} value={devise}>
                {devise} — {LIBELLES_DEVISES[devise]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Méthode">
          <Select value={saisie.methode} onChange={modifier('methode')}>
            {METHODES_PAIEMENT.map((methode) => (
              <option key={methode.cle} value={methode.cle}>
                {methode.libelle}
              </option>
            ))}
          </Select>
        </Field>
        {definitionMethode?.exigeOperateur && (
          <Field label={saisie.methode === 'mobile_money' ? 'Opérateur' : 'Banque'} required>
            <Select value={saisie.operateur} onChange={modifier('operateur')}>
              <option value="">À choisir</option>
              {choixOperateurs.map((choix) => (
                <option key={choix.cle} value={choix.cle}>
                  {choix.libelle}
                </option>
              ))}
            </Select>
          </Field>
        )}
        {saisie.methode === 'mobile_money' && (
          <Field label="Numéro du payeur" required>
            <Input
              type="tel"
              autoComplete="off"
              value={saisie.numeroPayeur}
              onChange={modifier('numeroPayeur')}
              placeholder="0810000000"
            />
          </Field>
        )}
        <Field label="Référence" hint="Facultatif : numéro de transaction ou de bordereau.">
          <Input value={saisie.reference} onChange={modifier('reference')} />
        </Field>
      </div>

      <p className="formulaire-paiement-note">
        Reste à payer : <strong>{formaterMontant(facture.solde, facture.devise)}</strong>
        {conversion && ` (soit ${formaterMontant(soldeDansDeviseSaisie, saisie.devise)})`}.
        {conversion && montantSaisi > 0 && (
          <>
            {' '}
            Imputé à la facture : <strong>{formaterMontant(montantImpute, facture.devise)}</strong>.
          </>
        )}
        {conversion && (
          <>
            {' '}
            Taux appliqué : 1 {DEVISES.USD} = {tauxCourant.toLocaleString('fr-FR')} FC
            {taux?.valeurIndicative
              ? ' (valeur indicative : l’école n’a pas encore saisi son taux).'
              : `, en vigueur depuis le ${formaterDate(taux?.dateEffet, 'long')}.`}
          </>
        )}
      </p>

      {erreur && <Alert tone="danger">{erreur}</Alert>}

      <div className="formulaire-paiement-actions">
        <Button type="submit" variant="accent" loading={envoi}>
          Encaisser{montantSaisi > 0 ? ` ${formaterMontant(montantSaisi, saisie.devise)}` : ''}
        </Button>
      </div>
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
  onPayer: PropTypes.func.isRequired,
};

export default FormulairePaiement;
