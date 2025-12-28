import { z } from "zod";

import { createTRPCRouter, publicProcedure } from "./init";

import type { TRPCRouterRecord } from "@trpc/server";

const todos = [
	{ id: 1, name: "Get groceries" },
	{ id: 2, name: "Buy a new phone" },
	{ id: 3, name: "Finish the project" },
];

const todosRouter = {
	list: publicProcedure.query(() => todos),
	add: publicProcedure
		.input(z.object({ name: z.string() }))
		.mutation(({ input }) => {
			const newTodo = { id: todos.length + 1, name: input.name };
			todos.push(newTodo);
			return newTodo;
		}),
} satisfies TRPCRouterRecord;

const canvasRouter = {
	getState: publicProcedure.query(async () => {
		const response = await fetch("/api/trpc/canvas.getState", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({}),
		});
		return response.json();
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
			const response = await fetch("/api/trpc/canvas.placeEmoji", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ 0: input }),
			});
			const data = await response.json();
			return data[0];
		}),

	generateUserId: publicProcedure.query(async () => {
		const response = await fetch("/api/trpc/canvas.generateUserId", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({}),
		});
		const data = await response.json();
		return data[0];
	}),
} satisfies TRPCRouterRecord;

export const trpcRouter = createTRPCRouter({
	todos: todosRouter,
	canvas: canvasRouter,
});
export type TRPCRouter = typeof trpcRouter;
