import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../app/providers/AuthProvider';
import {
  compterFile,
  estHorsLigne,
  sAbonnerFile,
  synchroniserFile,
} from './fileLocale';
import './BandeauHorsLigne.css';

function BandeauHorsLigne() {
  const { estConnecte } = useAuth();
  const [horsLigne, setHorsLigne] = useState(estHorsLigne());
  const [enAttente, setEnAttente] = useState(compterFile());
  const [message, setMessage] = useState('');
  const [syncEnCours, setSyncEnCours] = useState(false);
  const verrou = useRef(false);

  useEffect(() => {
    const rafraichir = () => {
      setHorsLigne(estHorsLigne());
      setEnAttente(compterFile());
    };

    const pousser = async () => {
      if (!estConnecte || estHorsLigne() || verrou.current || compterFile() === 0) return;
      verrou.current = true;
      setSyncEnCours(true);
      try {
        const resultat = await synchroniserFile();
        if (resultat.ignore) return;
        const ok = (resultat.resultats || []).filter((r) => r.etat === 'traitee').length;
        if (ok > 0) setMessage(`${ok} saisie(s) synchronisée(s).`);
      } catch (err) {
        // Session expirée : la file attend la reconnexion, rien à signaler ici.
        if (err?.status !== 401) {
          setMessage('Synchronisation reportée : le serveur est encore injoignable.');
        }
      } finally {
        verrou.current = false;
        setSyncEnCours(false);
        rafraichir();
      }
    };

    const onOnline = () => {
      setHorsLigne(false);
      pousser();
    };
    const onOffline = () => {
      setHorsLigne(true);
      setMessage('');
    };

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    const desabonner = sAbonnerFile(() => {
      rafraichir();
      pousser();
    });
    pousser();

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      desabonner();
    };
  }, [estConnecte]);

  if (!horsLigne && enAttente === 0 && !message) return null;

  const libelle = horsLigne
    ? enAttente > 0
      ? `Hors ligne - ${enAttente} saisie(s) conservée(s) sur cet appareil.`
      : 'Hors ligne - les saisies de notes et de présences seront enregistrées ici.'
    : syncEnCours
      ? `Synchronisation de ${enAttente} saisie(s)…`
      : message || `${enAttente} saisie(s) en attente de synchronisation.`;

  return (
    <div
      className={`bandeau-hors-ligne ${horsLigne ? 'bandeau-hors-ligne-offline' : 'bandeau-hors-ligne-sync'}`}
      role="status"
    >
      {libelle}
    </div>
  );
}

export default BandeauHorsLigne;
