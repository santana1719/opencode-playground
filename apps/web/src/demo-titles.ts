// Frontend-only translations for the 14 fictional Demo Data titles in
// data/seed.json. The API contract does not expose seedKey, so the canonical
// English title is the fallback identifier. If a response ever includes the
// immutable seedKey, it wins. Personal entries never pass through this module.

import type { Locale } from './types.ts';

export const demoTitleKeys = [
  'demo-001',
  'demo-002',
  'demo-003',
  'demo-004',
  'demo-005',
  'demo-006',
  'demo-007',
  'demo-008',
  'demo-009',
  'demo-010',
  'demo-011',
  'demo-012',
  'demo-013',
  'demo-014',
] as const;

export type DemoTitleKey = (typeof demoTitleKeys)[number];

interface DemoTitle {
  seedKey: DemoTitleKey;
  en: string;
  ua: string;
}

const titles: readonly DemoTitle[] = [
  {
    seedKey: 'demo-001',
    en: 'Start studying for a mathematics exam',
    ua: 'Почати підготовку до іспиту з математики',
  },
  {
    seedKey: 'demo-002',
    en: 'Send an important email to my teacher',
    ua: 'Надіслати важливий лист викладачеві',
  },
  {
    seedKey: 'demo-003',
    en: 'Organize my study materials',
    ua: 'Навести порядок у навчальних матеріалах',
  },
  {
    seedKey: 'demo-004',
    en: 'Prepare a presentation',
    ua: 'Підготувати презентацію',
  },
  {
    seedKey: 'demo-005',
    en: 'Clean my apartment',
    ua: 'Прибрати в квартирі',
  },
  {
    seedKey: 'demo-006',
    en: 'Finish a programming assignment',
    ua: 'Закінчити завдання з програмування',
  },
  {
    seedKey: 'demo-007',
    en: 'Practice speaking a foreign language',
    ua: 'Практикувати розмовну іноземну мову',
  },
  {
    seedKey: 'demo-008',
    en: 'Review lecture notes after a long day',
    ua: 'Переглянути конспекти лекцій після довгого дня',
  },
  {
    seedKey: 'demo-009',
    en: 'Create a detailed presentation about an unfamiliar subject that requires reading several long research articles, comparing different sources, organizing the information into logical sections, preparing visual examples, writing speaker notes, and checking every reference before submitting the final version',
    ua: 'Підготувати детальну презентацію на незнайому тему: прочитати кілька довгих наукових статей, порівняти джерела, структурувати інформацію, підготувати приклади, написати тези для виступу й перевірити всі посилання перед здачею',
  },
  {
    seedKey: 'demo-010',
    en: 'Apply for an internship',
    ua: 'Подати заявку на стажування',
  },
  {
    seedKey: 'demo-011',
    en: 'Start a new web development project',
    ua: 'Почати новий проєкт веброзробки',
  },
  {
    seedKey: 'demo-012',
    en: 'Sort and organize old documents',
    ua: 'Впорядкувати старі документи',
  },
  {
    seedKey: 'demo-013',
    en: 'Complete a reading assignment',
    ua: 'Виконати завдання з читання',
  },
  {
    seedKey: 'demo-014',
    en: 'Plan the first steps of a personal project',
    ua: 'Спланувати перші кроки особистого проєкту',
  },
];

const uaBySeedKey: Readonly<Record<DemoTitleKey, string>> = Object.fromEntries(
  titles.map((title) => [title.seedKey, title.ua]),
) as Record<DemoTitleKey, string>;

const seedKeyByEnglish: Readonly<Record<string, DemoTitleKey>> = Object.fromEntries(
  titles.map((title) => [title.en, title.seedKey]),
);

function isDemoTitleKey(value: unknown): value is DemoTitleKey {
  return typeof value === 'string' && Object.hasOwn(uaBySeedKey, value);
}

function resolveSeedKey(entry: { taskDescription: string; seedKey?: unknown }): DemoTitleKey | null {
  if (isDemoTitleKey(entry.seedKey)) return entry.seedKey;
  return seedKeyByEnglish[entry.taskDescription] ?? null;
}

export function demoTitle(
  entry: { taskDescription: string; seedKey?: unknown },
  locale: Locale,
): string {
  if (locale === 'en') return entry.taskDescription;
  const seedKey = resolveSeedKey(entry);
  return seedKey === null ? entry.taskDescription : uaBySeedKey[seedKey];
}
