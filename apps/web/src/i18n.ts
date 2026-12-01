// Typed dictionary-based localization. English is the canonical source of the
// exact strings in docs/requirements.md; Ukrainian only changes visible text.
// Reason Codes, Strategy Codes, stored values and API responses are not translated.

import type {
  Locale,
  ReasonCode,
  StrategyCode,
  StrategyFeedback,
  WarningKey,
} from './types.ts';

export interface Messages {
  attemptCleanupFailed: string;
  emptyDescription: string;
  tooLongDescription: string;
  missingReason: string;
  missingFeedback: string;
  storageUnavailable: string;
  corruptedData: string;
  emptyEntries: string;
  insightsEmpty: string;
  demoLoading: string;
  demoError: string;
}

export interface Dictionary {
  header: {
    backToTop: string;
    tagline: string;
    privateByDesign: string;
    language: string;
    theme: string;
    english: string;
    ukrainian: string;
    lightTheme: string;
    darkTheme: string;
  };
  hero: {
    badge: string;
    title: string;
    description: string;
  };
  steps: readonly { number: string; title: string; description: string }[];
  myEntries: {
    eyebrow: string;
    heading: string;
    description: string;
    entry: string;
    entries: string;
    formHeading: string;
    descriptionLabel: string;
    descriptionPlaceholder: string;
    reasonLabel: string;
    reasonPlaceholder: string;
    formHint: string;
    recordEntry: string;
    emptyHint: string;
  };
  demoData: {
    eyebrow: string;
    heading: string;
    description: string;
    searchLabel: string;
    reasonFilterLabel: string;
    sortLabel: string;
    allReasons: string;
    sortNewest: string;
    sortOldest: string;
    sortTitleAz: string;
    noResults: string;
    clearFilters: string;
    noData: string;
    noDataHint: string;
    strategy: string;
  };
  insights: {
    eyebrow: string;
    heading: string;
    description: string;
    emptyHint: string;
    reasonFrequency: string;
    personalEntry: string;
    personalEntries: string;
    barLabel: (reason: string, count: number, total: number) => string;
    chartHint: string;
  };
  privacy: {
    heading: string;
    description: string;
    bullets: readonly string[];
  };
  auth: {
    guestHeading: string;
    accountHeading: string;
    guestHint: string;
    accountHint: string;
    signInTitle: string;
    registerTitle: string;
    verifyTitle: string;
    requestResetTitle: string;
    resetTitle: string;
    nameLabel: string;
    emailLabel: string;
    passwordLabel: string;
    newPasswordLabel: string;
    signInAction: string;
    signUpAction: string;
    close: string;
    signOutAction: string;
    retry: string;
    createAccountAction: string;
    resendVerificationAction: string;
    sendResetAction: string;
    resetAction: string;
    forgotPassword: string;
    haveAccount: string;
    needAccount: string;
    registerLink: string;
    checkEmail: string;
    emailVerified: string;
    resetLinkSent: string;
    passwordReset: string;
    verifyingSession: string;
    sessionExpired: string;
    accountLoading: string;
    accountLoadError: string;
    accountSaveError: string;
    invalidToken: string;
    tokenExpired: string;
    unverifiedEmail: string;
    invalidCredentials: string;
    userExists: string;
    rateLimited: string;
    genericError: string;
  };
  guestImport: {
    heading: string;
    description: string;
    snapshot: (entries: number, attempts: number) => string;
    review: string;
    confirmation: string;
    confirm: string;
    cancel: string;
    pending: string;
    success: string;
    entryResult: (imported: number, skipped: number) => string;
    attemptResult: (imported: number, skipped: number) => string;
    error: string;
  };
  entryCard: {
    deletion: Record<'open' | 'title' | 'description' | 'cancel' | 'confirm' | 'pending' | 'error', string>;
    recorded: string;
    strategySuggestion: string;
    strategyFeedback: string;
    savedFeedback: string;
    feedbackRecorded: string;
    getStrategy: string;
    saveFeedback: string;
  };
  footer: {
    note: string;
  };
  messages: Messages;
  reasonLabels: Record<ReasonCode, string>;
  strategyLabels: Record<StrategyCode, string>;
  feedbackLabels: Record<StrategyFeedback, string>;
}

