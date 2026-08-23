export function errorHandler(err, req, res, next) {
  console.error(err);
  if (res.headersSent) {
    return next(err);
  }
  const status = err.status || 500;
  const message = String(err.message || 'Erreur interne du serveur.');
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
