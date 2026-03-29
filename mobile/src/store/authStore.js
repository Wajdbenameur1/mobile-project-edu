import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import api from '../services/api';
import { initSocket, disconnectSocket } from '../services/socket';

export const useAuthStore = create((set, get) => ({
  user: null,
  token: null,
  isLoading: true,

  // Connexion
  login: async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    await AsyncStorage.setItem('token', data.token);
    api.defaults.headers.common['Authorization'] = `Bearer ${data.token}`;
    // Initialiser le socket après login
    await initSocket();
    set({ user: data.user, token: data.token });
    return data.user;
  },

  // Déconnexion
  logout: async () => {
    await AsyncStorage.removeItem('token');
    delete api.defaults.headers.common['Authorization'];
    // Déconnecter le socket
    disconnectSocket();
    set({ user: null, token: null });
  },

  // Charger depuis le stockage au démarrage
  loadFromStorage: async () => {
    try {
      const token = await AsyncStorage.getItem('token');
      if (token) {
        api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
        const { data } = await api.get('/auth/me');
        // Reconnecter le socket au redémarrage
        await initSocket();
        set({ user: data, token, isLoading: false });
      } else {
        set({ isLoading: false });
      }
    } catch {
      await AsyncStorage.removeItem('token');
      set({ isLoading: false });
    }
  },

  // Mettre à jour le profil localement
  updateUser: (updates) => set((state) => ({ user: { ...state.user, ...updates } })),
}));