import { BrowserRouter, Navigate, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './providers/AuthProvider';
import { ModulesProvider } from './providers/ModulesProvider';
import RouteProtegee from './routes/RouteProtegee';
import Navbar from '../shared/components/layout/Navbar';
import Footer from '../shared/components/layout/Footer';
import BandeauHorsLigne from '../shared/offline/BandeauHorsLigne';
import Home from '../features/home/pages/Home';
import Login from '../features/auth/pages/Login';
import InscriptionEcole from '../features/ecole/pages/InscriptionEcole';
import Dashboard from '../features/dashboard/pages/Dashboard';
import Notes from '../features/notes/pages/Notes';
import Devoirs from '../features/devoirs/pages/Devoirs';
import Presences from '../features/presences/pages/Presences';
import Communication from '../features/communication/pages/Communication';
import Finances from '../features/finances/pages/Finances';
import Comptes from '../features/administration/pages/Comptes';
import ModulesEtablissement from '../features/administration/pages/ModulesEtablissement';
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

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ModulesProvider>
          <div className="app-shell">
            <BandeauHorsLigne />
            <Navbar />
            <main className="app-content">
              <Routes>
                <Route path="/" element={<Home />} />
                <Route path="/connexion" element={<Login />} />
                <Route
                  path="/ecole/inscription"
                  element={<InscriptionEcole />}
                />
                {/* Ancienne inscription multi-rôles : redirigée vers l’espace école */}
                <Route
                  path="/rejoindre"
                  element={<Navigate to="/ecole/inscription" replace />}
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
                <Route path="*" element={<NotFound />} />
              </Routes>
            </main>
            <Footer />
          </div>
        </ModulesProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
