import PropTypes from 'prop-types';
import { DataTable, EmptyState } from '../../../shared/components/ui';
import { libelleTypeEvaluation } from '../../../shared/rbac';
import { IconNotes } from '../../../shared/components/icons/Icons';
import { formaterDate } from '../../../shared/utils/dates';
import { libellePeriode } from '../../../shared/utils/notes';

// Composant purement présentationnel : reçoit ses lignes toutes prêtes via
// props et se contente de les afficher (cf. cours 4 - Propriétés).
function TableauNotes({ lignes, colonneEleve = false, filtresActifs = false }) {
  const colonnes = [
    {
      key: 'date',
      header: 'Date',
      nowrap: true,
      render: (l) => formaterDate(l.dateEvaluation || l.date),
    },
    colonneEleve && { key: 'eleveNom', header: 'Élève' },
    colonneEleve && { key: 'classeNom', header: 'Classe', render: (l) => l.classeNom || '-' },
    { key: 'coursNom', header: 'Matière' },
    {
      key: 'periode',
      header: 'Période',
      nowrap: true,
      render: (l) => libellePeriode(l.periodeType, l.periodeNumero) || '-',
    },
    { key: 'type', header: 'Type', render: (n) => libelleTypeEvaluation(n.type) },
    { key: 'intitule', header: 'Intitulé', primary: true },
    {
      key: 'points',
      header: 'Points',
      align: 'right',
      nowrap: true,
      render: (l) => `${l.pointsObtenus} / ${l.pointsMax}`,
    },
    {
      key: 'pourcentage',
      header: '%',
      align: 'right',
      render: (l) => `${Math.round((l.pointsObtenus / l.pointsMax) * 100)} %`,
    },
  ].filter(Boolean);

  return (
    <DataTable
      mobile="compact"
      columns={colonnes}
      rows={lignes}
      pageSize={25}
      rowKey="id"
      caption="Évaluations"
      empty={
        <EmptyState
          compact
          icon={<IconNotes size={24} />}
          title={filtresActifs ? 'Aucune évaluation pour ces critères' : 'Aucune note enregistrée pour l’instant'}
          description={
            filtresActifs
              ? 'Modifiez ou réinitialisez les filtres.'
              : 'Les évaluations apparaîtront ici dès qu’un enseignant les aura saisies.'
          }
        />
      }
    />
  );
}

TableauNotes.propTypes = {
  lignes: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
      date: PropTypes.string,
      eleveNom: PropTypes.string,
      coursNom: PropTypes.string.isRequired,
      type: PropTypes.string.isRequired,
      intitule: PropTypes.string.isRequired,
      pointsObtenus: PropTypes.number.isRequired,
      pointsMax: PropTypes.number.isRequired,
    })
  ).isRequired,
  colonneEleve: PropTypes.bool,
  filtresActifs: PropTypes.bool,
};

export default TableauNotes;
