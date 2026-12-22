import PropTypes from 'prop-types';
import { Badge, DataTable, EmptyState } from '../../../shared/components/ui';
import { IconPresence } from '../../../shared/components/icons/Icons';
import { formaterDate } from '../../../shared/utils/dates';
import { libellesStatutPresence, tonsStatutPresence } from '../../../shared/utils/presences';

function TableauPresences({ lignes, colonneEleve = true, filtre = false }) {
  const colonnes = [
    {
      key: 'date',
      header: 'Date',
      nowrap: true,
      primary: !colonneEleve,
      render: (l) => formaterDate(l.datePresence || l.date),
    },
    colonneEleve && { key: 'eleveNom', header: 'Élève', primary: true },
    {
      key: 'statut',
      header: 'Statut',
      render: (l) => (
        <Badge tone={tonsStatutPresence[l.statut] || 'neutral'}>
          {libellesStatutPresence[l.statut] || l.statut}
        </Badge>
      ),
    },
    { key: 'justificatif', header: 'Justificatif', render: (l) => l.justificatif || '-' },
  ].filter(Boolean);

  return (
    <DataTable
      columns={colonnes}
      rows={lignes}
      pageSize={25}
      mobile="compact"
      rowKey="id"
      caption="Présences"
      empty={
        <EmptyState
          compact
          icon={<IconPresence size={24} />}
          title={
            filtre
              ? 'Aucune présence pour ces filtres'
              : 'Aucune présence enregistrée pour l’instant'
          }
          description={
            filtre
              ? 'Modifiez ou réinitialisez les filtres.'
              : 'Les appels saisis par les enseignants apparaîtront ici.'
          }
        />
      }
    />
  );
}

TableauPresences.propTypes = {
  lignes: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
      date: PropTypes.string,
      datePresence: PropTypes.oneOfType([PropTypes.string, PropTypes.instanceOf(Date)]),
      eleveNom: PropTypes.string,
      statut: PropTypes.string.isRequired,
      justificatif: PropTypes.string,
    })
  ).isRequired,
  colonneEleve: PropTypes.bool,
  filtre: PropTypes.bool,
};

export default TableauPresences;
