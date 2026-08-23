import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import FeatureCard from '../../../shared/components/ui/FeatureCard';
import { useAuth } from '../../../app/providers/AuthProvider';
import {
  IconEleves,
  IconEnseignants,
  IconClasses,
  IconNotes,
  IconCoursDevoirs,
  IconAgenda,
  IconPresence,
  IconDiscipline,
  IconPaiement,
  IconReinscription,
  IconEcole,
  IconParent,
  IconEleve,
} from '../../../shared/components/icons/Icons';
import { CarteRdc } from '../../../shared/components/icons/CarteRdc';
import './Home.css';

const fonctionnalites = [
  {
    id: 'eleves',
    Icon: IconEleves,
    title: 'Gestion des élèves',
    description:
      'Inscriptions, dossiers scolaires et suivi de chaque élève centralisés en un seul endroit.',
  },
  {
    id: 'enseignants',
    Icon: IconEnseignants,
    title: 'Gestion des enseignants',
    description:
      'Affectations, matières enseignées et informations du personnel facilement accessibles.',
  },
  {
    id: 'classes',
    Icon: IconClasses,
    title: 'Gestion des classes',
    description:
      'Organisation des classes, des niveaux et des emplois du temps de l’établissement.',
  },
  {
    id: 'cours-devoirs',
    Icon: IconCoursDevoirs,
    title: 'Cours et devoir',
    description:
      'Programmes, matières et devoirs partagés avec les élèves et les parents en un clic.',
  },
  {
    id: 'agenda',
    Icon: IconAgenda,
    title: 'Calendrier scolaire',
    description:
      'Horaire des cours, dates importantes, devoir à remettre et évaluations réunis sur une même grille hebdomadaire.',
  },
  {
    id: 'notes',
    Icon: IconNotes,
    title: 'Notes & bulletins',
    description:
      'Saisie des cotes et bulletin au format EPST, avec total, place et mention.',
  },
  {
    id: 'presence',
    Icon: IconPresence,
    title: 'Présences et absences',
    description:
      'Appel quotidien et justification d’absence déposée par le tuteur, puis validée par le secrétariat.',
  },
  {
    id: 'discipline',
    Icon: IconDiscipline,
    title: 'Discipline et suivi',
    description:
      'Observations graduées, interventions consignées et alerte automatique en cas de récidive.',
  },
  {
    id: 'paiement',
    Icon: IconPaiement,
    title: 'Finances',
    description:
      'Encaissement des frais scolaires par voie bancaire ou mobile money, reçu numéroté et solde à jour pour chaque élève.',
  },
  {
    id: 'reinscription',
    Icon: IconReinscription,
    title: 'Réinscription en ligne',
    description:
      'Campagne annuelle confirmée par le tuteur depuis son téléphone, validée par l’école.',
  },
];

