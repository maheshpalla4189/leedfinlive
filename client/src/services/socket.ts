import { io } from 'socket.io-client';

export const socket = io('https://leedfinlive.onrender.com', {
  autoConnect: true,
  transports: ['websocket'],
});