const en: Dictionary = {
  header: {
    backToTop: 'UNSTUCK — back to top',
    tagline: 'A self-reflection tool',
    privateByDesign: 'Local data only',
    language: 'Language',
    theme: 'Theme',
    english: 'English',
    ukrainian: 'Ukrainian',
    lightTheme: 'Light theme',
    darkTheme: 'Dark theme',
  },
  hero: {
    badge: 'Start with the reason',
    title: 'See why you postpone tasks',
    description:
      'Record a postponed task, choose a possible reason, and try one practical next step. Basic Insights shows which reasons come up most often.',
  },
  steps: [
    { number: '01', title: 'Record', description: 'Add a task and choose a reason.' },
    { number: '02', title: 'Get a strategy', description: 'See one suggested next step.' },
    { number: '03', title: 'Reflect', description: 'Mark whether the strategy helped.' },
    { number: '04', title: 'Spot patterns', description: 'See which reasons appear most often.' },
  ],
  myEntries: {
    eyebrow: 'Workspace',
    heading: 'My entries',
    description: 'Only this browser stores these entries.',
    entry: 'entry',
    entries: 'entries',
    formHeading: 'New Procrastination Entry',
    descriptionLabel: 'Task Description',
    descriptionPlaceholder: 'e.g. Finish the report',
    reasonLabel: 'Procrastination Reason',
    reasonPlaceholder: 'Select a reason',
    formHint: 'Choose the reason that fits best.',
    recordEntry: 'Record entry',
    emptyHint: 'Add an entry to see a strategy and your reason patterns.',
  },
  demoData: {
    eyebrow: 'Fictional examples',
    heading: 'Demo Data',
    description: 'Fictional tasks with sample reasons and strategies.',
    searchLabel: 'Search demo tasks',
    reasonFilterLabel: 'Filter by reason',
    sortLabel: 'Sort demo tasks',
    allReasons: 'All reasons',
    sortNewest: 'Newest',
    sortOldest: 'Oldest',
    sortTitleAz: 'Title A–Z',
    noResults: 'No demo entries match your search.',
    clearFilters: 'Clear filters',
    noData: 'No examples yet.',
    noDataHint: 'Your own entries are unaffected.',
    strategy: 'Strategy:',
  },
  insights: {
    eyebrow: 'Patterns',
    heading: 'Basic Insights',
    description: 'Reason Frequency from your entries only.',
    emptyHint: 'Add a few entries to see which reasons appear most often.',
    reasonFrequency: 'Reason Frequency',
    personalEntry: 'personal entry',
    personalEntries: 'personal entries',
    barLabel: (reason, count, total) => `${reason}: ${count} of ${total} personal entries`,
    chartHint: 'Demo Data is never included in these counts.',
  },
  privacy: {
    heading: 'Your data stays local',
    description:
      'Personal entries, strategies and feedback are stored only in this browser. Demo Data is fictional.',
    bullets: [
      'No account needed',
      'Nothing personal is sent to a server',
      'Entries survive a refresh',
    ],
  },
  auth: {
    guestHeading: 'Guest mode',
    accountHeading: 'Account mode',
    guestHint: 'Guest entries stay in this browser unless you choose to copy them to an account.',
    accountHint: 'These entries are saved to your account. Local guest entries are untouched.',
    signInTitle: 'Sign in to your account',
    registerTitle: 'Create an account',
    verifyTitle: 'Verify your email',
    requestResetTitle: 'Reset your password',
    resetTitle: 'Choose a new password',
    nameLabel: 'Name',
    emailLabel: 'Email',
    passwordLabel: 'Password',
    newPasswordLabel: 'New password',
    signInAction: 'Sign in',
    signUpAction: 'Sign up',
    close: 'Close authentication dialog',
    signOutAction: 'Sign out',
    retry: 'Try again',
    createAccountAction: 'Create account',
    resendVerificationAction: 'Resend verification email',
    sendResetAction: 'Send reset link',
    resetAction: 'Reset password',
    forgotPassword: 'Forgot password?',
    haveAccount: 'Already have an account?',
    needAccount: 'Need an account?',
    registerLink: 'Register',
    checkEmail: 'Check your email to verify your address.',
    emailVerified: 'Email verified. You can sign in now.',
    resetLinkSent: 'If this email exists, check your inbox for the reset link.',
    passwordReset: 'Password reset. You can sign in now.',
    verifyingSession: 'Checking your session...',
    sessionExpired: 'Your session has expired. Please sign in again.',
    accountLoading: 'Loading your account entries...',
    accountLoadError: 'Could not load your account entries. Your guest entries are still available.',
    accountSaveError: 'Could not save that change. Please try again.',
    invalidToken: 'This link is invalid or has expired.',
    tokenExpired: 'This link has expired. Request a new one.',
    unverifiedEmail: 'Verify your email before signing in.',
    invalidCredentials: 'Email or password is incorrect.',
    userExists: 'An account with this email already exists.',
    rateLimited: 'Too many attempts. Please try again later.',
    genericError: 'Something went wrong. Please try again.',
  },
  guestImport: {
    heading: 'Import guest data',
    description: 'Copy guest records to your signed-in account. The originals stay in this browser.',
    snapshot: (entries, attempts) => `Procrastination Entries: ${entries}. Strategy Attempts: ${attempts}.`,
    review: 'Review guest import',
    confirmation: 'Import these records, including any saved Strategy Feedback?',
    confirm: 'Confirm import',
    cancel: 'Cancel',
    pending: 'Importing guest records…',
    success: 'Guest import complete.',
    entryResult: (imported, skipped) => `Procrastination Entries: ${imported} imported, ${skipped} skipped.`,
    attemptResult: (imported, skipped) => `Strategy Attempts: ${imported} imported, ${skipped} skipped.`,
    error: 'Could not confirm the import. Your guest records are unchanged. You can try again.',
  },
  entryCard: {
    deletion: {
      open: 'Delete entry',
      title: 'Delete this entry?',
      description: 'The entry and any Strategy Attempt and Strategy Feedback will be removed. This cannot be undone.',
      cancel: 'Cancel',
      confirm: 'Delete',
      pending: 'Deleting entry…',
      error: 'Could not confirm deletion. Please try again.',
    },
    recorded: 'Recorded',
    strategySuggestion: 'Strategy Suggestion',
    strategyFeedback: 'Strategy Feedback',
    savedFeedback: 'Saved Strategy Feedback:',
    feedbackRecorded: 'Feedback recorded:',
    getStrategy: 'Get strategy',
    saveFeedback: 'Save feedback',
  },
  footer: {
    note: 'A simple tool for understanding procrastination.',
  },
  messages: {
    attemptCleanupFailed: 'The entry was deleted, but its Strategy Attempt could not be removed from browser storage.',
    emptyDescription: 'Enter a task description.',
    tooLongDescription: 'Task description must be 500 characters or fewer.',
    missingReason: 'Choose a procrastination reason.',
    missingFeedback: 'Choose whether the strategy helped.',
    storageUnavailable:
      'Personal entries cannot be saved in this browser. Changes will last only until you close this tab.',
    corruptedData: 'Some saved entries could not be read and were skipped.',
    emptyEntries: 'You have no saved entries yet.',
    insightsEmpty: 'No personal entries yet, so there are no insights to show.',
    demoLoading: 'Loading Demo Data...',
    demoError: 'Could not load Demo Data. Your entries are still available.',
  },
  reasonLabels: {
    feeling_overwhelmed: 'Feeling overwhelmed',
    fear_of_failure: 'Fear of failure',
    low_motivation: 'Low motivation',
    not_knowing_where_to_start: 'Not knowing where to start',
    tiredness: 'Tiredness',
  },
  strategyLabels: {
    break_into_five_minute_step: 'Break the task into a five-minute step',
    write_imperfect_first_draft: 'Write an imperfect first draft',
    commit_to_two_minutes: 'Commit to just two minutes',
    write_down_first_concrete_action: 'Write down the first concrete action',
    take_short_restorative_break: 'Take a short restorative break',
  },
  feedbackLabels: {
    helped: 'Helped',
    partially_helped: 'Partially helped',
    not_helped: 'Did not help',
  },
};

