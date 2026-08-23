/**
 * Vide la file des notifications sortantes.
 *
 * À lancer par une tâche planifiée (toutes les cinq minutes par exemple) :
 * `npm run notifications:traiter --workspace=@eduram/api`. Le passage par une
 * file plutôt que par un envoi direct est ce qui permet à une école de
 * travailler pendant une coupure : les messages partent quand la liaison
 * revient, sans perte et sans doublon.
 */
import { traiterFile } from '../services/notificationsSortantes.js';
import { closePool } from '../db/pool.js';

const limite = Number(process.argv[2] || 100);

traiterFile({ limite })
  .then((resultat) => {
    console.log(
      `Notifications : ${resultat.traites} traitée(s), ${resultat.envoyes} envoyée(s), ${resultat.echecs} en échec.`
    );
    process.exitCode = 0;
  })
  .catch((err) => {
    console.error('Erreur lors du traitement de la file :', err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closePool();
    process.exit(process.exitCode ?? 0);
  });
