import { getRedis } from "../redis/client";

const CANVAS_KEY = "canvas:emoji";
const CANVAS_SIZE = 1000;
const COOLDOWN_DURATION = 5 * 60; // 5 minutes in seconds
const COOLDOWN_PREFIX = "cooldown:";

export interface Pixel {
	x: number;
	y: number;
	emoji: string;
	timestamp: number;
}

export interface CanvasState {
	[key: string]: string; // x:y -> emoji
}

export async function initializeCanvas(): Promise<void> {
	const redis = getRedis();
	const exists = await redis.exists(CANVAS_KEY);
	if (!exists) {
		console.log("✓ Canvas initialized (empty)");
	}
}

export async function getCanvasState(): Promise<CanvasState> {
	const redis = getRedis();
	const canvas = await redis.hGetAll(CANVAS_KEY);
	return canvas as CanvasState;
}

export async function placeEmoji(
	x: number,
	y: number,
	emoji: string,
	uuid: string,
): Promise<{ success: boolean; error?: string; pixel?: Pixel }> {
	// Validate coordinates
	if (x < 0 || x >= CANVAS_SIZE || y < 0 || y >= CANVAS_SIZE) {
		return { success: false, error: "Coordinates out of bounds" };
	}

	// Validate emoji (simple check - should be a single character)
	if (!emoji || emoji.length === 0) {
		return { success: false, error: "Invalid emoji" };
	}

	// Check cooldown
	const redis = getRedis();
	const cooldownKey = `${COOLDOWN_PREFIX}${uuid}`;
	const lastPlacement = await redis.get(cooldownKey);

	if (lastPlacement) {
		const lastTime = parseInt(lastPlacement, 10);
		const now = Date.now();
		const remainingMs = lastTime + COOLDOWN_DURATION * 1000 - now;
		if (remainingMs > 0) {
			return {
				success: false,
				error: `Cooldown active. Try again in ${Math.ceil(remainingMs / 1000)}s`,
			};
		}
	}

	// Place emoji
	const pixelKey = `${x}:${y}`;
	const timestamp = Date.now();

	await redis.hSet(CANVAS_KEY, pixelKey, emoji);
	await redis.setEx(cooldownKey, COOLDOWN_DURATION, timestamp.toString());

	return {
		success: true,
		pixel: { x, y, emoji, timestamp },
	};
}

export async function getPixel(x: number, y: number): Promise<string | null> {
	const redis = getRedis();
	const pixelKey = `${x}:${y}`;
	const value = await redis.hGet(CANVAS_KEY, pixelKey);
	return value ?? null;
}

export async function clearCanvas(): Promise<void> {
	const redis = getRedis();
	await redis.del(CANVAS_KEY);
	console.log("✓ Canvas cleared");
}

export function getCanvasSize(): number {
	return CANVAS_SIZE;
}

export async function saveCavasSnapshot(): Promise<void> {
	const redis = getRedis();
	const canvas = await getCanvasState();
	// Store snapshot with timestamp
	const snapshot = JSON.stringify(canvas);
	await redis.set(`canvas:snapshot:${Date.now()}`, snapshot);
	console.log("✓ Canvas snapshot saved");
}
