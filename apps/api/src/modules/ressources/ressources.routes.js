import { Router } from 'express';
import { query } from '../../db/pool.js';
import { authentifier, exigerPermissions } from '../../middleware/auth.js';
import { exigerModule } from '../../services/configurationModules.js';
import { MODULES, PERMISSIONS, ROLES } from '@eduram/shared';

const router = Router();
router.use(authentifier);
router.use(exigerModule(MODULES.RESSOURCES));

const LECTURE_RESSOURCES = [PERMISSIONS.RESSOURCES_READ, PERMISSIONS.RESSOURCES_WRITE];

/** Rôles qui administrent les ressources de toute l'école. */
const ROLES_DIRECTION = [ROLES.DIRECTEUR, ROLES.PREFET_ETUDES, ROLES.SUPER_ADMIN];

const TYPES_RESSOURCE = ['lien', 'fichier', 'video'];
const PORTEES_DOSSIER = ['etablissement', 'cours'];

function estDirection(role) {
  return ROLES_DIRECTION.includes(role);
}

/* Les colonnes VisibleEleves / VisibleParents résument tous les partages de la
   ressource : NULL signifie « aucun partage de classe », que l'UI interprète
   comme visible par défaut. */
const SELECT_RESSOURCE = `
  SELECT r.Id, r.Titre, r.Type, r.Url, r.Note, r.DossierId, r.AttributionCoursId,
         r.ProprietaireId, r.DateCreation,
         dr.Nom AS DossierNom, dr.Portee AS DossierPortee,
         co.Nom AS CoursNom, cl.Nom AS ClasseNom, cl.Id AS ClasseId,
         pr.Nom AS ProprietaireNom, pr.Prenom AS ProprietairePrenom,
         (SELECT MAX(CAST(rc.VisibleEleves AS INT))
          FROM dbo.RessourceClasse rc WHERE rc.RessourceId = r.Id) AS VisibleEleves,
         (SELECT MAX(CAST(rc.VisibleParents AS INT))
          FROM dbo.RessourceClasse rc WHERE rc.RessourceId = r.Id) AS VisibleParents,
         (SELECT STRING_AGG(CONVERT(varchar(12), rc.ClasseId), ',')
          FROM dbo.RessourceClasse rc WHERE rc.RessourceId = r.Id) AS ClassesPartagees
  FROM dbo.Ressource r
  LEFT JOIN dbo.DossierRessource dr ON dr.Id = r.DossierId
  LEFT JOIN dbo.AttributionCours ac ON ac.Id = r.AttributionCoursId
  LEFT JOIN dbo.Cours co ON co.Id = ac.CoursId
  LEFT JOIN dbo.Classe cl ON cl.Id = ac.ClasseId
  JOIN dbo.Utilisateur pr ON pr.Id = r.ProprietaireId`;

async function ressourceModifiable(ressourceId, utilisateur) {
  const result = await query(
    `SELECT TOP (1) Id, ProprietaireId FROM dbo.Ressource WHERE Id = ? AND EtablissementId = ?`,
    [ressourceId, utilisateur.etablissementId]
  );
  const ressource = result.recordset[0];
  if (!ressource) return { statut: 404, message: 'Ressource introuvable.' };
  if (Number(ressource.ProprietaireId) !== Number(utilisateur.id) && !estDirection(utilisateur.role)) {
    return { statut: 403, message: 'Seul le propriétaire ou la direction peut modifier cette ressource.' };
  }
  return { ressource };
}

/** Vérifie qu'une attribution appartient à l'école, et à l'enseignant connecté. */
async function attributionAutorisee(attributionCoursId, utilisateur) {
  const result = await query(
    `SELECT TOP (1) ac.Id, ac.EnseignantId
     FROM dbo.AttributionCours ac
     JOIN dbo.Classe cl ON cl.Id = ac.ClasseId
     WHERE ac.Id = ? AND cl.EtablissementId = ?`,
    [attributionCoursId, utilisateur.etablissementId]
  );
  const attribution = result.recordset[0];
  if (!attribution) return { statut: 404, message: 'Cours attribué introuvable.' };
  if (!estDirection(utilisateur.role) && Number(attribution.EnseignantId) !== Number(utilisateur.id)) {
    return { statut: 403, message: 'Ce cours ne vous est pas attribué.' };
  }
  return { attribution };
}

