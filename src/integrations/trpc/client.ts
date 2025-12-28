import { createTRPCProxyClient, httpBatchLink } from "@trpc/client";
import superjson from "superjson";
import type { TRPCRouter } from "@/integrations/trpc/router";

export const trpc = createTRPCProxyClient<TRPCRouter>({
	links: [
		httpBatchLink({
			url: "/api/trpc",
			transformer: superjson,
		}),
	],
});
