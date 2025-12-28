import Fastify from "fastify";
import fastifyWebsocket from "@fastify/websocket";
import fastifyCors from "@fastify/cors";
import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { initRedis, closeRedis } from "./redis/client";
import { initializeCanvas } from "./services/canvas";
import { trpcRouter } from "./trpc/router";
import { wsManager } from "./websocket/manager";
import type { WebSocket } from "ws";

const PORT = parseInt(process.env.PORT || "3001", 10);

async function startServer() {
	// Initialize Redis
	await initRedis();
	await initializeCanvas();

	// Create Fastify instance
	const fastify = Fastify({
		logger: {
			level: "info",
		},
	});

	// Register plugins
	await fastify.register(fastifyCors, {
		origin: true,
		credentials: true,
	});

	await fastify.register(fastifyWebsocket);

	// tRPC endpoint
	fastify.post("/api/trpc/:path", async (request) => {
		return fetchRequestHandler({
			req: request as unknown as Request,
			router: trpcRouter,
			endpoint: "/api/trpc",
			createContext: () => ({}),
		});
	});

	// WebSocket endpoint
	fastify.get("/ws", { websocket: true }, async (socket: WebSocket) => {
		const userId = new URL(
			`http://localhost${socket.url || ""}`,
		).searchParams.get("userId");

		if (!userId) {
			socket.close(1008, "Missing userId");
			return;
		}

		wsManager.addClient(userId, socket);

		socket.on("message", (data: string) => {
			try {
				const message = JSON.parse(data);
				console.log(`Message from ${userId}:`, message);
				// Handle incoming messages if needed
			} catch (err) {
				console.error("Failed to parse message:", err);
			}
		});

		socket.on("close", () => {
			wsManager.removeClient(userId);
		});

		socket.on("error", (err: Error) => {
			console.error(`WebSocket error for ${userId}:`, err);
			wsManager.removeClient(userId);
		});
	});

	// Health check
	fastify.get("/health", async () => {
		return { status: "ok", clientCount: wsManager.getClientCount() };
	});

	// Start server
	try {
		await fastify.listen({ port: PORT, host: "0.0.0.0" });
		console.log(`✓ Server running on http://0.0.0.0:${PORT}`);
	} catch (err) {
		fastify.log.error(err);
		process.exit(1);
	}

	// Graceful shutdown
	const closeHandler = async () => {
		console.log("Shutting down gracefully...");
		await fastify.close();
		await closeRedis();
		process.exit(0);
	};

	process.on("SIGTERM", closeHandler);
	process.on("SIGINT", closeHandler);
}

startServer().catch((err) => {
	console.error("Failed to start server:", err);
	process.exit(1);
});