/**
 * Détermine l'attribution visée. Aucun endpoint du contrat ne liste les
 * attributions d'un enseignant : le couple cours + classe est donc accepté en
 * repli et résolu ici, toujours sous le contrôle de propriété ci-dessus.
 */
async function resoudreAttribution(corps, utilisateur) {
  if (corps.attributionCoursId) {
    const verdict = await attributionAutorisee(Number(corps.attributionCoursId), utilisateur);
    if (verdict.statut) return verdict;
    return { attributionCoursId: Number(corps.attributionCoursId) };
  }

  if (corps.coursId && corps.classeId) {
    const parametres = [Number(corps.coursId), Number(corps.classeId), utilisateur.etablissementId];
    let filtreEnseignant = '';
    if (!estDirection(utilisateur.role)) {
      filtreEnseignant = ' AND ac.EnseignantId = ?';
      parametres.push(utilisateur.id);
    }
    const result = await query(
      `SELECT TOP (1) ac.Id
       FROM dbo.AttributionCours ac
       JOIN dbo.Classe cl ON cl.Id = ac.ClasseId
       WHERE ac.CoursId = ? AND ac.ClasseId = ? AND cl.EtablissementId = ?${filtreEnseignant}
       ORDER BY ac.AnneeScolaireId DESC`,
      parametres
    );
    if (!result.recordset[0]) {
      return { statut: 404, message: 'Aucun cours attribué ne correspond à cette classe.' };
    }
    return { attributionCoursId: Number(result.recordset[0].Id) };
  }

  return { attributionCoursId: null };
}

async function dossierAutorise(dossierId, utilisateur) {
  const result = await query(
    `SELECT TOP (1) Id, ProprietaireId, Portee
     FROM dbo.DossierRessource
     WHERE Id = ? AND EtablissementId = ?`,
    [dossierId, utilisateur.etablissementId]
  );
  const dossier = result.recordset[0];
  if (!dossier) return { statut: 404, message: 'Dossier introuvable.' };
  return { dossier };
}

/** Dossiers personnels de l'utilisateur et dossiers ouverts à l'établissement. */
router.get('/dossiers', exigerPermissions(...LECTURE_RESSOURCES), async (req, res, next) => {
  try {
    const result = await query(
      `SELECT d.Id, d.Nom, d.ParentDossierId, d.Portee, d.ProprietaireId, d.DateCreation,
              u.Nom AS ProprietaireNom, u.Prenom AS ProprietairePrenom
       FROM dbo.DossierRessource d
       JOIN dbo.Utilisateur u ON u.Id = d.ProprietaireId
       WHERE d.EtablissementId = ?
         AND (d.ProprietaireId = ? OR d.Portee = N'etablissement')
       ORDER BY d.Portee, d.Nom`,
      [req.utilisateur.etablissementId, req.utilisateur.id]
    );
    return res.json(result.recordset);
  } catch (err) {
    return next(err);
  }
});

router.post(
  '/dossiers',
  exigerPermissions(PERMISSIONS.RESSOURCES_WRITE),
  async (req, res, next) => {
    try {
      const { nom, parentDossierId, portee } = req.body || {};
      if (!nom || !String(nom).trim()) {
        return res.status(400).json({ message: 'Le nom du dossier est obligatoire.' });
      }
      const porteeRetenue = PORTEES_DOSSIER.includes(portee) ? portee : 'cours';
      if (porteeRetenue === 'etablissement' && !estDirection(req.utilisateur.role)) {
        return res
          .status(403)
          .json({ message: 'Seule la direction crée un dossier d’établissement.' });
      }

      if (parentDossierId) {
        const parent = await dossierAutorise(parentDossierId, req.utilisateur);
        if (parent.statut) return res.status(parent.statut).json({ message: parent.message });
      }

      const inserted = await query(
        `INSERT INTO dbo.DossierRessource (EtablissementId, ProprietaireId, Nom, ParentDossierId, Portee)
         OUTPUT INSERTED.*
         VALUES (?, ?, ?, ?, ?)`,
        [
          req.utilisateur.etablissementId,
          req.utilisateur.id,
          String(nom).trim(),
          parentDossierId || null,
          porteeRetenue,
        ]
      );
      return res.status(201).json(inserted.recordset[0]);
    } catch (err) {
      return next(err);
    }
  }
);

