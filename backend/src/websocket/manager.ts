import type { WebSocket } from "ws";

export interface WebSocketMessage {
	type: "emoji-placed" | "connection-init";
	data: unknown;
}

interface ClientConnection {
	ws: WebSocket;
	userId: string;
}

export class WebSocketManager {
	private clients = new Map<string, ClientConnection>();

	addClient(userId: string, ws: WebSocket): void {
		this.clients.set(userId, { ws, userId });
		console.log(`✓ Client connected: ${userId}`);
	}

	removeClient(userId: string): void {
		this.clients.delete(userId);
		console.log(`✗ Client disconnected: ${userId}`);
	}

	broadcast(message: WebSocketMessage): void {
		const data = JSON.stringify(message);
		for (const { ws } of this.clients.values()) {
			if (ws.readyState === 1) {
				// WebSocket.OPEN
				ws.send(data);
			}
		}
	}

	broadcastToOthers(userId: string, message: WebSocketMessage): void {
		const data = JSON.stringify(message);
		for (const [id, { ws }] of this.clients.entries()) {
			if (id !== userId && ws.readyState === 1) {
				ws.send(data);
			}
		}
	}

	getClientCount(): number {
		return this.clients.size;
	}

	getAllClients(): string[] {
		return Array.from(this.clients.keys());
	}
}

export const wsManager = new WebSocketManager();
