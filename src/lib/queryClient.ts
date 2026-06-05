import { QueryClient, MutationCache, isServer } from "@tanstack/react-query";
import { errorMessage } from "@/lib/errors";

function makeQueryClient() {
  return new QueryClient({
    // Central capture point for every write failure. Today this logs (so a
    // failed write — e.g. a connectivity blip to the backend — is never silent);
    // it's also the seam a global "couldn't save" toast will subscribe to once
    // that design lands. Per-surface UX (board rollback, create-project error)
    // is handled at the call sites.
    mutationCache: new MutationCache({
      onError: (error) => {
        console.error("[mutation failed]", errorMessage(error) || error);
      },
    }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        // Keep recently-visited page data in memory longer so back-navigation
        // (project → board → back) restores from cache instead of refetching.
        // Stale queries still background-refetch on remount — no freshness change.
        gcTime: 10 * 60 * 1000,
        refetchOnWindowFocus: false,
        retry: 1,
      },
    },
  });
}

let browserQueryClient: QueryClient | undefined;

// One client per request on the server; a single shared client in the browser.
export function getQueryClient() {
  if (isServer) return makeQueryClient();
  if (!browserQueryClient) browserQueryClient = makeQueryClient();
  return browserQueryClient;
}