/** Ressources visibles pour le rôle connecté. */
router.get('/', exigerPermissions(...LECTURE_RESSOURCES), async (req, res, next) => {
  try {
    const { id, role, etablissementId } = req.utilisateur;
    const conditions = ['r.EtablissementId = ?'];
    const parametres = [etablissementId];

    if (role === ROLES.ELEVE) {
      conditions.push(`(
        EXISTS (
          SELECT 1 FROM dbo.RessourceClasse rc
          JOIN dbo.ProfilEleve pe ON pe.ClasseActuelleId = rc.ClasseId
          WHERE rc.RessourceId = r.Id AND pe.UtilisateurId = ? AND rc.VisibleEleves = 1
        )
        OR dr.Portee = N'etablissement'
      )`);
      parametres.push(id);
    } else if (role === ROLES.PARENT) {
      conditions.push(`EXISTS (
        SELECT 1 FROM dbo.RessourceClasse rc
        JOIN dbo.ProfilEleve pe ON pe.ClasseActuelleId = rc.ClasseId
        JOIN dbo.ParentEleve lien ON lien.EleveId = pe.UtilisateurId
        WHERE rc.RessourceId = r.Id AND lien.ParentId = ? AND rc.VisibleParents = 1
          ${req.query.eleveId ? 'AND lien.EleveId = ?' : ''}
      )`);
      parametres.push(id);
      if (req.query.eleveId) parametres.push(Number(req.query.eleveId) || 0);
    } else if (role === ROLES.ENSEIGNANT) {
      conditions.push(`(r.ProprietaireId = ? OR dr.Portee = N'etablissement')`);
      parametres.push(id);
    }

    if (req.query.classeId) {
      conditions.push(`(
        ac.ClasseId = ?
        OR EXISTS (SELECT 1 FROM dbo.RessourceClasse rc WHERE rc.RessourceId = r.Id AND rc.ClasseId = ?)
      )`);
      parametres.push(Number(req.query.classeId), Number(req.query.classeId));
    }
    if (req.query.attributionCoursId) {
      conditions.push('r.AttributionCoursId = ?');
      parametres.push(Number(req.query.attributionCoursId));
    }
    if (req.query.dossierId) {
      conditions.push('r.DossierId = ?');
      parametres.push(Number(req.query.dossierId));
    }

    const result = await query(
      `${SELECT_RESSOURCE}
       WHERE ${conditions.join(' AND ')}
       ORDER BY co.Nom, r.DateCreation DESC`,
      parametres
    );
    return res.json(result.recordset);
  } catch (err) {
    return next(err);
  }
});

