import { z } from "zod";
import { createTRPCRouter, publicProcedure } from "./init";
import type { TRPCRouterRecord } from "@trpc/server";
import {
	getCanvasState,
	placeEmoji,
	getCanvasSize,
	clearCanvas,
} from "../services/canvas";
import { nanoid } from "nanoid";

const canvasRouter = {
	getState: publicProcedure.query(async () => {
		const state = await getCanvasState();
		return {
			canvasSize: getCanvasSize(),
			pixels: state,
		};
	}),

	placeEmoji: publicProcedure
		.input(
			z.object({
				x: z.number().int().min(0).max(999),
				y: z.number().int().min(0).max(999),
				emoji: z.string().min(1),
				userId: z.string(),
			}),
		)
		.mutation(async ({ input }) => {
			const result = await placeEmoji(
				input.x,
				input.y,
				input.emoji,
				input.userId,
			);
			return result;
		}),

	getCanvasSize: publicProcedure.query(async () => {
		return getCanvasSize();
	}),

	// Admin only - clear canvas
	clearCanvas: publicProcedure.mutation(async () => {
		await clearCanvas();
		return { success: true };
	}),

	// Generate a new user ID
	generateUserId: publicProcedure.query(() => {
		return { userId: nanoid() };
	}),
} satisfies TRPCRouterRecord;

export const trpcRouter = createTRPCRouter({
	canvas: canvasRouter,
});

export type TRPCRouter = typeof trpcRouter;
