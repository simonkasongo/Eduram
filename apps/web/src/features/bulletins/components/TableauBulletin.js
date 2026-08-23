import PropTypes from 'prop-types';
import { SEUIL_REUSSITE } from '../../../shared/rbac';

function cote(valeur, decimales = 2) {
  if (valeur == null || valeur === '') return '';
  return Number(valeur).toFixed(decimales).replace('.', ',');
}

function libelleSexe(sexe) {
  const valeur = String(sexe || '').toUpperCase();
  if (valeur === 'M') return 'Masculin';
  if (valeur === 'F') return 'Féminin';
  return '—';
}

function formaterDate(valeur) {
  if (!valeur) return '—';
  const date = new Date(valeur);
  if (Number.isNaN(date.getTime())) return String(valeur).slice(0, 10);
  const jour = String(date.getDate()).padStart(2, '0');
  const mois = String(date.getMonth() + 1).padStart(2, '0');
  return `${jour}/${mois}/${date.getFullYear()}`;
}

function TableauBulletin({
  etablissement,
  eleve,
  classe,
  anneeLibelle,
  periodes,
  semestres,
  groupes,
  total,
  maxima,
  pourcentage,
  mention,
  place,
  effectif,
  reussi,
}) {
  const periodesParId = new Map((periodes || []).map((p) => [p.id, p]));

  return (
    <section className="bulletin-officiel">
      <header className="bulletin-officiel-entete">
        <p className="bulletin-officiel-republique">République Démocratique du Congo</p>
        <p className="bulletin-officiel-devise">Justice — Paix — Travail</p>
        <p className="bulletin-officiel-ministere">
          Ministère de l’Enseignement Primaire, Secondaire et Technique
        </p>
        <p className="bulletin-officiel-ecole">{etablissement?.nom || '—'}</p>
        <p className="bulletin-officiel-details">
          N° d’identification ministériel : {etablissement?.numeroMinistere || 'non renseigné'}
          {etablissement?.ville ? ` · ${etablissement.ville}` : ''}
          {etablissement?.province ? ` — ${etablissement.province}` : ''}
        </p>
        <h2 className="bulletin-officiel-titre">
          Bulletin scolaire — Année {anneeLibelle || '—'}
        </h2>
      </header>

      <div className="bulletin-officiel-identite">
        <p><span>Nom</span> {eleve?.nom || '—'}</p>
        <p><span>Post-nom</span> {eleve?.postnom || '—'}</p>
        <p><span>Prénom</span> {eleve?.prenom || '—'}</p>
        <p><span>Sexe</span> {libelleSexe(eleve?.sexe)}</p>
        <p><span>Né(e) le</span> {formaterDate(eleve?.dateNaissance)}</p>
        <p><span>Lieu</span> {eleve?.lieuNaissance || '—'}</p>
        <p><span>Classe</span> {classe?.nom || '—'}</p>
        <p><span>Niveau</span> {classe?.niveau || '—'}</p>
        <p><span>Matricule</span> {eleve?.matricule || '—'}</p>
      </div>

      {(groupes || []).length === 0 ? (
        <p className="app-empty">Aucune cote publiée pour les périodes déjà commencées.</p>
      ) : (
        <div className="bulletin-officiel-scroll">
          <table className="bulletin-officiel-table">
            <thead>
              <tr>
                <th rowSpan={2} className="bulletin-col-branche">
                  Branches d’études
                </th>
                <th rowSpan={2}>Maxima</th>
                {(semestres || []).map((semestre) => (
                  <th key={semestre.cle} colSpan={semestre.periodeIds.length + 1}>
                    {semestre.libelle}
                  </th>
                ))}
                <th rowSpan={2}>Total</th>
                <th rowSpan={2}>%</th>
              </tr>
              <tr>
                {(semestres || []).map((semestre) => [
                  ...semestre.periodeIds.map((id) => (
                    <th key={`${semestre.cle}-${id}`}>{periodesParId.get(id)?.libelle || '—'}</th>
                  )),
                  <th key={`${semestre.cle}-tot`}>Total</th>,
                ])}
              </tr>
            </thead>
            <tbody>
              {(groupes || []).map((groupe) => [
                <tr key={`cat-${groupe.categorie}`} className="bulletin-categorie">
                  <th colSpan={2 + (semestres || []).reduce((s, sem) => s + sem.periodeIds.length + 1, 0) + 2}>
                    {groupe.libelle}
                  </th>
                </tr>,
                ...groupe.lignes.map((ligne) => (
                  <tr key={`${groupe.categorie}-${ligne.coursId ?? ligne.coursNom}`}>
                    <td className="bulletin-branche">{ligne.coursNom}</td>
                    <td>{cote(ligne.maximaPeriode, 0)}</td>
                    {(semestres || []).flatMap((semestre) => [
                      ...semestre.periodeIds.map((id) => (
                        <td key={`${ligne.coursId}-${id}`}>{cote(ligne.parPeriode?.[id])}</td>
                      )),
                      <td key={`${ligne.coursId}-${semestre.cle}`} className="bulletin-sem">
                        {cote(ligne.totauxSemestre?.[semestre.cle]?.points)}
                      </td>,
                    ])}
                    <td>{ligne.maxima ? cote(ligne.total) : ''}</td>
                    <td>{ligne.maxima ? `${cote(ligne.pourcentage, 1)} %` : ''}</td>
                  </tr>
                )),
              ])}
            </tbody>
            <tfoot>
              <tr>
                <td>Total général</td>
                <td />
                {(semestres || []).flatMap((semestre) => [
                  ...semestre.periodeIds.map((id) => <td key={`tot-${id}`} />),
                  <td key={`tot-${semestre.cle}`} />,
                ])}
                <td>{maxima ? cote(total) : ''}</td>
                <td>{maxima ? `${cote(pourcentage, 1)} %` : ''}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      <p className="bulletin-officiel-note">
        Les cases des périodes ou semestres non encore cotés restent vides. Seules les
        périodes commencées sont concernées.
      </p>

      <div className="bulletin-synthese">
        <div className="bulletin-case">
          <span className="bulletin-case-valeur">
            {maxima ? `${cote(total)} / ${cote(maxima, 0)}` : '—'}
          </span>
          <span className="bulletin-case-libelle">Total des points</span>
        </div>
        <div className="bulletin-case">
          <span className="bulletin-case-valeur">{maxima ? `${cote(pourcentage, 1)} %` : '—'}</span>
          <span className="bulletin-case-libelle">Pourcentage général</span>
        </div>
        <div className="bulletin-case">
          <span className="bulletin-case-valeur">{place ? `${place} / ${effectif}` : '—'}</span>
          <span className="bulletin-case-libelle">Place dans la classe</span>
        </div>
        <div className="bulletin-case">
          <span className="bulletin-case-valeur">{mention || '—'}</span>
          <span className="bulletin-case-libelle">Mention</span>
        </div>
      </div>

      <p className={`bulletin-verdict ${reussi ? 'bulletin-verdict-reussi' : 'bulletin-verdict-echec'}`}>
        {reussi ? 'Réussi' : 'Échec'} (seuil {SEUIL_REUSSITE} %)
      </p>
    </section>
  );
}

TableauBulletin.propTypes = {
  etablissement: PropTypes.shape({
    nom: PropTypes.string,
    numeroMinistere: PropTypes.string,
    ville: PropTypes.string,
    province: PropTypes.string,
  }),
  eleve: PropTypes.shape({
    nom: PropTypes.string,
    postnom: PropTypes.string,
    prenom: PropTypes.string,
    nomComplet: PropTypes.string,
    matricule: PropTypes.string,
    sexe: PropTypes.string,
    dateNaissance: PropTypes.oneOfType([PropTypes.string, PropTypes.instanceOf(Date)]),
    lieuNaissance: PropTypes.string,
  }),
  classe: PropTypes.shape({
    nom: PropTypes.string,
    niveau: PropTypes.string,
  }),
  anneeLibelle: PropTypes.string,
  periodes: PropTypes.arrayOf(
    PropTypes.shape({
      id: PropTypes.number,
      libelle: PropTypes.string,
    })
  ),
  semestres: PropTypes.arrayOf(
    PropTypes.shape({
      cle: PropTypes.string,
      libelle: PropTypes.string,
      periodeIds: PropTypes.arrayOf(PropTypes.number),
    })
  ),
  groupes: PropTypes.arrayOf(
    PropTypes.shape({
      categorie: PropTypes.string,
      libelle: PropTypes.string,
      lignes: PropTypes.array,
    })
  ),
  total: PropTypes.number,
  maxima: PropTypes.number,
  pourcentage: PropTypes.number,
  mention: PropTypes.string,
  place: PropTypes.number,
  effectif: PropTypes.number,
  reussi: PropTypes.bool,
};

export default TableauBulletin;
