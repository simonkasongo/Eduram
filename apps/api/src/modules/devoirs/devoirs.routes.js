import { Router } from 'express';
import { query } from '../../db/pool.js';
import { authentifier, exigerPermissions } from '../../middleware/auth.js';
import { PERMISSIONS, ROLES, estTypeDevoir } from '@eduram/shared';
import { attributionsAutorisees } from '../notes/saisieNotes.js';
import { notifierDevoirPublie } from '../../services/notificationsSortantes.js';
import { ajouterSemestres } from '../../services/semestres.js';

const router = Router();
router.use(authentifier);

/* Colonnes d'un devoir, avec de quoi le filtrer côté écran : année scolaire,
   période qui contient l'échéance (hors sessions d'examen). */
const COLONNES_DEVOIR = `d.*, c.Nom AS CoursNom, cl.Nom AS ClasseNom, a.AnneeScolaireId,
       an.Libelle AS AnneeLibelle, p.Id AS PeriodeId, p.Type AS PeriodeType, p.Numero AS PeriodeNumero`;
const JOINTURES_DEVOIR = `JOIN dbo.AttributionCours a ON a.Id = d.AttributionCoursId
           JOIN dbo.Cours c ON c.Id = a.CoursId
           JOIN dbo.Classe cl ON cl.Id = a.ClasseId
           LEFT JOIN dbo.AnneeScolaire an ON an.Id = a.AnneeScolaireId
           LEFT JOIN dbo.Periode p ON p.AnneeScolaireId = a.AnneeScolaireId
             AND p.Type <> N'examen'
             AND d.DateLimite BETWEEN p.DateDebut AND p.DateFin`;

router.get(
  '/',
  exigerPermissions(PERMISSIONS.DEVOIRS_READ, PERMISSIONS.DEVOIRS_READ_OWN, PERMISSIONS.DEVOIRS_WRITE),
  async (req, res, next) => {
    try {
      let result;
      if (req.utilisateur.role === ROLES.ENSEIGNANT) {
        result = await query(
          `SELECT ${COLONNES_DEVOIR}
           FROM dbo.Devoir d
           ${JOINTURES_DEVOIR}
           WHERE a.EnseignantId = ?
           ORDER BY d.DateLimite DESC`,
          [req.utilisateur.id]
        );
      } else if (req.utilisateur.role === ROLES.ELEVE) {
        result = await query(
          `SELECT ${COLONNES_DEVOIR}, pe.UtilisateurId AS EleveId, s.Statut AS StatutSoumission
           FROM dbo.Devoir d
           ${JOINTURES_DEVOIR}
           JOIN dbo.ProfilEleve pe ON pe.ClasseActuelleId = cl.Id
           LEFT JOIN dbo.SoumissionDevoir s ON s.DevoirId = d.Id AND s.EleveId = pe.UtilisateurId
           WHERE pe.UtilisateurId = ?
           ORDER BY d.DateLimite DESC`,
          [req.utilisateur.id]
        );
      } else if (req.utilisateur.role === ROLES.PARENT) {
        result = await query(
          `SELECT ${COLONNES_DEVOIR}, pe.UtilisateurId AS EleveId, s.Statut AS StatutSoumission,
                  ue.Prenom AS ElevePrenom, ue.Nom AS EleveNom
           FROM dbo.Devoir d
           ${JOINTURES_DEVOIR}
           JOIN dbo.ProfilEleve pe ON pe.ClasseActuelleId = cl.Id
           JOIN dbo.Utilisateur ue ON ue.Id = pe.UtilisateurId
           JOIN dbo.ParentEleve lien ON lien.EleveId = pe.UtilisateurId
           LEFT JOIN dbo.SoumissionDevoir s ON s.DevoirId = d.Id AND s.EleveId = pe.UtilisateurId
           WHERE lien.ParentId = ?
           ORDER BY d.DateLimite DESC`,
          [req.utilisateur.id]
        );
      } else {
        result = await query(
          `SELECT ${COLONNES_DEVOIR}
           FROM dbo.Devoir d
           ${JOINTURES_DEVOIR}
           WHERE cl.EtablissementId = ?
           ORDER BY d.DateLimite DESC`,
          [req.utilisateur.etablissementId]
        );
      }
      return res.json(await ajouterSemestres(result.recordset));
    } catch (err) {
      return next(err);
    }
  }
);

