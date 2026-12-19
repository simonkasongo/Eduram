import PropTypes from 'prop-types';
import './DataTable.css';

/**
 * Tableau de données ; colonnes numériques alignées à droite (chiffres
 * tabulaires).
 *
 * Sur mobile (< 640 px), chaque ligne devient une carte : la colonne
 * `primary` sert de titre, les autres s'affichent « intitulé : valeur ».
 * Avec `mobile="scroll"`, le tableau défile horizontalement à la place.
 *
 * columns : [{ key, header, render?(ligne), align?, width?, nowrap?, primary?, mobileLabel? }]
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
}) {
  if (rows.length === 0 && empty) return empty;

  const cle = typeof rowKey === 'function' ? rowKey : (ligne) => ligne[rowKey];

  return (
    <div
      className={`ui-table-conteneur ui-table-mobile-${mobile}`}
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
          {rows.map((ligne) => (
            <tr
              key={cle(ligne)}
              className={onRowClick ? 'ui-table-ligne-cliquable' : undefined}
              onClick={onRowClick ? () => onRowClick(ligne) : undefined}
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  data-label={libelleMobile(col)}
                  className={[
                    `ui-table-align-${col.align || 'left'}`,
                    col.nowrap && 'ui-table-nowrap',
                    col.primary && 'ui-table-cellule-principale',
                    !libelleMobile(col) && 'ui-table-cellule-sans-libelle',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                >
                  {col.render ? col.render(ligne) : ligne[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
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
    })
  ).isRequired,
  rows: PropTypes.arrayOf(PropTypes.object).isRequired,
  rowKey: PropTypes.oneOfType([PropTypes.string, PropTypes.func]).isRequired,
  empty: PropTypes.node,
  caption: PropTypes.string,
  dense: PropTypes.bool,
  onRowClick: PropTypes.func,
  mobile: PropTypes.oneOf(['cards', 'scroll']),
};

export default DataTable;
