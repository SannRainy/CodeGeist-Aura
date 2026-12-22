import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

type Language = 'en' | 'id';
const preference = 'codegeist-aura.language';
const LanguageContext = createContext<{
  language: Language;
  setLanguage: (language: Language) => void;
} | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(() => {
    try {
      return localStorage.getItem(preference) === 'id' ? 'id' : 'en';
    } catch {
      return 'en';
    }
  });
  useEffect(() => {
    document.documentElement.lang = language;
    try {
      localStorage.setItem(preference, language);
    } catch {
      // Embedded browsers may restrict storage. The selection still works in memory.
    }
  }, [language]);
  return <LanguageContext.Provider value={{ language, setLanguage }}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('LanguageProvider is missing');
  return { ...context, t: (en: string, id: string) => context.language === 'en' ? en : id };
}
