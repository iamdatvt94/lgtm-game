import { createContext } from 'preact';
import { useContext, useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Puzzle, PuzzleTexts } from '../puzzles/types';
import { en } from './languages/en';
import { abouts, files } from './languages/files';
import { lookUp } from './languages/lookUp';
import type { LanguageFile, Texts } from './languages/types';

export const LANGUAGE_KEY = 'lgtm.language';
/** How long the first screen waits for a saved language before it shows English. */
const PATIENCE_MS = 1_500;
/** A file that has not come by now may never come. */
const GIVE_UP_MS = 10_000;

export interface Language extends Pick<LanguageFile, 'texts' | 'puzzles'> {
  code: string;
  refusals: Readonly<Record<string, string>>;
}

export const ENGLISH: Language = { code: 'en', texts: en, refusals: {}, puzzles: {} };

/** English first, then the others by their code. */
export const LANGUAGES = [
  { code: 'en', name: 'English', offer: '' },
  ...Object.entries(abouts).map(([path, about]) => ({ code: path.split('/')[1]!, ...about })),
];

/** The language of everything inside. Without a provider it is English. */
export const Spoken = createContext(ENGLISH);
export const useLanguage = (): Language => useContext(Spoken);
export const useTexts = (): Texts => useLanguage().texts;

/** Marks text that stays English in every language. Spread it on the element. */
export const IN_ENGLISH = { lang: 'en' };

type Told = Partial<PuzzleTexts> & Pick<Puzzle, 'title' | 'spec' | 'message' | 'explanation'>;

/** What a puzzle says in `language`, or in English, and then `lang` is what to put on the page. */
export function textsOf(
  { code, puzzles }: Language,
  puzzle: Puzzle,
): Told & { lang: 'en' | undefined } {
  const translation = puzzles[`../../../puzzles/${puzzle.id}/${code}.ts`];
  if (translation) return { ...translation, lang: undefined };
  const { title, spec, message, explanation, incident = '' } = puzzle;
  return { title, spec, message, explanation, incident, lang: code === 'en' ? undefined : 'en' };
}

/** Why an input was refused. What the browser or a new puzzle says is not in the lists. */
export function refusalIn(language: Language, puzzle: Puzzle, reason: string) {
  const text =
    lookUp(textsOf(language, puzzle).refusals ?? {}, reason) ?? lookUp(language.refusals, reason);
  return text === undefined ? { text: reason, ...IN_ENGLISH } : { text, lang: undefined };
}

/** The language and the writing, such as `zh-Hans`: a reader of one Chinese may not read the other. */
function writingOf(tag: string): string {
  try {
    const { language, script } = new Intl.Locale(tag).maximize();
    return `${language}-${script}`;
  } catch {
    return tag;
  }
}

/** The first language that the browser prefers and the game has. `null` when that is English. */
export function preferred<Known extends { code: string }>(
  wanted: readonly string[],
  known: readonly Known[],
): Known | null {
  for (const tag of wanted) {
    const match =
      known.find(({ code }) => code === tag) ??
      known.find(({ code }) => writingOf(code) === writingOf(tag));
    if (match) return match.code === 'en' ? null : match;
  }
  return null;
}

/** Accessing localStorage can itself throw, so callers pass a getter. */
type GetStorage = () => Pick<Storage, 'getItem' | 'setItem'>;

/** The language that the player chose, if this build has it. */
export function loadChoice(storage: GetStorage = () => localStorage): string | null {
  try {
    const saved = storage().getItem(LANGUAGE_KEY);
    return LANGUAGES.some(({ code }) => code === saved) ? saved : null;
  } catch {
    return null;
  }
}

function saveChoice(code: string): void {
  try {
    localStorage.setItem(LANGUAGE_KEY, code);
  } catch {
    // The choice lasts until the page closes.
  }
}

/** Rejects when the file does not come in time. */
async function load(code: string, patience = GIVE_UP_MS): Promise<Language> {
  if (code === 'en') return ENGLISH;
  let timer = 0;
  const giveUp = new Promise<never>((_, reject) => {
    timer = window.setTimeout(() => reject(new Error('The language did not come.')), patience);
  });
  const file = files[`./${code}/index.ts`]!();
  const { texts, refusals, puzzles } = await Promise.race([file, giveUp]).finally(() =>
    clearTimeout(timer),
  );
  return { code, texts, refusals, puzzles };
}

/** The language to start with, so that nobody sees the page change from English to their own. */
export const firstLanguage = (): Promise<Language> =>
  load(loadChoice() ?? 'en', PATIENCE_MS).catch(() => ENGLISH);

export interface Choice {
  language: Language;
  /** The language that was chosen last. Its file may still be on its way. */
  wanted: string;
  /** The name of the language that did not load. */
  failed: string | null;
  choose(code: string): void;
}

export function useChoice(first: Language): Choice {
  const [language, setLanguage] = useState(first);
  const [wanted, setWanted] = useState(first.code);
  const [failed, setFailed] = useState<string | null>(null);
  const latest = useRef({ code: first.code, wanted: first.code, saved: first.code });

  useLayoutEffect(() => {
    document.documentElement.lang = language.code;
    document.title = language.texts.page.title;
  }, [language]);

  const change = async (code: string, isPlayer: boolean) => {
    const now = latest.current;
    now.wanted = code;
    setWanted(code);
    setFailed(null);
    const next = await load(code).catch(() => null);
    // Another choice came in the meantime.
    if (now.wanted !== code) return;
    if (next) {
      now.code = code;
      // Only what the player chose here. A tab that follows another one could undo a later choice.
      if (isPlayer) {
        saveChoice(code);
        // Read again: when storage refuses, the old choice in it must not come back later.
        now.saved = loadChoice() ?? now.saved;
      }
      setLanguage(next);
    } else {
      now.wanted = now.code;
      setWanted(now.code);
      setFailed(LANGUAGES.find((one) => one.code === code)!.name);
    }
  };

  // Follows a choice in another tab, and at the start a file that was too slow for the first screen.
  useEffect(() => {
    const follow = () => {
      const saved = loadChoice();
      if (saved === null || saved === latest.current.saved) return;
      latest.current.saved = saved;
      void change(saved, false);
    };
    follow();
    addEventListener('storage', follow);
    document.addEventListener('visibilitychange', follow);
    return () => {
      removeEventListener('storage', follow);
      document.removeEventListener('visibilitychange', follow);
    };
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { language, wanted, failed, choose: (code) => void change(code, true) };
}
