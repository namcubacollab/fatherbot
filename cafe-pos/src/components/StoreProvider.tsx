"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { getStore, type DataStore } from "@/lib/store";
import { EMPTY_SNAPSHOT, type Scope, type Snapshot } from "@/lib/types";

type Ctx = { store: DataStore; data: Snapshot; error: string | null; refresh: () => Promise<void> };

const StoreCtx = createContext<Ctx | null>(null);

export function StoreProvider({ scope, children }: { scope: Scope; children: React.ReactNode }) {
  const store = useMemo(() => getStore(), []);
  const [data, setData] = useState<Snapshot>(EMPTY_SNAPSHOT);
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);

  const refresh = useCallback(async () => {
    const my = ++seq.current;
    try {
      const s = await store.load(scope);
      if (my === seq.current) {
        setData(s);
        setError(null);
      }
    } catch (e) {
      if (my === seq.current) setError(e instanceof Error ? e.message : String(e));
    }
  }, [store, scope]);

  useEffect(() => {
    refresh();
    const off = store.subscribe(scope, refresh);
    const onFocus = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      off();
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [store, scope, refresh]);

  return <StoreCtx.Provider value={{ store, data, error, refresh }}>{children}</StoreCtx.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreCtx);
  if (!ctx) throw new Error("useStore phải nằm trong StoreProvider");
  return ctx;
}
