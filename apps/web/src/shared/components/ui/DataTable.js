import PropTypes from 'prop-types';
import './DataTable.css';

/**
 * Tableau de données. Défile horizontalement sur petit écran au lieu de
 * déborder ; colonnes numériques alignées à droite (chiffres tabulaires).
 *
 * columns : [{ key, header, render?(ligne), align?: 'left'|'right'|'center', width?, nowrap? }]
 */
function DataTable({ columns, rows, rowKey, empty = null, caption, dense = false, onRowClick }) {
  if (rows.length === 0 && empty) return empty;

  const cle = typeof rowKey === 'function' ? rowKey : (ligne) => ligne[rowKey];

  return (
    <div className="ui-table-conteneur" tabIndex={0} role="region" aria-label={caption || 'Tableau'}>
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
                  className={[
                    `ui-table-align-${col.align || 'left'}`,
                    col.nowrap && 'ui-table-nowrap',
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
    })
  ).isRequired,
  rows: PropTypes.arrayOf(PropTypes.object).isRequired,
  rowKey: PropTypes.oneOfType([PropTypes.string, PropTypes.func]).isRequired,
  empty: PropTypes.node,
  caption: PropTypes.string,
  dense: PropTypes.bool,
  onRowClick: PropTypes.func,
};

export default DataTable;