const publicsCibles = [
  {
    id: 'ecole',
    Icon: IconEcole,
    titre: 'Écoles',
    texte: 'Pilotez notes, finances et communication depuis un seul tableau de bord.',
  },
  {
    id: 'prof',
    Icon: IconEnseignants,
    titre: 'Professeurs',
    texte: 'Connectez-vous avec les identifiants fournis par l’école, puis saisissez notes et présences.',
  },
  {
    id: 'parent',
    Icon: IconParent,
    titre: 'Parents',
    texte: 'Accès remis par l’école pour suivre résultats, absences et frais en temps réel.',
  },
  {
    id: 'eleve',
    Icon: IconEleve,
    titre: 'Élèves',
    texte: 'Compte créé par l’école : devoirs, notes et messages au même endroit.',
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

  return (
    <div className="home">
      <section className="hero">
        <div className="hero-shell">
          <p className="hero-eyebrow">Numériser votre établissement aujourd&apos;hui</p>
          <div className="hero-layout">
            <div className="hero-visual" aria-hidden="true">
              <CarteRdc className="hero-rdc" />
            </div>
            <div className="hero-content">
              <h1 className="hero-title">
                Eduram - la plateforme qui fait tourner votre école
              </h1>
              <p className="hero-subtitle">
                Plus de cahiers égarés ni de parents dans le flou. Eduram relie votre
                établissement, vos enseignants et vos familles - en temps réel.
              </p>
              <div className="hero-actions">
                <Link
                  to={estConnecte ? '/tableau-de-bord' : '/ecole/inscription'}
                  className="btn btn-primary"
                >
                  {estConnecte ? 'Mon tableau de bord' : 'Inscrire mon école'}
                </Link>
                {!estConnecte && (
                  <Link to="/connexion" className="btn btn-secondary">
                    J&apos;ai déjà un accès
                  </Link>
                )}
                {estConnecte && (
                  <a href="#fonctionnalites" className="btn btn-secondary">
                    Voir les fonctionnalités
                  </a>
                )}
              </div>
              <p className="hero-modules">
                Notes · Présences · Paiements · Bulletins · Communication
              </p>
            </div>
          </div>
        </div>
      </section>

      <section id="fonctionnalites" className="features">
        <h2 className="section-title">Tout ce dont votre école a besoin</h2>
        <p className="section-subtitle">
          Une solution claire pour entrer sereinement dans l’ère numérique.
        </p>
        <div className="features-grid">
          {fonctionnalites.map(({ id, Icon, title, description }) => (
            <FeatureCard
              key={id}
              icon={<Icon size={64} />}
              title={title}
              description={description}
            />
          ))}
        </div>
      </section>

      <section id="comment-ca-marche" className="steps">
        <h2 className="section-title">Comment ça marche ?</h2>
        <p className="section-subtitle">
          De zéro à une école numérisée, en quelques minutes.
        </p>
        <ol className="steps-list">
          <li>
            <span className="steps-num">01</span>
            <div>
              <h3>L&apos;école s&apos;inscrit</h3>
              <p>
                Seul l&apos;établissement crée un compte gratuitement, avec ses
                informations officielles.
              </p>
            </div>
          </li>
          <li>
            <span className="steps-num">02</span>
            <div>
              <h3>L&apos;école crée les accès</h3>
              <p>
                Élèves, parents, professeurs et personnel reçoivent des
                identifiants remis par l&apos;école - pas d&apos;auto-inscription.
              </p>
            </div>
          </li>
          <li>
            <span className="steps-num">03</span>
            <div>
              <h3>Chacun se connecte</h3>
              <p>
                Avec les identifiants fournis, chacun accède à son tableau de bord
                sécurisé.
              </p>
            </div>
          </li>
        </ol>
      </section>

      <section id="pour-qui" className="audiences">
        <h2 className="section-title">Un outil pour chaque rôle</h2>
        <p className="section-subtitle">
          Chaque utilisateur dispose d’un espace adapté à ses besoins.
        </p>
        <div className="audiences-grid">
          {publicsCibles.map(({ id, Icon, titre, texte }) => (
            <article key={id} className="audience-card">
              <div className="audience-icon">
                <Icon size={56} />
              </div>
              <h3>{titre}</h3>
              <p>{texte}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="why">
        <div className="why-item">
          <h3>Gain de temps</h3>
          <p>Moins de paperasse, moins de doubles saisies, plus de temps pour enseigner.</p>
        </div>
        <div className="why-item">
          <h3>Accessible partout</h3>
          <p>Une plateforme web, utilisable depuis un ordinateur ou un téléphone.</p>
        </div>
        <div className="why-item">
          <h3>Pensé pour la RDC</h3>
          <p>Conçu avec les réalités des écoles congolaises, du primaire au secondaire.</p>
        </div>
      </section>

      <section id="contact" className="cta-banner">
        <h2>Votre école mérite mieux que la paperasse.</h2>
        <p>
          Rejoignez les établissements qui passent à une gestion scolaire moderne
          avec Eduram.
        </p>
        <Link
          to={estConnecte ? '/tableau-de-bord' : '/ecole/inscription'}
          className="btn btn-accent"
        >
          {estConnecte ? 'Accéder à mon tableau de bord' : 'Inscrire mon école gratuitement'}
        </Link>
      </section>
    </div>
  );
}

export default Home;
