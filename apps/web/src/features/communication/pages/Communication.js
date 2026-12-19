import { useEffect, useState } from 'react';
import { useAuth } from '../../../app/providers/AuthProvider';
import {
  eduramApi,
  mapAnnonce,
  mapMessage,
  mapNotification,
} from '../../../shared/api/eduramApi';
import { compterNonLues } from '../../../shared/utils/communication';
import CarteAnnonce from '../components/CarteAnnonce';
import CarteMessage from '../components/CarteMessage';
import CarteNotification from '../components/CarteNotification';
import { Alert, PageSkeleton } from '../../../shared/components/ui';
import './Communication.css';

function Communication() {
  const { utilisateur } = useAuth();
  const [annonces, setAnnonces] = useState([]);
  const [messages, setMessages] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [erreur, setErreur] = useState('');
  const [chargement, setChargement] = useState(true);

  useEffect(() => {
    let annule = false;
    Promise.all([
      eduramApi.communication.annonces(),
      eduramApi.communication.messages(),
      eduramApi.communication.notifications(),
    ])
      .then(([a, m, n]) => {
        if (annule) return;
        setAnnonces(a.map(mapAnnonce));
        setMessages(m.map(mapMessage));
        setNotifications(n.map(mapNotification));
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

  if (chargement) return <PageSkeleton label="Chargement de la communication…" variant="list" />;
  if (erreur) {
    return (
      <div className="app-page">
        <Alert tone="danger">{erreur}</Alert>
      </div>
    );
  }

  return (
    <div className="communication-page app-page">
      <header className="app-page-header">
        <p className="app-page-eyebrow">Communication</p>
        <h1 className="communication-titre">Annonces & messages</h1>
        <p className="communication-sous-titre">
          {compterNonLues(notifications)} notification(s) non lue(s) pour{' '}
          {utilisateur.email}.
        </p>
      </header>

      <section className="app-section" style={{ marginTop: 32, paddingTop: 0, borderTop: 'none' }}>
        <h2 className="app-section-title">Annonces</h2>
        {annonces.length === 0 ? (
          <p className="app-empty">Aucune annonce.</p>
        ) : (
          annonces.map((annonce) => (
            <CarteAnnonce
              key={annonce.id}
              annonce={annonce}
              auteurNom={annonce.auteurNom || 'Administration'}
            />
          ))
        )}
      </section>

      <section className="app-section">
        <h2 className="app-section-title">Messages</h2>
        {messages.length === 0 ? (
          <p className="app-empty">Aucun message.</p>
        ) : (
          messages.map((message) => (
            <CarteMessage
              key={message.id}
              objet={message.objet}
              contenu={message.contenu}
              dateEnvoi={String(message.dateEnvoi || new Date().toISOString())}
              libelleExpediteur={message.expediteurNom || 'Expéditeur'}
              libelleDestinataire={
                message.destinataireNom || message.destinataireRole || 'Destinataire'
              }
            />
          ))
        )}
      </section>

      <section className="app-section">
        <h2 className="app-section-title">Notifications</h2>
        {notifications.length === 0 ? (
          <p className="app-empty">Aucune notification.</p>
        ) : (
          notifications.map((notification) => (
            <CarteNotification
              key={notification.id}
              notification={{
                ...notification,
                id: String(notification.id),
                dateCreation: String(notification.dateCreation || ''),
              }}
              onMarquerLu={() => {}}
            />
          ))
        )}
      </section>
    </div>
  );
}

export default Communication;
