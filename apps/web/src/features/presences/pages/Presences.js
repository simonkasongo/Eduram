import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../../app/providers/AuthProvider';
import { eduramApi, mapPresence } from '../../../shared/api/eduramApi';
import { calculerTauxPresence, compterParStatut } from '../../../shared/utils/presences';
import TableauPresences from '../components/TableauPresences';
import './Presences.css';
import { Alert, PageSkeleton } from '../../../shared/components/ui';

function Presences() {
  const { utilisateur } = useAuth();
  const [presences, setPresences] = useState([]);
  const [erreur, setErreur] = useState('');
  const [chargement, setChargement] = useState(true);

  useEffect(() => {
    let annule = false;
    eduramApi.presences
      .lister()
      .then((rows) => {
        if (!annule) setPresences(rows.map(mapPresence));
      })
      .catch((err) => {
        if (!annule) setErreur(err.message);
      })
      .finally(() => {
        if (!annule) setChargement(false);
      });
    return () => {
      annule = true;
    };
  }, []);

  const taux = useMemo(() => calculerTauxPresence(presences), [presences]);
  const compteurs = useMemo(() => compterParStatut(presences), [presences]);

  if (chargement) return <PageSkeleton label="Chargement des présences…" variant="table" />;
  if (erreur) {
    return (
      <div className="app-page">
        <Alert tone="danger">{erreur}</Alert>
      </div>
    );
  }

  return (
    <div className="presences-page app-page">
      <header className="app-page-header">
        <p className="app-page-eyebrow">Présences</p>
        <h1 className="presences-titre">Suivi d&apos;assiduité</h1>
        <p className="presences-sous-titre">
          Taux de présence {taux}% ({compteurs.present || 0} présents,{' '}
          {compteurs.absent || 0} absents) - rôle {utilisateur.role}.
        </p>
      </header>
      <TableauPresences lignes={presences} />
    </div>
  );
}

export default Presences;
