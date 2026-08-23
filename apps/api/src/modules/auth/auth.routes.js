import { Router } from 'express';
import {
  authentifier as login,
  obtenirProfil,
  changerMotDePasse,
} from './auth.service.js';
import { authentifier } from '../../middleware/auth.js';
import { inscrireEcole } from './registerEcole.service.js';

const router = Router();

router.post('/login', async (req, res, next) => {
  try {
    const { identifiant, email, motDePasse } = req.body || {};
    // `email` reste accepté pour ne pas casser les clients déjà déployés.
    const saisie = identifiant || email;
    if (!saisie || !motDePasse) {
      return res
        .status(400)
        .json({ message: 'Identifiant (e-mail ou téléphone) et mot de passe requis.' });
    }
    const resultat = await login(saisie, motDePasse);
    if (!resultat.succes) {
      return res.status(401).json({ message: resultat.erreur });
    }
    return res.json({
      token: resultat.token,
      utilisateur: resultat.utilisateur,
    });
  } catch (err) {
    return next(err);
  }
});

/** Inscription publique réservée aux établissements (gratuit). */
router.post('/register-ecole', async (req, res, next) => {
  try {
    const resultat = await inscrireEcole(req.body || {});
    if (!resultat.succes) {
      return res.status(400).json({ message: resultat.erreur });
    }
    return res.status(201).json({
      message: 'École inscrite avec succès. Bienvenue sur Eduram.',
      token: resultat.token,
      utilisateur: resultat.utilisateur,
      etablissementId: resultat.etablissementId,
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', authentifier, async (req, res, next) => {
  try {
    const profil = await obtenirProfil(req.utilisateur.id);
    if (!profil) {
      return res.status(404).json({ message: 'Utilisateur introuvable.' });
    }
    return res.json(profil);
  } catch (err) {
    return next(err);
  }
});

router.post('/mot-de-passe', authentifier, async (req, res, next) => {
  try {
    const { motDePasseActuel, nouveauMotDePasse } = req.body || {};
    const resultat = await changerMotDePasse(
      req.utilisateur.id,
      motDePasseActuel,
      nouveauMotDePasse
    );
    if (!resultat.succes) {
      return res.status(400).json({ message: resultat.erreur });
    }
    return res.json({ message: 'Mot de passe mis à jour.' });
  } catch (err) {
    return next(err);
  }
});

export default router;
