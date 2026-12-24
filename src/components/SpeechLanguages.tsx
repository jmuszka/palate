import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { fetcher } from "../lib/fetcher";

// Languages the backend can synthesize speech for, named as in the graph's
// `lang` values. null while the list is loading.
const SpeechLanguagesContext = createContext<Set<string> | null>(null);

// eslint-disable-next-line react-refresh/only-export-components
export const useSpeechLanguages = () => useContext(SpeechLanguagesContext);

// One request per URL for the app's lifetime, so StrictMode's double effect
// doesn't fetch twice. A failure resolves to an empty list: no pronunciation
// buttons is the safe default, and it isn't worth a toast.
const cache = new Map<string, Promise<Set<string>>>();

function loadLanguages(url: string): Promise<Set<string>> {
  let promise = cache.get(url);
  if (!promise) {
    promise = fetcher<{ languages?: unknown }>(url).then(
      ({ languages }) =>
        new Set(
          Array.isArray(languages)
            ? languages.filter((l): l is string => typeof l === "string")
            : [],
        ),
      () => new Set<string>(),
    );
    cache.set(url, promise);
  }
  return promise;
}

export default function SpeechLanguagesProvider({ children }: { children: ReactNode }) {
  const [languages, setLanguages] = useState<Set<string> | null>(null);

  useEffect(() => {
    let cancelled = false;
    void loadLanguages(`${import.meta.env.VITE_SERVER_URL}/api/v1/speech/languages`).then(
      (set) => !cancelled && setLanguages(set),
    );
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <SpeechLanguagesContext.Provider value={languages}>{children}</SpeechLanguagesContext.Provider>
  );
}
