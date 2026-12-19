import {
  apiFetch,
  apiFetchTexte,
  enregistrerToken,
  obtenirToken,
  EVENEMENT_SESSION_EXPIREE,
  MESSAGES_ERREUR,
} from './client';

function reponse(status, corps) {
  const texte = typeof corps === 'string' ? corps : JSON.stringify(corps);
  return Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    text: () => Promise.resolve(texte),
  });
}

describe('client API', () => {
  let ecouteur;

  beforeEach(() => {
    window.localStorage.clear();
    global.fetch = jest.fn();
    ecouteur = jest.fn();
    window.addEventListener(EVENEMENT_SESSION_EXPIREE, ecouteur);
  });

  afterEach(() => {
    window.removeEventListener(EVENEMENT_SESSION_EXPIREE, ecouteur);
    delete global.fetch;
  });

  test('un 401 avec jeton signale la session expirée et efface le jeton', async () => {
    enregistrerToken('ancien');
    global.fetch.mockReturnValue(reponse(401, { message: 'Jeton invalide ou expiré.' }));

    await expect(apiFetch('/notes')).rejects.toMatchObject({
      status: 401,
      message: MESSAGES_ERREUR.sessionExpiree,
    });
    expect(ecouteur).toHaveBeenCalledTimes(1);
    expect(obtenirToken()).toBeNull();
  });

  test('un 401 au login garde le message du serveur sans fermer de session', async () => {
    global.fetch.mockReturnValue(reponse(401, { message: 'Identifiants incorrects.' }));

    await expect(apiFetch('/auth/login', { method: 'POST' })).rejects.toMatchObject({
      status: 401,
      message: 'Identifiants incorrects.',
    });
    expect(ecouteur).not.toHaveBeenCalled();
  });

  test('ne jette pas un jeton plus récent posé par un autre onglet', async () => {
    enregistrerToken('ancien');
    global.fetch.mockImplementation(() => {
      enregistrerToken('nouveau');
      return reponse(401, {});
    });

    await expect(apiFetch('/notes')).rejects.toMatchObject({ status: 401 });
    expect(obtenirToken()).toBe('nouveau');
  });

  test('une coupure réseau donne un message compréhensible (statut 0)', async () => {
    global.fetch.mockRejectedValue(new TypeError('Failed to fetch'));

    const erreur = await apiFetch('/notes').catch((e) => e);
    expect(erreur.status).toBe(0);
    expect(erreur.message).toBe(MESSAGES_ERREUR.serveurInjoignable);
    expect(erreur.message).not.toMatch(/npm|port/);
  });

  test('une erreur 500 masque le détail technique hors développement', async () => {
    global.fetch.mockReturnValue(
      reponse(500, { message: 'relation "eleves" does not exist' })
    );

    const erreur = await apiFetch('/notes').catch((e) => e);
    expect(erreur.status).toBe(500);
    expect(erreur.message).toBe(MESSAGES_ERREUR.erreurServeur);
  });

  test('une page HTML de proxy est traduite en serveur injoignable', async () => {
    global.fetch.mockReturnValue(reponse(504, '<!DOCTYPE html><html>Gateway</html>'));

    await expect(apiFetch('/notes')).rejects.toMatchObject({
      message: MESSAGES_ERREUR.serveurInjoignable,
    });
  });

  test('un 403 garde le message métier du serveur, sinon un message par défaut', async () => {
    global.fetch.mockReturnValueOnce(reponse(403, { message: 'Ce reçu ne vous concerne pas.' }));
    await expect(apiFetch('/finances')).rejects.toThrow('Ce reçu ne vous concerne pas.');

    global.fetch.mockReturnValueOnce(reponse(403, {}));
    await expect(apiFetch('/finances')).rejects.toThrow(MESSAGES_ERREUR.accesRefuse);
  });

  test('apiFetchTexte applique les mêmes règles', async () => {
    enregistrerToken('ancien');
    global.fetch.mockReturnValue(reponse(401, ''));

    await expect(apiFetchTexte('/bulletins/1/document')).rejects.toMatchObject({ status: 401 });
    expect(ecouteur).toHaveBeenCalledTimes(1);
  });
});
