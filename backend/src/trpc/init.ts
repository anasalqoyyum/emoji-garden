import { initTRPC } from "@trpc/server";
import superjson from "superjson";

type Context = Record<string, never>;

export const createContext = (): Context => ({});

const t = initTRPC.context<Context>().create({
	transformer: superjson,
});

export const createTRPCRouter = t.router;
export const publicProcedure = t.procedure;
