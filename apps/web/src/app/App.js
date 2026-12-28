import { BrowserRouter, Navigate, Routes, Route, useLocation } from 'react-router-dom';
import PropTypes from 'prop-types';
import { AuthProvider, useAuth } from './providers/AuthProvider';
import { ModulesProvider } from './providers/ModulesProvider';
import { EnfantProvider } from './providers/EnfantProvider';
import RouteProtegee from './routes/RouteProtegee';
import Navbar from '../shared/components/layout/Navbar';
import Footer from '../shared/components/layout/Footer';
import AppLayout from '../shared/components/layout/AppLayout';
import { ToastProvider } from '../shared/components/ui';
import BandeauHorsLigne from '../shared/offline/BandeauHorsLigne';
import Home from '../features/home/pages/Home';
import Login from '../features/auth/pages/Login';
import DemandeOuverture from '../features/ecole/pages/DemandeOuverture';
import Dashboard from '../features/dashboard/pages/Dashboard';
import MonCompte from '../features/compte/pages/MonCompte';
import Notes from '../features/notes/pages/Notes';
import Devoirs from '../features/devoirs/pages/Devoirs';
import Presences from '../features/presences/pages/Presences';
import Communication from '../features/communication/pages/Communication';
import Finances from '../features/finances/pages/Finances';
import Comptes from '../features/administration/pages/Comptes';
import ModulesEtablissement from '../features/administration/pages/ModulesEtablissement';
import DemandesOuverture from '../features/administration/pages/DemandesOuverture';
import Enseignants from '../features/enseignants/pages/Enseignants';
import MesEnfants from '../features/parents/pages/MesEnfants';
import Absences from '../features/absences/pages/Absences';
import Bulletins from '../features/bulletins/pages/Bulletins';
import Agenda from '../features/agenda/pages/Agenda';
import Ressources from '../features/ressources/pages/Ressources';
import Discipline from '../features/discipline/pages/Discipline';
import Reinscription from '../features/reinscription/pages/Reinscription';
import NotFound from '../features/not-found/pages/NotFound';
import './App.css';

/** Pages du site public : barre de navigation vitrine + pied de page. */
const ROUTES_PUBLIQUES = ['/', '/connexion', '/demande-ouverture'];

/**
 * Choisit la mise en page : site vitrine pour les visiteurs (et pour les pages
 * publiques), espace de travail avec barre latérale une fois connecté.
 */
function Coquille({ children }) {
  const { estConnecte } = useAuth();
  const { pathname } = useLocation();

  if (estConnecte && !ROUTES_PUBLIQUES.includes(pathname)) {
    return <AppLayout>{children}</AppLayout>;
  }

  return (
    <div className="app-shell">
      <BandeauHorsLigne />
      <Navbar />
      <main className="app-content">{children}</main>
      <Footer />
    </div>
  );
}

Coquille.propTypes = {
  children: PropTypes.node.isRequired,
};

function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <EnfantProvider>
            <ModulesProvider>
              <Coquille>
                <Routes>
                  <Route path="/" element={<Home />} />
                  <Route path="/connexion" element={<Login />} />
                  <Route path="/demande-ouverture" element={<DemandeOuverture />} />
                  {/* Anciennes adresses d’inscription : redirigées vers la demande d’ouverture */}
                  <Route
                    path="/ecole/inscription"
                    element={<Navigate to="/demande-ouverture" replace />}
                  />
                  <Route
                    path="/rejoindre"
                    element={<Navigate to="/demande-ouverture" replace />}
                  />
                  <Route
                    path="/tableau-de-bord"
                    element={
                      <RouteProtegee>
                        <Dashboard />
                      </RouteProtegee>
                    }
                  />
                  <Route
                    path="/notes"
                    element={
                      <RouteProtegee>
                        <Notes />
                      </RouteProtegee>
                    }
                  />
                  <Route
                    path="/devoirs"
                    element={
                      <RouteProtegee>
                        <Devoirs />
                      </RouteProtegee>
                    }
                  />
                  <Route
                    path="/presences"
                    element={
                      <RouteProtegee>
                        <Presences />
                      </RouteProtegee>
                    }
                  />
                  <Route
                    path="/communication"
                    element={
                      <RouteProtegee>
                        <Communication />
                      </RouteProtegee>
                    }
                  />
                  <Route
                    path="/finances"
                    element={
                      <RouteProtegee>
                        <Finances />
                      </RouteProtegee>
                    }
                  />
                  <Route
                    path="/enseignants"
                    element={
                      <RouteProtegee>
                        <Enseignants />
                      </RouteProtegee>
                    }
                  />
                  <Route
                    path="/agenda"
                    element={
                      <RouteProtegee>
                        <Agenda />
                      </RouteProtegee>
                    }
                  />
                  <Route
                    path="/ressources"
                    element={
                      <RouteProtegee>
                        <Ressources />
                      </RouteProtegee>
                    }
                  />
                  <Route
                    path="/bulletins"
                    element={
                      <RouteProtegee>
                        <Bulletins />
                      </RouteProtegee>
                    }
                  />
                  <Route
                    path="/absences"
                    element={
                      <RouteProtegee>
                        <Absences />
                      </RouteProtegee>
                    }
                  />
                  <Route
                    path="/discipline"
                    element={
                      <RouteProtegee>
                        <Discipline />
                      </RouteProtegee>
                    }
                  />
                  <Route
                    path="/reinscription"
                    element={
                      <RouteProtegee>
                        <Reinscription />
                      </RouteProtegee>
                    }
                  />
                  <Route
                    path="/mes-enfants"
                    element={
                      <RouteProtegee>
                        <MesEnfants />
                      </RouteProtegee>
                    }
                  />
                  <Route
                    path="/administration/comptes"
                    element={
                      <RouteProtegee>
                        <Comptes />
                      </RouteProtegee>
                    }
                  />
                  <Route
                    path="/administration/modules"
                    element={
                      <RouteProtegee>
                        <ModulesEtablissement />
                      </RouteProtegee>
                    }
                  />
                  <Route
                    path="/administration/demandes"
                    element={
                      <RouteProtegee>
                        <DemandesOuverture />
                      </RouteProtegee>
                    }
                  />
                  <Route
                    path="/mon-compte"
                    element={
                      <RouteProtegee>
                        <MonCompte />
                      </RouteProtegee>
                    }
                  />
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </Coquille>
            </ModulesProvider>
          </EnfantProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

export default App;
