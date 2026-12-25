import { useCallback, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";

type Loader<T> = (signal: AbortSignal) => Promise<T>;

export function useApiQuery<T>(load: Loader<T> | null) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(Boolean(load));
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dataRef = useRef<T | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  const execute = useCallback(
    async (loader: Loader<T> | null, mode: "initial" | "refresh" | "silent") => {
      if (!loader) {
        setLoading(false);
        return;
      }
      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;
      if (mode === "initial") setLoading(true);
      else if (mode === "refresh") setRefreshing(true);
      if (mode !== "silent") setError(null);

      try {
        const result = await loader(controller.signal);
        if (controller.signal.aborted) return;
        dataRef.current = result;
        setData(result);
        setError(null);
      } catch (caught) {
        if (controller.signal.aborted) return;
        setError(
          caught instanceof Error
            ? caught.message
            : "Something went wrong. Please try again.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [],
  );

  useFocusEffect(
    useCallback(() => {
      void execute(load, dataRef.current ? "silent" : "initial");
      return () => {
        controllerRef.current?.abort();
      };
    }, [execute, load]),
  );

  const refresh = useCallback(() => {
    void execute(load, "refresh");
  }, [execute, load]);

  const reload = useCallback(() => {
    void execute(load, dataRef.current ? "silent" : "initial");
  }, [execute, load]);

  return { data, loading, refreshing, error, refresh, reload };
}
