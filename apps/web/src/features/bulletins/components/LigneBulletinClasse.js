import PropTypes from 'prop-types';

function formaterNombre(valeur, decimales = 2) {
  if (valeur == null) return '—';
  return Number(valeur).toFixed(decimales);
}

function LigneBulletinClasse({ bulletin, onBasculerPublication, onTelecharger, occupe }) {
  return (
    <tr>
      <td>{bulletin.eleveNom}</td>
      <td>{bulletin.matricule || '—'}</td>
      <td>
        {formaterNombre(bulletin.total)} / {formaterNombre(bulletin.maxima, 0)}
      </td>
      <td>{bulletin.pourcentage == null ? '—' : `${formaterNombre(bulletin.pourcentage, 1)} %`}</td>
      <td>{bulletin.place ? `${bulletin.place} / ${bulletin.effectif}` : '—'}</td>
      <td>{bulletin.mention || '—'}</td>
      <td>
        <span
          className={`bulletin-badge ${bulletin.publie ? 'bulletin-badge-publie' : 'bulletin-badge-brouillon'}`}
        >
          {bulletin.publie ? 'Publié' : 'Non publié'}
        </span>
      </td>
      <td className="bulletin-actions-cellule">
        <button
          type="button"
          className="btn btn-secondary bulletin-bouton-ligne"
          onClick={() => onBasculerPublication(bulletin)}
          disabled={occupe}
        >
          {bulletin.publie ? 'Retirer' : 'Publier'}
        </button>
        <button
          type="button"
          className="btn btn-secondary bulletin-bouton-ligne"
          onClick={() => onTelecharger(bulletin.eleveId)}
          disabled={occupe}
        >
          Imprimer
        </button>
      </td>
    </tr>
  );
}

LigneBulletinClasse.propTypes = {
  bulletin: PropTypes.shape({
    id: PropTypes.number.isRequired,
    eleveId: PropTypes.number,
    eleveNom: PropTypes.string,
    matricule: PropTypes.string,
    total: PropTypes.number,
    maxima: PropTypes.number,
    pourcentage: PropTypes.number,
    place: PropTypes.number,
    effectif: PropTypes.number,
    mention: PropTypes.string,
    publie: PropTypes.bool,
  }).isRequired,
  onBasculerPublication: PropTypes.func.isRequired,
  onTelecharger: PropTypes.func.isRequired,
  occupe: PropTypes.bool,
};

export default LigneBulletinClasse;
