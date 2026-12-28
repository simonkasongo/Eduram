import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import FeatureCard from '../../../shared/components/ui/FeatureCard';
import { useAuth } from '../../../app/providers/AuthProvider';
import {
  IconEleves,
  IconEnseignants,
  IconNotes,
  IconCoursDevoirs,
  IconAgenda,
  IconPresence,
  IconDiscipline,
  IconPaiement,
  IconReinscription,
  IconEcole,
  IconParent,
  IconCommunication,
  IconSecurite,
} from '../../../shared/components/icons/Icons';
import { CarteRdc } from '../../../shared/components/icons/CarteRdc';
import './Home.css';

const modules = [
  {
    id: 'eleves',
    Icon: IconEleves,
    title: 'Dossiers des élèves',
    description:
      'Inscriptions, matricules, classes et coordonnées des tuteurs, tenus à jour par le secrétariat.',
  },
  {
    id: 'notes',
    Icon: IconNotes,
    title: 'Cotes et bulletins EPST',
    description:
      'Saisie des cotes par évaluation, calcul des totaux, de la place et de la mention, bulletins prêts à imprimer.',
  },
  {
    id: 'paiement',
    Icon: IconPaiement,
    title: 'État des comptes',
    description:
      'Consultation du solde, historique des paiements effectués et à venir, impression de reçus.',
  },
  {
    id: 'presence',
    Icon: IconPresence,
    title: 'Présences et justificatifs',
    description:
      'Appel en classe, relevés d’assiduité et motifs d’absence transmis par les familles, validés par l’école.',
  },
  {
    id: 'discipline',
    Icon: IconDiscipline,
    title: 'Discipline et suivi éducatif',
    description:
      'Observations fondées sur une grille commune, mesures éducatives et alertes en cas de récidive.',
  },
  {
    id: 'cours-devoirs',
    Icon: IconCoursDevoirs,
    title: 'Devoirs et ressources',
    description:
      'Partage de devoirs, ressources bibliographiques et supports de cours additionnels.',
  },
  {
    id: 'agenda',
    Icon: IconAgenda,
    title: 'Emploi du temps',
    description:
      'Grille hebdomadaire par classe avec les échéances des devoirs et les évaluations prévues.',
  },
  {
    id: 'communication',
    Icon: IconCommunication,
    title: 'Communication',
    description:
      'Annonces de l’établissement, messagerie interne et notifications adressées aux familles.',
  },
  {
    id: 'reinscription',
    Icon: IconReinscription,
    title: 'Réinscriptions',
    description:
      'Campagne annuelle : les familles confirment en ligne, l’école affecte chaque élève à sa nouvelle classe.',
  },
];

const profils = [
  {
    id: 'direction',
    Icon: IconEcole,
    titre: 'Direction et préfecture des études',
    texte:
      'Vue d’ensemble des effectifs, des résultats, de la discipline et des soldes de l’établissement.',
  },
  {
    id: 'administration',
    Icon: IconPaiement,
    titre: 'Secrétariat et économat',
    texte:
      'Inscriptions, comptes d’accès et suivi des frais scolaires, avec un état de compte par élève.',
  },
  {
    id: 'enseignants',
    Icon: IconEnseignants,
    titre: 'Enseignants',
    texte: 'Appel, saisie des cotes, devoirs et observations pour les classes qui leur sont attribuées.',
  },
  {
    id: 'familles',
    Icon: IconParent,
    titre: 'Parents et élèves',
    texte:
      'Résultats, absences, devoirs, frais restant dus et messages de l’école, depuis un téléphone.',
  },
];

const garanties = [
  {
    titre: 'Données propres à chaque établissement',
    texte: 'Les informations d’une école ne sont jamais visibles par une autre.',
  },
  {
    titre: 'Accès selon la fonction',
    texte: 'Chaque utilisateur ne voit que ce que son rôle autorise, de l’élève au préfet.',
  },
  {
    titre: 'Pensé pour le terrain',
    texte: 'Fonctionne sur ordinateur comme sur téléphone, avec une connexion modeste.',
  },
];

