// tr(): the app's text in the reader's interface language (decision log Impl-2 #67). The Spanish text is the
// key, so a screen still reads as it did, and en.ts holds the English for every key: a key missing from en.ts
// does not compile. Placeholders are {0}, {1}, … in both languages, in whatever order each language needs.
import { en } from './en';
import { uiLanguage } from './language';

export type TextKey = keyof typeof en;

export function tr(key: TextKey, ...args: unknown[]): string {
  const text: string = uiLanguage() === 'en' ? en[key] : key;
  return args.length ? text.replace(/\{(\d+)\}/g, (_, i: string) => String(args[Number(i)])) : text;
}
