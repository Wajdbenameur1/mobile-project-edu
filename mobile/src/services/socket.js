import { io } from 'socket.io-client';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL } from './api';

const API_URL = API_BASE_URL;

let socket = null;

/**
 * Initialise la connexion Socket.io avec le token JWT.
 * À appeler une fois après le login dans authStore.
 */
export async function initSocket() {
  if (socket?.connected) return socket;

  const token = await AsyncStorage.getItem('token');
  if (!token) return null;

  socket = io(API_URL, {
    auth: { token },
    transports: ['websocket'],
    reconnection: true,
    reconnectionAttempts: 5,
    reconnectionDelay: 2000,
  });

  socket.on('connect', () => {
    console.log('🟢 Socket connecté:', socket.id);
  });

  socket.on('connect_error', (err) => {
    console.error('🔴 Socket erreur:', err.message);
  });

  socket.on('disconnect', (reason) => {
    console.log('🔴 Socket déconnecté:', reason);
  });

  return socket;
}

/**
 * Retourne l'instance socket existante (ou null si pas connecté).
 */
export function getSocket() {
  return socket;
}

/**
 * Déconnecte et réinitialise le socket (à appeler au logout).
 */
export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}