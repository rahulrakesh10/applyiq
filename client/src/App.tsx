import { useState, useEffect } from 'react';
import { Auth } from './pages/Auth';
import { Dashboard } from './pages/Dashboard';
import { getAuthToken, removeAuthToken } from './utils/api';

interface User {
  id: string;
  email: string;
}

function App() {
  const [token, setToken] = useState<string | null>(getAuthToken());
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    const savedUser = localStorage.getItem('applyiq_user');
    if (token && savedUser) {
      setUser(JSON.parse(savedUser));
    } else if (!token) {
      handleLogout();
    }
  }, [token]);

  const handleAuthSuccess = (newToken: string, activeUser: User) => {
    setToken(newToken);
    setUser(activeUser);
    localStorage.setItem('applyiq_user', JSON.stringify(activeUser));
  };

  const handleLogout = () => {
    removeAuthToken();
    localStorage.removeItem('applyiq_user');
    setToken(null);
    setUser(null);
  };

  return (
    <>
      {token && user ? (
        <Dashboard user={user} onLogout={handleLogout} />
      ) : (
        <Auth onAuthSuccess={handleAuthSuccess} />
      )}
    </>
  );
}

export default App;
