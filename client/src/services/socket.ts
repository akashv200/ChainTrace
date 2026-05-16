import { io, type Socket } from "socket.io-client";

let socketInstance: Socket | null = null;

export function getSocket(): Socket {
  if (socketInstance) return socketInstance;
  socketInstance = io(import.meta.env.VITE_SOCKET_URL ?? "http://localhost:4000", {
    transports: ["websocket"],
    autoConnect: false
  });
  return socketInstance;
}
