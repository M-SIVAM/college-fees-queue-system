import { createContext, useContext, useState, useEffect } from 'react';

const AuthContext = createContext(null);

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [userType, setUserType] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Check for existing auth on mount
    const storedToken = localStorage.getItem('token');
    const storedUser = localStorage.getItem('user');
    const storedUserType = localStorage.getItem('userType');
    const storedUserId = localStorage.getItem('userId');

    if (storedToken && storedUser) {
      setToken(storedToken);
      const userData = JSON.parse(storedUser);
      // Ensure user has id
      if (!userData.id && storedUserId) {
        userData.id = storedUserId;
      }
      setUser(userData);
      setUserType(storedUserType);
    } else if (storedToken && storedUserId) {
      setToken(storedToken);
      setUser({ id: storedUserId });
      setUserType(storedUserType);
    }
    setLoading(false);
  }, []);

  const login = (authData, type) => {
    localStorage.setItem('token', authData.access_token);
    localStorage.setItem('userType', type);
    if (authData.user_id) {
      localStorage.setItem('userId', authData.user_id);
    }
    setToken(authData.access_token);
    setUserType(type);
    // Set initial user with id from auth response
    if (authData.user_id) {
      setUser({ id: authData.user_id });
    }
  };

  const setUserData = (userData) => {
    // Preserve existing id if not in new data
    const storedUserId = localStorage.getItem('userId');
    if (!userData.id && storedUserId) {
      userData.id = storedUserId;
    }
    localStorage.setItem('user', JSON.stringify(userData));
    setUser(userData);
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('userType');
    localStorage.removeItem('userId');
    setToken(null);
    setUser(null);
    setUserType(null);
  };

  const isAuthenticated = !!token;
  const isStudent = userType === 'student';
  const isAdmin = userType === 'admin';

  return (
    <AuthContext.Provider value={{
      user,
      userData: user,
      userType,
      token,
      loading,
      isAuthenticated,
      isStudent,
      isAdmin,
      login,
      logout,
      setUserData
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export default AuthContext;
