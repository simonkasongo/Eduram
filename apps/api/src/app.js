import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import { getPool, query, utilisePostgres } from './db/pool.js';
import { authentifier } from './middleware/auth.js';
import { errorHandler } from './middleware/errorHandler.js';

import authRoutes from './modules/auth/auth.routes.js';
import etablissementsRoutes from './modules/etablissements/etablissements.routes.js';
import notesRoutes from './modules/notes/notes.routes.js';
import devoirsRoutes from './modules/devoirs/devoirs.routes.js';
import presencesRoutes from './modules/presences/presences.routes.js';
import communicationRoutes from './modules/communication/communication.routes.js';
import financesRoutes from './modules/finances/finances.routes.js';
import usersRoutes from './modules/users/users.routes.js';
import enseignantsRoutes from './modules/enseignants/enseignants.routes.js';
import parentsRoutes from './modules/parents/parents.routes.js';
import absencesRoutes from './modules/absences/absences.routes.js';
import bulletinsRoutes from './modules/bulletins/bulletins.routes.js';
import agendaRoutes from './modules/agenda/agenda.routes.js';
import ressourcesRoutes from './modules/ressources/ressources.routes.js';
import soiRoutes from './modules/soi/soi.routes.js';
import reinscriptionRoutes from './modules/reinscription/reinscription.routes.js';
import configurationRoutes from './modules/configuration/configuration.routes.js';
import notificationsRoutes from './modules/notifications/notifications.routes.js';
import syncRoutes from './modules/sync/sync.routes.js';
import ouvertureRoutes from './modules/ouverture/ouverture.routes.js';

export function createApp() {
  const app = express();

  const origineCors = String(env.corsOrigin || '').replace(/\/+$/, '') || true;
  app.use(cors({ origin: origineCors, credentials: true }));
  // Un justificatif peut porter un fichier de 3 Mo (4 Mo une fois encodé).
  app.use('/api/absences/justifications', authentifier, express.json({ limit: '4.3mb' }));
  app.use(express.json());

  app.get('/api/health', async (req, res) => {
    try {
      if (utilisePostgres()) {
        await query('SELECT 1');
      } else {
        await getPool();
      }
      res.json({
        status: 'ok',
        service: 'eduram-api',
        database: utilisePostgres() ? 'postgres' : env.dbName,
      });
    } catch (err) {
      res.status(503).json({ status: 'error', message: err.message });
    }
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/etablissements', etablissementsRoutes);
  app.use('/api/users', usersRoutes);
  app.use('/api/enseignants', enseignantsRoutes);
  app.use('/api/notes', notesRoutes);
  app.use('/api/devoirs', devoirsRoutes);
  app.use('/api/presences', presencesRoutes);
  app.use('/api/communication', communicationRoutes);
  app.use('/api/finances', financesRoutes);
  app.use('/api/parents', parentsRoutes);
  app.use('/api/absences', absencesRoutes);
  app.use('/api/bulletins', bulletinsRoutes);
  app.use('/api/agenda', agendaRoutes);
  app.use('/api/ressources', ressourcesRoutes);
  app.use('/api/soi', soiRoutes);
  app.use('/api/reinscription', reinscriptionRoutes);
  app.use('/api/configuration', configurationRoutes);
  app.use('/api/notifications', notificationsRoutes);
  app.use('/api/sync', syncRoutes);
  app.use('/api/ouverture', ouvertureRoutes);

  app.use(errorHandler);
  return app;
}