function Home() {
  const { estConnecte } = useAuth();
  const { hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const element = document.querySelector(hash);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth' });
      }
    }
  }, [hash]);

  const lienPrincipal = estConnecte ? '/tableau-de-bord' : '/demande-ouverture';

  return (
    <div className="home">
      <section className="hero">
        <div className="hero-shell">
          <div className="hero-layout">
            <div className="hero-visual" aria-hidden="true">
              <CarteRdc className="hero-rdc" />
            </div>
            <div className="hero-content">
              <p className="hero-eyebrow">
                Eduram - La plateforme qui fait tourner votre école
              </p>
              <h1 className="hero-title">
                Toute la vie de votre établissement en un seul point, de l’inscription à la
                proclamation des résultats
              </h1>
              <p className="hero-subtitle">
                Eduram réunit la direction, le secrétariat, l’économat, les enseignants et
                les familles sur un même outil : cotes et bulletins au format EPST, présences,
                frais scolaires et communication.
              </p>
              <div className="hero-actions">
                <Link to={lienPrincipal} className="btn btn-accent btn-lg">
                  {estConnecte ? 'Accéder à mon espace' : 'Demander l’ouverture'}
                </Link>
                {!estConnecte ? (
                  <Link to="/connexion" className="btn btn-hero-secondaire btn-lg">
                    Se connecter
                  </Link>
                ) : (
                  <a href="#fonctionnalites" className="btn btn-hero-secondaire btn-lg">
                    Découvrir les modules
                  </a>
                )}
              </div>
              <ul className="hero-points">
                <li>Bulletins conformes EPST</li>
                <li>Double devise USD et CDF</li>
                <li>Accessible sur téléphone</li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section id="fonctionnalites" className="home-section">
        <div className="home-section-entete">
          <p className="home-surtitre">Modules</p>
          <h2 className="section-title">Un module pour chaque service de l’établissement</h2>
          <p className="section-subtitle">
            Activez les modules dont votre école a besoin ; chaque profil n’accède qu’à ceux
            qui le concernent.
          </p>
        </div>
        <div className="features-grid">
          {modules.map(({ id, Icon, title, description }) => (
            <FeatureCard key={id} icon={<Icon size={22} />} title={title} description={description} />
          ))}
        </div>
      </section>

      <section id="comment-ca-marche" className="home-section home-section-alt">
        <div className="home-section-contenu">
          <div className="home-section-entete">
            <p className="home-surtitre">Mise en service</p>
            <h2 className="section-title">Opérationnel en trois étapes</h2>
            <p className="section-subtitle">
              Chaque espace est vérifié avant son ouverture, puis les comptes sont créés par
              l’établissement : chaque accès est rattaché à une fonction précise.
            </p>
          </div>
          <ol className="steps-list">
            <li>
              <span className="steps-num">1</span>
              <h3>Ouverture de l’espace</h3>
              <p>
                La direction dépose une demande ; l’équipe Eduram vérifie l’agrément et remet
                les accès au chef d’établissement.
              </p>
            </li>
            <li>
              <span className="steps-num">2</span>
              <h3>Paramétrage et création des accès</h3>
              <p>
                Classes, cours et frais sont configurés ; le secrétariat remet ses identifiants
                à chaque membre du personnel, élève et parent.
              </p>
            </li>
            <li>
              <span className="steps-num">3</span>
              <h3>Utilisation au quotidien</h3>
              <p>
                Chacun se connecte à un espace adapté à sa fonction, sur ordinateur ou sur
                téléphone.
              </p>
            </li>
          </ol>
        </div>
      </section>

      <section id="pour-qui" className="home-section">
        <div className="home-section-entete">
          <p className="home-surtitre">Profils</p>
          <h2 className="section-title">Un espace dédié à chaque intervenant</h2>
          <p className="section-subtitle">
            Les écrans, les indicateurs et les actions disponibles dépendent de la fonction de
            chacun dans l’établissement.
          </p>
        </div>
        <div className="audiences-grid">
          {profils.map(({ id, Icon, titre, texte }) => (
            <article key={id} className="audience-card">
              <span className="audience-icon" aria-hidden="true">
                <Icon size={22} />
              </span>
              <h3>{titre}</h3>
              <p>{texte}</p>
            </article>
          ))}
        </div>

        <div className="garanties">
          {garanties.map((g) => (
            <div key={g.titre} className="garantie">
              <span className="garantie-icone" aria-hidden="true">
                <IconSecurite size={18} />
              </span>
              <div>
                <h3>{g.titre}</h3>
                <p>{g.texte}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="contact" className="cta-banner">
        <div className="cta-banner-contenu">
          <h2>Équipez votre établissement dès cette année scolaire.</h2>
          <p>
            Déposez une demande d’ouverture : notre équipe vérifie l’établissement, puis remet
            ses accès au chef d’établissement. Pour une démonstration ou une question,
            écrivez-nous à{' '}
            <a href="mailto:contact@eduram.cd">contact@eduram.cd</a>.
          </p>
        </div>
        <Link to={lienPrincipal} className="btn btn-accent btn-lg">
          {estConnecte ? 'Accéder à mon espace' : 'Demander l’ouverture d’un espace'}
        </Link>
      </section>
    </div>
  );
}

export default Home;
