import { createClient } from "redis";

const redisUrl = process.env.REDIS_URL || "redis://localhost:6379";
let client: ReturnType<typeof createClient> | null = null;

export async function initRedis() {
	client = createClient({
		url: redisUrl,
	});

	client.on("error", (err) => console.error("Redis error:", err));

	await client.connect();
	console.log("✓ Redis connected");
	return client;
}

export function getRedis() {
	if (!client) {
		throw new Error("Redis not initialized. Call initRedis() first.");
	}
	return client;
}

export async function closeRedis() {
	if (client) {
		await client.quit();
		client = null;
		console.log("✓ Redis disconnected");
	}
}