router.post('/', exigerPermissions(PERMISSIONS.RESSOURCES_WRITE), async (req, res, next) => {
  try {
    const corps = req.body || {};
    const { titre, type, url, note, dossierId } = corps;
    if (!titre || !String(titre).trim()) {
      return res.status(400).json({ message: 'Le titre est obligatoire.' });
    }
    const typeRetenu = TYPES_RESSOURCE.includes(type) ? type : 'lien';
    if (typeRetenu !== 'fichier' && !url) {
      return res.status(400).json({ message: 'Une adresse (URL) est attendue pour ce type.' });
    }

    const cours = await resoudreAttribution(corps, req.utilisateur);
    if (cours.statut) return res.status(cours.statut).json({ message: cours.message });
    if (dossierId) {
      const verdict = await dossierAutorise(dossierId, req.utilisateur);
      if (verdict.statut) return res.status(verdict.statut).json({ message: verdict.message });
    }

    const inserted = await query(
      `INSERT INTO dbo.Ressource
        (DossierId, EtablissementId, ProprietaireId, AttributionCoursId, Titre, Type, Url, Note)
       OUTPUT INSERTED.*
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        dossierId || null,
        req.utilisateur.etablissementId,
        req.utilisateur.id,
        cours.attributionCoursId,
        String(titre).trim(),
        typeRetenu,
        url || null,
        note || null,
      ]
    );
    return res.status(201).json(inserted.recordset[0]);
  } catch (err) {
    return next(err);
  }
});

router.put('/:id', exigerPermissions(PERMISSIONS.RESSOURCES_WRITE), async (req, res, next) => {
  try {
    const verdict = await ressourceModifiable(Number(req.params.id), req.utilisateur);
    if (verdict.statut) return res.status(verdict.statut).json({ message: verdict.message });

    const corps = req.body || {};
    const { titre, type, url, note, dossierId } = corps;
    if (!titre || !String(titre).trim()) {
      return res.status(400).json({ message: 'Le titre est obligatoire.' });
    }
    const typeRetenu = TYPES_RESSOURCE.includes(type) ? type : 'lien';

    const cours = await resoudreAttribution(corps, req.utilisateur);
    if (cours.statut) return res.status(cours.statut).json({ message: cours.message });
    if (dossierId) {
      const dossier = await dossierAutorise(dossierId, req.utilisateur);
      if (dossier.statut) return res.status(dossier.statut).json({ message: dossier.message });
    }

    const updated = await query(
      `UPDATE dbo.Ressource
       SET Titre = ?, Type = ?, Url = ?, Note = ?, DossierId = ?, AttributionCoursId = ?
       OUTPUT INSERTED.*
       WHERE Id = ? AND EtablissementId = ?`,
      [
        String(titre).trim(),
        typeRetenu,
        url || null,
        note || null,
        dossierId || null,
        cours.attributionCoursId,
        Number(req.params.id),
        req.utilisateur.etablissementId,
      ]
    );
    return res.json(updated.recordset[0]);
  } catch (err) {
    return next(err);
  }
});

/** Remplace la liste des classes destinataires d'une ressource. */
router.post(
  '/:id/partages',
  exigerPermissions(PERMISSIONS.RESSOURCES_WRITE),
  async (req, res, next) => {
    try {
      const ressourceId = Number(req.params.id);
      const verdict = await ressourceModifiable(ressourceId, req.utilisateur);
      if (verdict.statut) return res.status(verdict.statut).json({ message: verdict.message });

      const { classeIds, visibleEleves, visibleParents } = req.body || {};
      if (!Array.isArray(classeIds)) {
        return res.status(400).json({ message: 'La liste des classes est attendue.' });
      }

      const identifiants = [...new Set(classeIds.map(Number).filter(Number.isInteger))];
      if (identifiants.length > 0) {
        const placeholders = identifiants.map(() => '?').join(',');
        const classes = await query(
          `SELECT Id FROM dbo.Classe WHERE EtablissementId = ? AND Id IN (${placeholders})`,
          [req.utilisateur.etablissementId, ...identifiants]
        );
        if (classes.recordset.length !== identifiants.length) {
          return res.status(400).json({ message: 'Une classe n’appartient pas à votre établissement.' });
        }
      }

      await query(`DELETE FROM dbo.RessourceClasse WHERE RessourceId = ?`, [ressourceId]);
      for (const classeId of identifiants) {
        await query(
          `INSERT INTO dbo.RessourceClasse (RessourceId, ClasseId, VisibleEleves, VisibleParents)
           VALUES (?, ?, ?, ?)`,
          [
            ressourceId,
            classeId,
            visibleEleves === false ? 0 : 1,
            visibleParents === false ? 0 : 1,
          ]
        );
      }

      const partages = await query(
        `SELECT rc.RessourceId, rc.ClasseId, rc.VisibleEleves, rc.VisibleParents, cl.Nom AS ClasseNom
         FROM dbo.RessourceClasse rc
         JOIN dbo.Classe cl ON cl.Id = rc.ClasseId
         WHERE rc.RessourceId = ?
         ORDER BY cl.Nom`,
        [ressourceId]
      );
      return res.status(201).json(partages.recordset);
    } catch (err) {
      return next(err);
    }
  }
);

router.delete('/:id', exigerPermissions(PERMISSIONS.RESSOURCES_WRITE), async (req, res, next) => {
  try {
    const ressourceId = Number(req.params.id);
    const verdict = await ressourceModifiable(ressourceId, req.utilisateur);
    if (verdict.statut) return res.status(verdict.statut).json({ message: verdict.message });

    await query(`DELETE FROM dbo.RessourceClasse WHERE RessourceId = ?`, [ressourceId]);
    await query(`DELETE FROM dbo.Ressource WHERE Id = ? AND EtablissementId = ?`, [
      ressourceId,
      req.utilisateur.etablissementId,
    ]);
    return res.json({ succes: true, id: ressourceId });
  } catch (err) {
    return next(err);
  }
});

export default router;
