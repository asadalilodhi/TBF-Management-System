import { useState } from 'react';
import Login from './Pages/Login.jsx';
import MainLayout from './Components/MainLayout.jsx';
import { RegistrationScreen } from './Components/RegistrationScreen.jsx';
import { PublicRequestAccess } from './Components/PublicRequestAccess.jsx';
import { UserProvider } from './Components/UserContext.jsx';
import { CampusProvider } from './Components/CampusContext.jsx';
import { AuditLogProvider } from './Components/AuditLogContext.jsx';
import { RegistrationProvider } from './Components/RegistrationContext.jsx';
import { ToastProvider } from './Components/ui/toast.jsx';

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(() => !!localStorage.getItem('token'));
  const [showRegistration, setShowRegistration] = useState(false);
  const [loggedInUser, setLoggedInUser] = useState(() => {
    const savedUser = localStorage.getItem('user');
    return savedUser ? JSON.parse(savedUser) : null;
  });
  const [initialCampus, setInitialCampus] = useState(() => localStorage.getItem('campus') || 'North Campus');

  const handleLogin = (user, campus) => {
    localStorage.setItem('user', JSON.stringify(user));
    localStorage.setItem('campus', campus || 'North Campus');
    setLoggedInUser(user);
    setInitialCampus(campus || 'North Campus');
    setIsAuthenticated(true);
  };

  return (
    <ToastProvider>
        {isAuthenticated ? (
          <UserProvider initialUser={loggedInUser}>
            <CampusProvider initialCampus={initialCampus}>
              <AuditLogProvider>
                <RegistrationProvider>
                  <MainLayout />
                </RegistrationProvider>
              </AuditLogProvider>
            </CampusProvider>
          </UserProvider>
        ) : showRegistration ? (
          <PublicRequestAccess onNavigateBack={() => setShowRegistration(false)} />
        ) : (
          <Login onLogin={handleLogin} onRegister={() => setShowRegistration(true)} />
        )}
    </ToastProvider>
  );
}

export default App;