const ua: Dictionary = {
  header: {
    backToTop: 'UNSTUCK — на початок сторінки',
    tagline: 'Інструмент саморефлексії',
    privateByDesign: 'Дані лише локально',
    language: 'Мова',
    theme: 'Тема',
    english: 'Англійська',
    ukrainian: 'Українська',
    lightTheme: 'Світла тема',
    darkTheme: 'Темна тема',
  },
  hero: {
    badge: 'Почніть із причини',
    title: 'Дізнайтеся, чому відкладаєте справи',
    description:
      'Запишіть відкладену справу, виберіть можливу причину та спробуйте один практичний крок. «Базові інсайти» показують найпоширеніші причини.',
  },
  steps: [
    { number: '01', title: 'Запис', description: 'Додайте справу й виберіть причину.' },
    { number: '02', title: 'Стратегія', description: 'Перегляньте одну пропозицію.' },
    { number: '03', title: 'Рефлексія', description: 'Зазначте, чи допомогла стратегія.' },
    { number: '04', title: 'Патерни', description: 'Побачте найпоширеніші причини.' },
  ],
  myEntries: {
    eyebrow: 'Робочий простір',
    heading: 'Мої записи',
    description: 'Ці записи зберігаються лише в цьому браузері.',
    entry: 'запис',
    entries: 'записів',
    formHeading: 'Новий запис',
    descriptionLabel: 'Опис справи',
    descriptionPlaceholder: 'наприклад, Закінчити звіт',
    reasonLabel: 'Причина прокрастинації',
    reasonPlaceholder: 'Виберіть причину',
    formHint: 'Виберіть причину, яка найбільше підходить.',
    recordEntry: 'Записати',
    emptyHint: 'Додайте запис, щоб побачити стратегію та повторювані причини.',
  },
  demoData: {
    eyebrow: 'Вигадані приклади',
    heading: 'Приклади',
    description: 'Вигадані справи з прикладами причин і стратегій.',
    searchLabel: 'Пошук завдань у прикладах',
    reasonFilterLabel: 'Фільтрувати за причиною',
    sortLabel: 'Сортувати приклади',
    allReasons: 'Усі причини',
    sortNewest: 'Найновіші',
    sortOldest: 'Найстаріші',
    sortTitleAz: 'За назвою А–Я',
    noResults: 'Жоден приклад не відповідає пошуку.',
    clearFilters: 'Скинути фільтри',
    noData: 'Прикладів поки немає.',
    noDataHint: 'Ваші записи доступні.',
    strategy: 'Стратегія:',
  },
  insights: {
    eyebrow: 'Патерни',
    heading: 'Базові інсайти',
    description: 'Частота причин за вашими записами.',
    emptyHint: 'Додайте кілька записів, щоб побачити найпоширеніші причини.',
    reasonFrequency: 'Частота причин',
    personalEntry: 'особистий запис',
    personalEntries: 'особистих записів',
    barLabel: (reason, count, total) => `${reason}: ${count} з ${total} особистих записів`,
    chartHint: 'Приклади не враховуються в цих підрахунках.',
  },
  privacy: {
    heading: 'Ваші дані залишаються локальними',
    description:
      'Особисті записи, стратегії та відгуки зберігаються лише в цьому браузері. Приклади вигадані.',
    bullets: [
      'Реєстрація не потрібна',
      'Особисте не надсилається на сервер',
      'Записи зберігаються після оновлення',
    ],
  },
  auth: {
    guestHeading: 'Гість',
    accountHeading: 'Обліковий запис',
    guestHint: 'Гостьові записи залишаються в цьому браузері, доки ви не вирішите скопіювати їх до облікового запису.',
    accountHint: 'Ці записи зберігаються у вашому обліковому записі. Локальні гостьові записи не змінюються.',
    signInTitle: 'Увійти до облікового запису',
    registerTitle: 'Створити обліковий запис',
    verifyTitle: 'Підтвердьте email',
    requestResetTitle: 'Скидання пароля',
    resetTitle: 'Виберіть новий пароль',
    nameLabel: 'Ім’я',
    emailLabel: 'Email',
    passwordLabel: 'Пароль',
    newPasswordLabel: 'Новий пароль',
    signInAction: 'Увійти',
    signUpAction: 'Зареєструватися',
    close: 'Закрити вікно входу',
    signOutAction: 'Вийти',
    retry: 'Спробувати ще раз',
    createAccountAction: 'Створити обліковий запис',
    resendVerificationAction: 'Надіслати лист підтвердження',
    sendResetAction: 'Надіслати посилання',
    resetAction: 'Скинути пароль',
    forgotPassword: 'Забули пароль?',
    haveAccount: 'Вже є обліковий запис?',
    needAccount: 'Немає облікового запису?',
    registerLink: 'Зареєструватися',
    checkEmail: 'Перевірте пошту, щоб підтвердити адресу.',
    emailVerified: 'Email підтверджено. Тепер ви можете увійти.',
    resetLinkSent: 'Якщо цей email існує, перевірте пошту для посилання на скидання.',
    passwordReset: 'Пароль змінено. Тепер ви можете увійти.',
    verifyingSession: 'Перевірка сеансу...',
    sessionExpired: 'Термін сеансу минув. Увійдіть знову.',
    accountLoading: 'Завантаження записів облікового запису...',
    accountLoadError: 'Не вдалося завантажити записи облікового запису. Гостьові записи доступні.',
    accountSaveError: 'Не вдалося зберегти зміну. Спробуйте ще раз.',
    invalidToken: 'Це посилання некоректне або його термін минув.',
    tokenExpired: 'Термін дії посилання минув. Запитайте нове.',
    unverifiedEmail: 'Підтвердьте email перед входом.',
    invalidCredentials: 'Неправильний email або пароль.',
    userExists: 'Обліковий запис з таким email уже існує.',
    rateLimited: 'Занадто багато спроб. Спробуйте пізніше.',
    genericError: 'Щось пішло не так. Спробуйте ще раз.',
  },
  guestImport: {
    heading: 'Імпорт гостьових даних',
    description: 'Скопіюйте гостьові записи до свого облікового запису. Оригінали залишаться в цьому браузері.',
    snapshot: (entries, attempts) => `Записи про прокрастинацію: ${entries}. Спроби застосувати стратегію: ${attempts}.`,
    review: 'Переглянути гостьові записи для імпорту',
    confirmation: 'Імпортувати ці записи разом зі збереженими відгуками про стратегії?',
    confirm: 'Підтвердити імпорт',
    cancel: 'Скасувати',
    pending: 'Імпортуємо гостьові записи…',
    success: 'Імпорт гостьових записів завершено.',
    entryResult: (imported, skipped) => `Записи про прокрастинацію: імпортовано ${imported}, пропущено ${skipped}.`,
    attemptResult: (imported, skipped) => `Спроби застосувати стратегію: імпортовано ${imported}, пропущено ${skipped}.`,
    error: 'Не вдалося підтвердити імпорт. Гостьові записи не змінено. Можете спробувати ще раз.',
  },
  entryCard: {
    deletion: {
      open: 'Видалити запис',
      title: 'Видалити цей запис?',
      description: 'Запис, спробу застосувати стратегію та відгук буде видалено. Цю дію не можна скасувати.',
      cancel: 'Скасувати',
      confirm: 'Видалити',
      pending: 'Видаляємо запис…',
      error: 'Не вдалося підтвердити видалення. Спробуйте ще раз.',
    },
    recorded: 'Записано',
    strategySuggestion: 'Пропозиція стратегії',
    strategyFeedback: 'Відгук про стратегію',
    savedFeedback: 'Збережений відгук:',
    feedbackRecorded: 'Відгук записано:',
    getStrategy: 'Отримати стратегію',
    saveFeedback: 'Зберегти відгук',
  },
  footer: {
    note: 'Простий інструмент для розуміння прокрастинації.',
  },
  messages: {
    attemptCleanupFailed: 'Запис видалено, але не вдалося видалити спробу застосувати стратегію зі сховища браузера.',
    emptyDescription: 'Введіть опис справи.',
    tooLongDescription: 'Опис справи має бути не довший за 500 символів.',
    missingReason: 'Виберіть причину прокрастинації.',
    missingFeedback: 'Вкажіть, чи допомогла стратегія.',
    storageUnavailable:
      'Особисті записи неможливо зберегти в цьому браузері. Зміни зберігатимуться лише до закриття цієї вкладки.',
    corruptedData: 'Деякі збережені записи не вдалося прочитати, тому їх пропущено.',
    emptyEntries: 'У вас ще немає збережених записів.',
    insightsEmpty: 'Особистих записів ще немає, тому немає чого показувати.',
    demoLoading: 'Завантаження прикладів...',
    demoError: 'Не вдалося завантажити приклади. Ваші записи доступні.',
  },
  reasonLabels: {
    feeling_overwhelmed: 'Відчуття перевантаження',
    fear_of_failure: 'Страх невдачі',
    low_motivation: 'Низька мотивація',
    not_knowing_where_to_start: 'Незнання, з чого почати',
    tiredness: 'Втома',
  },
  strategyLabels: {
    break_into_five_minute_step: 'Розбийте справу на п’ятихвилинний крок',
    write_imperfect_first_draft: 'Напишіть перший, недосконалий варіант',
    commit_to_two_minutes: 'Присвятіть лише дві хвилини',
    write_down_first_concrete_action: 'Запишіть першу конкретну дію',
    take_short_restorative_break: 'Зробіть коротку перерву на відпочинок',
  },
  feedbackLabels: {
    helped: 'Допомогло',
    partially_helped: 'Частково допомогло',
    not_helped: 'Не допомогло',
  },
};

export const dictionaries: Readonly<Record<Locale, Dictionary>> = { en, ua };

export function translate(locale: Locale): Dictionary {
  return dictionaries[locale];
}

export function messagesFor(locale: Locale): Messages {
  return dictionaries[locale].messages;
}

export function warningMessage(locale: Locale, warning: WarningKey): string {
  return messagesFor(locale)[warning];
}
