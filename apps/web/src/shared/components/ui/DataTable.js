import { useEffect, useState } from 'react';
import PropTypes from 'prop-types';
import './DataTable.css';

/**
 * Tableau de données ; colonnes numériques alignées à droite (chiffres
 * tabulaires).
 *
 * Sur mobile (< 640 px), chaque ligne devient une carte : la colonne
 * `primary` sert de titre, les autres s'affichent « intitulé : valeur ».
 * `mobile="compact"` range ces valeurs sur deux colonnes, pour les longues listes
 * en lecture seule (`mobileWide` : colonne sur toute la largeur).
 * Avec `mobile="scroll"`, le tableau défile horizontalement à la place.
 *
 * Avec `pageSize`, les lignes sont paginées et un pied indique la plage affichée.
 *
 * columns : [{ key, header, render?(ligne), align?, width?, nowrap?, primary?, mobileLabel?, mobileWide? }]
 */
// Intitulé affiché devant la valeur en mode carte (vide pour le titre et les actions).
function libelleMobile(col) {
  if (col.primary) return '';
  if (col.mobileLabel !== undefined) return col.mobileLabel;
  return typeof col.header === 'string' ? col.header : '';
}

function DataTable({
  columns,
  rows,
  rowKey,
  empty = null,
  caption,
  dense = false,
  onRowClick,
  mobile = 'cards',
  pageSize,
}) {
  const [page, setPage] = useState(1);
  const nbPages = pageSize ? Math.max(1, Math.ceil(rows.length / pageSize)) : 1;

  // Un filtre qui réduit la liste ramène sur une page existante.
  useEffect(() => {
    if (page > nbPages) setPage(nbPages);
  }, [page, nbPages]);

  if (rows.length === 0 && empty) return empty;

  const pageCourante = Math.min(page, nbPages);
  const debut = pageSize ? (pageCourante - 1) * pageSize : 0;
  const visibles = pageSize ? rows.slice(debut, debut + pageSize) : rows;

  const cle = typeof rowKey === 'function' ? rowKey : (ligne) => ligne[rowKey];

  return (
    <div
      className={`ui-table-conteneur ui-table-mobile-${
        mobile === 'compact' ? 'cards ui-table-mobile-compact' : mobile
      }`}
      tabIndex={mobile === 'scroll' ? 0 : undefined}
      role={mobile === 'scroll' ? 'region' : undefined}
      aria-label={mobile === 'scroll' ? caption || 'Tableau' : undefined}
    >
      <table className={`ui-table ${dense ? 'ui-table-dense' : ''}`.trim()}>
        {caption && <caption className="ui-table-legende">{caption}</caption>}
        <thead>
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                scope="col"
                style={col.width ? { width: col.width } : undefined}
                className={`ui-table-align-${col.align || 'left'}`}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {visibles.map((ligne) => (
            <tr
              key={cle(ligne)}
              className={onRowClick ? 'ui-table-ligne-cliquable' : undefined}
              onClick={onRowClick ? () => onRowClick(ligne) : undefined}
            >
              {columns.map((col) => {
                const contenu = col.render ? col.render(ligne) : ligne[col.key];
                return (
                  <td
                    key={col.key}
                    data-label={libelleMobile(col)}
                    className={[
                      `ui-table-align-${col.align || 'left'}`,
                      col.nowrap && 'ui-table-nowrap',
                      contenu === '-' && 'ui-table-cellule-vide',
                      col.mobileWide && 'ui-table-cellule-large',
                      col.primary && 'ui-table-cellule-principale',
                      !libelleMobile(col) && 'ui-table-cellule-sans-libelle',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    {contenu}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {pageSize && rows.length > pageSize && (
        <div className="ui-table-pagination">
          <p className="ui-table-pagination-plage" aria-live="polite">
            {debut + 1}–{Math.min(debut + pageSize, rows.length)} sur {rows.length}
          </p>
          <div className="ui-table-pagination-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setPage(pageCourante - 1)}
              disabled={pageCourante === 1}
            >
              Précédent
            </button>
            <span className="ui-table-pagination-page">
              Page {pageCourante} / {nbPages}
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setPage(pageCourante + 1)}
              disabled={pageCourante === nbPages}
            >
              Suivant
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

DataTable.propTypes = {
  columns: PropTypes.arrayOf(
    PropTypes.shape({
      key: PropTypes.string.isRequired,
      header: PropTypes.node.isRequired,
      render: PropTypes.func,
      align: PropTypes.oneOf(['left', 'right', 'center']),
      width: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
      nowrap: PropTypes.bool,
      primary: PropTypes.bool,
      mobileLabel: PropTypes.string,
      mobileWide: PropTypes.bool,
    })
  ).isRequired,
  rows: PropTypes.arrayOf(PropTypes.object).isRequired,
  rowKey: PropTypes.oneOfType([PropTypes.string, PropTypes.func]).isRequired,
  empty: PropTypes.node,
  caption: PropTypes.string,
  dense: PropTypes.bool,
  onRowClick: PropTypes.func,
  mobile: PropTypes.oneOf(['cards', 'compact', 'scroll']),
  pageSize: PropTypes.number,
};

export default DataTable;
