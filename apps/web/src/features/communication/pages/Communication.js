import { useEffect, useState } from 'react';
import { useAuth } from '../../../app/providers/AuthProvider';
import {
  eduramApi,
  mapAnnonce,
  mapMessage,
  mapNotification,
} from '../../../shared/api/eduramApi';
import { PERMISSIONS, roleAPermission } from '../../../shared/rbac';
import { compterNonLues } from '../../../shared/utils/communication';
import CarteAnnonce from '../components/CarteAnnonce';
import CarteMessage from '../components/CarteMessage';
import CarteNotification from '../components/CarteNotification';
import NouveauMessage from '../components/NouveauMessage';
import {
  Alert,
  Button,
  Modal,
  PageHeader,
  PageSkeleton,
  useToast,
} from '../../../shared/components/ui';
import './Communication.css';

function Communication() {
  const { utilisateur } = useAuth();
  const [annonces, setAnnonces] = useState([]);
  const [messages, setMessages] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [erreur, setErreur] = useState('');
  const [chargement, setChargement] = useState(true);
  // null : fermé ; {} : nouveau message ; { destinataireId, objet… } : réponse.
  const [redaction, setRedaction] = useState(null);
  const [version, setVersion] = useState(0);
  const toast = useToast();
  const peutEcrire = roleAPermission(utilisateur.role, PERMISSIONS.COMMUNICATION_WRITE);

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
  }, [version]);

  const terminerEnvoi = ({ destinataire }) => {
    setRedaction(null);
    toast.success(destinataire ? `Message envoyé à ${destinataire}.` : 'Message envoyé.');
    setVersion((v) => v + 1);
  };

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
      <PageHeader
        eyebrow="Communication"
        title="Annonces & messages"
        subtitle={(() => {
          const n = compterNonLues(notifications);
          return n === 0
            ? 'Aucune notification non lue.'
            : `${n} notification${n > 1 ? 's' : ''} non lue${n > 1 ? 's' : ''}.`;
        })()}
        actions={peutEcrire && <Button onClick={() => setRedaction({})}>Nouveau message</Button>}
      />

      {peutEcrire && (
        <Modal
          open={Boolean(redaction)}
          onClose={() => setRedaction(null)}
          title={redaction?.destinataireId ? 'Répondre' : 'Nouveau message'}
          description={
            redaction?.destinataireId ? `À ${redaction.destinataireNom}` : undefined
          }
        >
          {redaction && (
            <NouveauMessage
              reponse={redaction.destinataireId ? redaction : null}
              onAnnuler={() => setRedaction(null)}
              onEnvoye={terminerEnvoi}
            />
          )}
        </Modal>
      )}

      <section className="app-section">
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
              libelleExpediteur={
                message.expediteurId === utilisateur.id ? 'Vous' : message.expediteurNom || 'Expéditeur'
              }
              libelleDestinataire={
                message.destinataireId === utilisateur.id
                  ? 'vous'
                  : message.destinataireNom || message.destinataireRole || 'Destinataire'
              }
              action={
                peutEcrire &&
                message.expediteurId !== utilisateur.id && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      setRedaction({
                        destinataireId: message.expediteurId,
                        destinataireNom: message.expediteurNom,
                        objet: message.objet,
                      })
                    }
                  >
                    Répondre
                  </Button>
                )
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
