import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../../app/providers/AuthProvider';
import { eduramApi, mapBulletin } from '../../../shared/api/eduramApi';
import { ROLES } from '../../../shared/rbac';
import TableauBulletin from '../components/TableauBulletin';
import LigneBulletinClasse from '../components/LigneBulletinClasse';
import './Bulletins.css';

function nomComplet(eleve) {
  return [eleve.Prenom, eleve.Postnom, eleve.Nom].filter(Boolean).join(' ');
}

function Bulletins() {
  const { utilisateur } = useAuth();
  const estPersonnel = ![ROLES.ELEVE, ROLES.PARENT].includes(utilisateur.role);

  const [periodes, setPeriodes] = useState([]);
  const [periodeId, setPeriodeId] = useState('');
  const [classes, setClasses] = useState([]);
  const [classeId, setClasseId] = useState('');
  const [enfants, setEnfants] = useState([]);
  const [eleveId, setEleveId] = useState('');
  const [bulletins, setBulletins] = useState([]);
  const [detail, setDetail] = useState(null);
  const [erreur, setErreur] = useState('');
  const [message, setMessage] = useState('');
  const [chargement, setChargement] = useState(true);
  const [occupe, setOccupe] = useState(false);

  useEffect(() => {
    let annule = false;
    const secondaire = estPersonnel
      ? eduramApi.classes().catch(() => [])
      : eduramApi.notes.eleves().catch(() => []);

    Promise.all([eduramApi.bulletins.periodes(), secondaire])
      .then(([listePeriodes, seconde]) => {
        if (annule) return;
        setPeriodes(listePeriodes);
        const derniere = listePeriodes[listePeriodes.length - 1];
        setPeriodeId(derniere ? String(derniere.id) : '');

        if (estPersonnel) {
          setClasses(seconde);
          setClasseId(seconde[0] ? String(seconde[0].Id) : '');
        } else if (utilisateur.role === ROLES.ELEVE) {
          setEleveId(String(utilisateur.id));
        } else {
          setEnfants(seconde);
          setEleveId(seconde[0] ? String(seconde[0].Id) : '');
        }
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
  }, [estPersonnel, utilisateur.id, utilisateur.role]);

  const chargerBulletinEleve = useCallback(async () => {
    setChargement(true);
    setErreur('');
    try {
      const [detailBulletin, archives] = await Promise.all([
        eduramApi.bulletins.detail(eleveId, { periodeId }),
        eduramApi.bulletins.lister({ eleveId, periodeId }).catch(() => []),
      ]);
      setDetail(detailBulletin);
      setBulletins(archives.map(mapBulletin));
    } catch (err) {
      setDetail(null);
      setBulletins([]);
      setErreur(err.message);
    } finally {
      setChargement(false);
    }
  }, [eleveId, periodeId]);

  const chargerBulletinsClasse = useCallback(async () => {
    setChargement(true);
    setErreur('');
    try {
      const archives = await eduramApi.bulletins.lister({ classeId, periodeId });
      setBulletins(archives.map(mapBulletin));
    } catch (err) {
      setBulletins([]);
      setErreur(err.message);
    } finally {
      setChargement(false);
    }
  }, [classeId, periodeId]);

  useEffect(() => {
    if (estPersonnel || !eleveId || !periodeId) return;
    chargerBulletinEleve();
  }, [estPersonnel, eleveId, periodeId, chargerBulletinEleve]);

  useEffect(() => {
    if (!estPersonnel || !classeId || !periodeId) return;
    chargerBulletinsClasse();
  }, [estPersonnel, classeId, periodeId, chargerBulletinsClasse]);

  const telecharger = async (id) => {
    if (!id) {
      setErreur('Aucun bulletin archivé pour cette période.');
      return;
    }
    setErreur('');
    try {
      const html = await eduramApi.bulletins.document(id);
      const fenetre = window.open('', '_blank');
      if (!fenetre) {
        setErreur('Autorisez les fenêtres surgissantes pour imprimer le bulletin.');
        return;
      }
      fenetre.document.open();
      fenetre.document.write(html);
      fenetre.document.close();
      fenetre.focus();
      fenetre.print();
    } catch (err) {
      setErreur(err.message);
    }
  };

  const genererBulletins = async () => {
    if (!classeId || !periodeId) return;
    setOccupe(true);
    setErreur('');
    setMessage('');
    try {
      const resultat = await eduramApi.bulletins.generer({ classeId, periodeId });
      setMessage(
        `${resultat.generes} bulletin(s) calculé(s) pour la ${resultat.periodeLibelle}. Publiez-les pour les rendre visibles.`
      );
      await chargerBulletinsClasse();
    } catch (err) {
      setErreur(err.message);
    } finally {
      setOccupe(false);
    }
  };

  const basculerPublication = async (bulletin) => {
    setOccupe(true);
    setErreur('');
    setMessage('');
    try {
      const misAJour = mapBulletin(await eduramApi.bulletins.publier(bulletin.id, !bulletin.publie));
      setBulletins((liste) => liste.map((b) => (b.id === misAJour.id ? misAJour : b)));
      setMessage(
        misAJour.publie
          ? 'Bulletin publié : les tuteurs ont été prévenus.'
          : 'Bulletin retiré de la publication.'
      );
    } catch (err) {
      setErreur(err.message);
    } finally {
      setOccupe(false);
    }
  };

  const selecteurPeriode = (
    <label className="bulletin-champ">
      Période
      <select value={periodeId} onChange={(e) => setPeriodeId(e.target.value)}>
        {periodes.length === 0 && <option value="">Aucune période</option>}
        {periodes.map((p) => (
          <option key={p.id} value={p.id}>
            {p.libelle}
            {p.anneeLibelle ? ` — ${p.anneeLibelle}` : ''}
          </option>
        ))}
      </select>
    </label>
  );

  const idDocument = detail?.bulletinId ?? bulletins[0]?.id ?? null;

  return (
    <div className="bulletins-page app-page">
      <header className="app-page-header">
        <p className="app-page-eyebrow">Bulletins</p>
        <h1 className="app-page-title">Bulletin scolaire EPST</h1>
        <p className="app-page-subtitle">
          {estPersonnel
            ? 'Calculez les bulletins d’une classe pour une période, puis publiez-les aux tuteurs.'
            : 'Consultez le bulletin de la période et téléchargez-le au format officiel.'}
        </p>
      </header>

      <div className="bulletin-filtres">
        {estPersonnel ? (
          <>
            <label className="bulletin-champ">
              Classe
              <select value={classeId} onChange={(e) => setClasseId(e.target.value)}>
                {classes.length === 0 && <option value="">Aucune classe</option>}
                {classes.map((c) => (
                  <option key={c.Id} value={c.Id}>
                    {c.Nom}
                  </option>
                ))}
              </select>
            </label>
            {selecteurPeriode}
            <button
              type="button"
              className="btn btn-accent"
              onClick={genererBulletins}
              disabled={occupe || !classeId || !periodeId}
            >
              Générer les bulletins
            </button>
          </>
        ) : (
          <>
            {utilisateur.role === ROLES.PARENT && (
              <label className="bulletin-champ">
                Enfant
                <select value={eleveId} onChange={(e) => setEleveId(e.target.value)}>
                  {enfants.length === 0 && <option value="">Aucun enfant rattaché</option>}
                  {enfants.map((e) => (
                    <option key={e.Id} value={e.Id}>
                      {nomComplet(e)}
                      {e.ClasseNom ? ` — ${e.ClasseNom}` : ''}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {selecteurPeriode}
            <button
              type="button"
              className="btn btn-accent"
              onClick={() => telecharger(idDocument)}
              disabled={!idDocument}
            >
              Télécharger le bulletin
            </button>
          </>
        )}
      </div>

      {erreur && <p className="app-page-alert">{erreur}</p>}
      {message && <p className="bulletin-message">{message}</p>}

      {chargement ? (
        <p className="app-etat">Chargement des bulletins…</p>
      ) : estPersonnel ? (
        <section className="app-section">
          <h2 className="app-section-title">Bulletins archivés de la classe</h2>
          {bulletins.length === 0 ? (
            <p className="app-empty">
              Aucun bulletin archivé pour cette classe et cette période. Lancez la génération.
            </p>
          ) : (
            <table className="tableau-notes bulletin-tableau-classe">
              <thead>
                <tr>
                  <th>Élève</th>
                  <th>Matricule</th>
                  <th>Total</th>
                  <th>%</th>
                  <th>Place</th>
                  <th>Mention</th>
                  <th>Publication</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {bulletins.map((bulletin) => (
                  <LigneBulletinClasse
                    key={bulletin.id}
                    bulletin={bulletin}
                    onBasculerPublication={basculerPublication}
                    onTelecharger={telecharger}
                    occupe={occupe}
                  />
                ))}
              </tbody>
            </table>
          )}
        </section>
      ) : detail ? (
        <TableauBulletin
          eleve={detail.eleve}
          classe={detail.classe}
          periode={detail.periode}
          lignes={detail.lignes}
          total={detail.total}
          maxima={detail.maxima}
          pourcentage={detail.pourcentage}
          mention={detail.mention}
          place={detail.place}
          effectif={detail.effectif}
          reussi={detail.reussi}
        />
      ) : (
        <p className="app-empty">Aucun bulletin disponible pour cette période.</p>
      )}
    </div>
  );
}

export default Bulletins;
