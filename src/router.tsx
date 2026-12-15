import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { sharedQueryStaleTime } from "./lib/shared-polling";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { staleTime: sharedQueryStaleTime() },
    },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
  });

  return router;
};
