import { createContext, useContext, type ReactNode } from "react";

// Languages the backend can synthesize speech for; null while loading.
const SpeechLanguagesContext = createContext<Set<string> | null>(null);

// eslint-disable-next-line react-refresh/only-export-components
export const useSpeechLanguages = () => useContext(SpeechLanguagesContext);

export default function SpeechLanguagesProvider({ children }: { children: ReactNode }) {
  return <SpeechLanguagesContext.Provider value={null}>{children}</SpeechLanguagesContext.Provider>;
}
