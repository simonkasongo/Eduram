import { useEffect, useState } from 'react';
import { useAuth } from '../../../app/providers/AuthProvider';
import { eduramApi, mapDevoir } from '../../../shared/api/eduramApi';
import { ROLES } from '../../../shared/rbac';
import DevoirCard from '../components/DevoirCard';
import { Alert, PageSkeleton } from '../../../shared/components/ui';
import './Devoirs.css';

function Devoirs() {
  const { utilisateur } = useAuth();
  const [devoirs, setDevoirs] = useState([]);
  const [erreur, setErreur] = useState('');
  const [chargement, setChargement] = useState(true);

  useEffect(() => {
    let annule = false;
    eduramApi.devoirs
      .lister()
      .then((rows) => {
        if (!annule) setDevoirs(rows.map(mapDevoir));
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

  const titre =
    utilisateur.role === ROLES.ENSEIGNANT
      ? 'Devoirs de mes classes'
      : utilisateur.role === ROLES.ELEVE
        ? 'Mes devoirs'
        : utilisateur.role === ROLES.PARENT
          ? 'Devoirs de mes enfants'
          : 'Devoirs de l’établissement';

  if (chargement) return <PageSkeleton label="Chargement des devoirs…" variant="list" />;
  if (erreur) {
    return (
      <div className="app-page">
        <Alert tone="danger">{erreur}</Alert>
      </div>
    );
  }

  return (
    <div className="devoirs-page app-page">
      <header className="app-page-header">
        <p className="app-page-eyebrow">Devoirs</p>
        <h1 className="devoirs-titre">{titre}</h1>
        <p className="devoirs-sous-titre">{devoirs.length} devoir(s) pour votre espace.</p>
      </header>
      {devoirs.length === 0 ? (
        <p className="app-empty">Aucun devoir pour le moment.</p>
      ) : (
        <div className="devoirs-liste">
          {devoirs.map((devoir) => (
            <DevoirCard key={devoir.id} devoir={devoir} />
          ))}
        </div>
      )}
    </div>
  );
}

export default Devoirs;
