import React, { createContext, useContext, useSyncExternalStore, ReactNode } from 'react';
import {
  getAccessToken,
  subscribeSession,
  setTokens,
  clearTokens,
} from '../auth/tokenStorage';

interface AuthState {
  isAuthenticated: boolean;
  isLoading: boolean;
}

interface AuthContextType extends AuthState {
  login: (accessToken: string, refreshToken: string) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const isAuthenticated = useSyncExternalStore(subscribeSession, () => !!getAccessToken());

  return (
    <AuthContext.Provider value={{ isAuthenticated, isLoading: false, login: setTokens, logout: clearTokens }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
