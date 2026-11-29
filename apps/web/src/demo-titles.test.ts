import { describe, expect, it } from 'vitest';
import { demoTitle, demoTitleKeys, type DemoTitleKey } from './demo-titles.ts';

const expected: readonly { seedKey: DemoTitleKey; en: string; ua: string }[] = [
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

describe('frontend-only Demo Data title translations', () => {
  it('covers all 14 fictional titles with natural Ukrainian text', () => {
    expect(demoTitleKeys).toHaveLength(14);
    expect(expected.map((row) => row.seedKey)).toEqual([...demoTitleKeys]);

    for (const row of expected) {
      expect(demoTitle({ taskDescription: row.en }, 'en')).toBe(row.en);
      expect(demoTitle({ taskDescription: row.en }, 'ua')).toBe(row.ua);
      expect(row.ua).not.toBe(row.en);
    }
  });

  it('prefers an explicit seedKey when one is available', () => {
    const entry = { taskDescription: 'A changed English title', seedKey: 'demo-001' };

    expect(demoTitle(entry, 'en')).toBe('A changed English title');
    expect(demoTitle(entry, 'ua')).toBe('Почати підготовку до іспиту з математики');
  });

  it('falls back to the received title for unknown or unrecognized entries', () => {
    expect(demoTitle({ taskDescription: 'Personal task' }, 'ua')).toBe('Personal task');
    expect(
      demoTitle({ taskDescription: 'Clean my apartment', seedKey: 'not-a-seed-key' }, 'ua'),
    ).toBe('Прибрати в квартирі');
  });
});
