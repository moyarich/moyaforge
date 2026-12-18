import { createContext, useContext, type ReactNode } from "react";
import type { CodeRuntime } from "../../runners/types.js";

const RuntimeContext = createContext<readonly CodeRuntime[]>([]);

/** Local registrations override inherited registrations by language. */
export function RuntimeProvider({
  runtimes,
  children,
}: {
  runtimes: readonly CodeRuntime[];
  children: ReactNode;
}) {
  const inherited = useRuntimeRegistry();
  return (
    <RuntimeContext.Provider value={[...runtimes, ...inherited]}>
      {children}
    </RuntimeContext.Provider>
  );
}

export function useRuntimeRegistry() {
  return useContext(RuntimeContext);
}
