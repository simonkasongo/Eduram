import { traduireErreurContrainte } from '../db/erreursContraintes.js';

export function errorHandler(err, req, res, next) {
  console.error(err);
  if (res.headersSent) {
    return next(err);
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ message: 'Le fichier envoyé est trop volumineux (3 Mo au plus).' });
  }
  // Une contrainte de la base a refusé l'écriture : c'est une erreur de saisie, pas une panne.
  const contrainte = err.status ? null : traduireErreurContrainte(err);
  const status = err.status || contrainte?.status || 500;
  const message = String(contrainte?.message || err.message || 'Erreur interne du serveur.');
  try {
    return res.status(status).json({
      message,
      ...(process.env.NODE_ENV === 'development' && {
        stack: err.stack ? String(err.stack) : undefined,
      }),
    });
  } catch {
    return res.status(status).type('text').send(message);
  }
}
