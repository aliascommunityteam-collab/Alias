
import { QueryClient } from "@tanstack/react-query";
import {
  createBrowserHistory,
  createRouter,
} from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  const queryClient = new QueryClient();

  const history = createBrowserHistory();
  const originalSubscribe = history.subscribe.bind(history);

  // Defer history notifications until React finishes its current commit.
  history.subscribe = (listener) => {
    let isActive = true;

    const unsubscribe = originalSubscribe((event) => {
      queueMicrotask(() => {
        if (isActive) {
          listener(event);
        }
      });
    });

    return () => {
      isActive = false;
      unsubscribe();
    };
  };

  return createRouter({
    routeTree,
    history,
    basepath: "/admin",
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
  });
};