/** Cours pour lesquels l'utilisateur peut donner un devoir. */
router.get('/saisie', exigerPermissions(PERMISSIONS.DEVOIRS_WRITE), async (req, res, next) => {
  try {
    const attributions = await attributionsAutorisees(req.utilisateur);
    return res.json({
      attributions: attributions.map((a) => ({
        id: a.Id,
        classeId: a.ClasseId,
        classeNom: a.ClasseNom,
        coursNom: a.CoursNom,
      })),
    });
  } catch (err) {
    return next(err);
  }
});

function jourValide(texte) {
  const jour = String(texte || '').slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(jour) && !Number.isNaN(new Date(`${jour}T00:00:00`).getTime())
    ? jour
    : null;
}

router.post('/', exigerPermissions(PERMISSIONS.DEVOIRS_WRITE), async (req, res, next) => {
  try {
    const { attributionCoursId, titre, description, type = 'devoir', dateLimite, noteSur } =
      req.body || {};

    const attribution = (await attributionsAutorisees(req.utilisateur)).find(
      (a) => a.Id === Number(attributionCoursId)
    );
    if (!attribution) {
      return res.status(403).json({ message: 'Ce cours ne vous est pas attribué cette année.' });
    }

    const intitule = String(titre || '').trim();
    if (!intitule) return res.status(400).json({ message: 'Indiquez le titre du devoir.' });
    if (intitule.length > 200) {
      return res.status(400).json({ message: 'Titre trop long (200 caractères au plus).' });
    }
    const consignes = String(description || '').trim();
    if (consignes.length > 5000) {
      return res.status(400).json({ message: 'Consignes trop longues (5 000 caractères au plus).' });
    }
    if (!estTypeDevoir(type)) return res.status(400).json({ message: 'Type de devoir inconnu.' });

    const limite = jourValide(dateLimite);
    if (!limite) return res.status(400).json({ message: 'Date limite invalide.' });
    const aujourdhui = new Date();
    const jourCourant = `${aujourdhui.getFullYear()}-${String(aujourdhui.getMonth() + 1).padStart(2, '0')}-${String(aujourdhui.getDate()).padStart(2, '0')}`;
    if (limite < jourCourant) {
      return res.status(400).json({ message: 'La date limite est déjà passée.' });
    }

    let bareme = null;
    if (noteSur !== undefined && noteSur !== null && noteSur !== '') {
      bareme = Number(noteSur);
      if (!Number.isFinite(bareme) || bareme <= 0 || bareme > 1000) {
        return res.status(400).json({ message: 'Le barème doit être un nombre positif.' });
      }
    }

    const inserted = await query(
      `INSERT INTO dbo.Devoir (AttributionCoursId, Titre, Description, Type, DatePublication, DateLimite, NoteSur)
       OUTPUT INSERTED.*
       VALUES (?, ?, ?, ?, CONVERT(date, GETDATE()), ?, ?)`,
      [attribution.Id, intitule, consignes, type, limite, bareme]
    );
    // Le devoir est publié même si les notifications échouent.
    const notifies = await notifierDevoirPublie({
      etablissementId: req.utilisateur.etablissementId,
      classeId: attribution.ClasseId,
      cours: attribution.CoursNom,
      dateLimite: limite,
    }).catch((err) => {
      console.error('Notification du devoir publié impossible :', err.message);
      return null;
    });

    return res.status(201).json({
      ...inserted.recordset[0],
      CoursNom: attribution.CoursNom,
      ClasseNom: attribution.ClasseNom,
      Notifies: notifies,
    });
  } catch (err) {
    return next(err);
  }
});

export default router;
