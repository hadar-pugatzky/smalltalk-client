import { Reads } from './read-receipts.util';
import { newCondition, newGroup } from './query.engine';
import { QueryCondition, QueryGroup, QueryNode } from '../types/query.types';
import { SavedSearch } from '../types/saved-searches.types';

/* ============================================================
   Saved searches (mine + team-shared), alerts and alert triggers — seed data.
   ============================================================ */
function makeTree(operator: 'AND' | 'OR', conditions: QueryNode[]): QueryGroup {
  const group = newGroup(operator);
  group.children = conditions;
  return group;
}
function makeCondition(field: string, operator: string, patch?: Partial<QueryCondition>): QueryCondition {
  return Object.assign(newCondition(field), { operator }, patch || {});
}

export const SEED_SEARCHES: SavedSearch[] = [
  {
    id: 's1',
    name: 'משלוחים ומספרי מעקב',
    appId: 'wm',
    contacts: [],
    rooms: [],
    note: 'כל אזכור של משלוח יחד עם מספר מעקב',
    created: '12.06.24',
    lastRun: 'היום 08:20',
    hits: 14,
    pinned: true,
    queue: { state: 'running', pending: 0, next: 'כל 15 דקות', progress: 62 },
    tree: makeTree('AND', [
      makeCondition('content', 'all', { words: ['משלוח'] }),
      makeTree('OR', [
        makeCondition('content', 'any', { words: ['מעקב', 'tracking'] }),
        makeCondition('attachment', 'hasAny'),
      ]),
    ]),
  },
  {
    id: 's2',
    name: 'תשלומים במזומן',
    appId: 'wm',
    contacts: [],
    rooms: [],
    note: 'מזומן / העברה + קובץ מצורף',
    created: '02.07.24',
    lastRun: 'אתמול 22:10',
    hits: 9,
    pinned: true,
    queue: { state: 'pending', pending: 6, next: 'כל שעה' },
    tree: makeTree('AND', [
      makeCondition('content', 'any', { words: ['מזומן', 'העברה', 'כסף'] }),
      makeCondition('attachment', 'hasAny'),
    ]),
  },
  {
    id: 's3',
    name: 'חלקי חילוף — מקור רוסי',
    appId: 'tg,sg',
    contacts: [],
    rooms: [],
    note: 'הודעות ברוסית על חלקים ומשלוחים',
    created: '18.07.24',
    lastRun: 'לפני 3 ימים',
    hits: 6,
    queue: { state: 'queued', pending: 2, next: 'בתור — מקום 2' },
    tree: makeTree('AND', [
      makeCondition('content', 'any', { words: ['запчасти', 'משלוח'] }),
      makeCondition('content', 'all', { words: ['доставка'] }),
    ]),
  },
  {
    id: 's4',
    name: 'קבצים מאיתן',
    appId: 'tg',
    contacts: [],
    rooms: [],
    note: 'כל הודעה עם קובץ שנשלחה מאיתן',
    created: '30.07.24',
    lastRun: 'לפני שבוע',
    hits: 4,
    queue: { state: 'idle', pending: 0, next: 'ידני' },
    tree: makeTree('AND', [
      makeCondition('sender', 'isOneOf', { values: ['eitan'] }),
      makeCondition('attachment', 'hasAny'),
    ]),
  },
];
(() => {
  const names: string[] = [
    'איסוף מנמל אשדוד',
    'ציוד אלקטרוני מסין',
    'פגישות בתל אביב',
    'הזמנות דחופות',
    'כתובות למשלוח',
    'מספרי טלפון זרים',
    'שיחות על חוזים',
    'קבלות וחשבוניות',
    'תיאום הובלה',
    'מחירונים ששותפו',
    'קודי אימות',
    'רכבים והשכרות',
    'טיסות ומלונות',
    'העברות קריפטו',
    'ספקים מטורקיה',
    'מסמכי מכס',
    'תמונות של מוצרים',
    'הודעות קוליות ארוכות',
    'קישורים חיצוניים',
    'שמות קוד',
    'אזכור “המחסן”',
    'מיקומים ששותפו',
    'הודעות שנמחקו',
    'קבוצות חדשות',
    'מועדי אספקה',
    'בקשות תשלום',
    'ביטולי הזמנה',
    'צילומי מסך',
    'שיחות לילה',
    'אזכורי בנקים',
    'חשבונות IBAN',
    'תיאום פגישה בחו״ל',
    'מילות מפתח ברוסית',
    'מילות מפתח בערבית',
    'קבצי PDF',
    'קבצי אקסל',
    'אנשי קשר חדשים',
    'הודעות מועברות',
    'סטיקרים חשודים',
    'תיוגים של @admin',
  ];
  const wordSets: string[][] = [
    ['נמל', 'מכולה'],
    ['אלקטרוניקה', 'shenzhen'],
    ['פגישה', 'ת״א'],
    ['דחוף', 'עכשיו'],
    ['כתובת', 'רחוב'],
    ['+44', '+7'],
    ['חוזה', 'חתימה'],
    ['קבלה', 'חשבונית'],
    ['הובלה', 'משאית'],
    ['מחיר', 'הצעה'],
  ];
  const lastRunLabels = [
    'היום 09:12',
    'אתמול 18:40',
    'לפני 2 ימים',
    'לפני 4 ימים',
    'לפני שבוע',
    'לפני שבועיים',
    'לפני חודש',
  ];
  const appKeys = ['wm', 'tg', 'sg', 'wm,tg', 'tg,sg'];
  names.forEach((name, index) =>
    SEED_SEARCHES.push({
      id: 'sx' + index,
      name,
      appId: appKeys[index % appKeys.length],
      contacts: [],
      rooms: [],
      note: '',
      created: ((index % 27) + 1).toString().padStart(2, '0') + '.0' + ((index % 8) + 1) + '.24',
      lastRun: lastRunLabels[index % lastRunLabels.length],
      hits: ((index * 7 + 3) % 41) + 1,
      pinned: index % 9 === 0,
      queue: { state: 'idle', pending: 0, next: 'ידני' },
      tree:
        index % 3 === 0
          ? makeTree('AND', [
              makeCondition('content', 'any', { words: wordSets[index % wordSets.length] }),
              makeCondition('attachment', 'hasAny'),
            ])
          : makeTree('AND', [makeCondition('content', 'any', { words: wordSets[index % wordSets.length] })]),
    }),
  );
})();

export const TEAM_SEARCHES: SavedSearch[] = [
  {
    id: 'ts1',
    name: 'העברות בנקאיות מחו״ל',
    appId: 'wm',
    owner: 'a_ro',
    shared: true,
    contacts: [],
    rooms: [],
    note: 'אזכור העברה בצירוף מסמך — בניית צוות כספים',
    created: '04.06.24',
    lastRun: 'היום 07:40',
    hits: 21,
    subscriberCount: 5,
    queue: { state: 'pending', pending: 3, next: 'כל 30 דקות' },
    tree: makeTree('AND', [
      makeCondition('content', 'any', { words: ['העברה', 'swift', 'iban'] }),
      makeCondition('attachment', 'hasAny'),
    ]),
  },
  {
    id: 'ts2',
    name: 'גיוס בקבוצות טלגרם',
    appId: 'tg',
    owner: 'a_ta',
    shared: true,
    contacts: [],
    rooms: [],
    note: 'פרופיל גיוס בקבוצות פתוחות',
    created: '21.06.24',
    lastRun: 'אתמול 19:05',
    hits: 12,
    subscriberCount: 3,
    queue: { state: 'running', pending: 0, next: 'כל שעה', progress: 38 },
    tree: makeTree('AND', [
      makeCondition('content', 'all', { words: ['הצטרפו'] }),
      makeTree('OR', [
        makeCondition('content', 'any', { words: ['קבוצה', 'ערוץ'] }),
        makeCondition('attachment', 'kindIs'),
      ]),
    ]),
  },
  {
    id: 'ts3',
    name: 'חלקים מספקים רוסיים — בניית צוות',
    appId: 'sg',
    owner: 'a_mi',
    shared: true,
    contacts: [],
    rooms: [],
    note: 'מעקב שיחות רקע עם דמיטרי',
    created: '09.07.24',
    lastRun: 'לפני יומיים',
    hits: 8,
    subscriberCount: 2,
    queue: { state: 'idle', pending: 0, next: 'ידני' },
    tree: makeTree('AND', [
      makeCondition('sender', 'isOneOf', { values: ['dmitri'] }),
      makeCondition('content', 'any', { words: ['запчасти', 'доставка'] }),
    ]),
  },
];
(() => {
  const topics = [
    'העברות כספים',
    'משלוחים',
    'פגישות',
    'חשבוניות',
    'מכולות',
    'רכבים',
    'טיסות',
    'קריפטו',
    'מסמכי מכס',
    'ספקים',
    'שיחות לילה',
    'קבצים מצורפים',
    'מיקומים',
    'קודי אימות',
    'הזמנות',
    'חוזים',
    'אנשי קשר חדשים',
    'הודעות קוליות',
    'צילומי מסך',
    'קבוצות פתוחות',
  ];
  const suffixes = [
    'מטורקיה',
    'מסין',
    'מאירופה',
    'בנמל חיפה',
    'בנמל אשדוד',
    'באילת',
    'בתל אביב',
    'בירושלים',
    'ברוסית',
    'בערבית',
    'באנגלית',
    '— מעקב שבועי',
    '— דחוף',
    '— רבעון 3',
    '— תיק 214',
    'מספקים חדשים',
    'מחו״ל',
    'בסופ״ש',
    'ממספרים זרים',
    'עם קבצי PDF',
  ];
  const wordSets: string[][] = [
    ['העברה', 'חשבון'],
    ['משלוח', 'מכולה'],
    ['פגישה', 'מחר'],
    ['חשבונית', 'קבלה'],
    ['נמל', 'שחרור'],
    ['רכב', 'השכרה'],
    ['טיסה', 'מלון'],
    ['btc', 'usdt'],
  ];
  const own = [...new Set(TEAM_SEARCHES.map((savedSearch) => savedSearch.owner))];
  const lastRunLabels = ['היום 08:20', 'אתמול 21:10', 'לפני 3 ימים', 'לפני שבוע', 'לפני חודש'];
  const appKeys = ['wm', 'tg', 'sg', 'wm,tg'];
  const counter = { count: 0 };
  suffixes.forEach((suffix, suffixIndex) =>
    topics.forEach((topic, topicIndex) => {
      if ((topicIndex + suffixIndex) % 3 === 2) {
        return;
      }
      const sequence = counter.count++;
      TEAM_SEARCHES.push({
        id: 'tx' + sequence,
        name: topic + ' ' + suffix,
        appId: appKeys[sequence % appKeys.length],
        owner: own[sequence % own.length],
        shared: true,
        contacts: [],
        rooms: [],
        note: '',
        created: ((sequence % 27) + 1).toString().padStart(2, '0') + '.0' + ((sequence % 9) + 1) + '.24',
        lastRun: lastRunLabels[sequence % lastRunLabels.length],
        hits: ((sequence * 11 + 5) % 57) + 1,
        subscriberCount: sequence % 6,
        queue: { state: 'idle', pending: 0, next: 'ידני' },
        tree: makeTree('AND', [makeCondition('content', 'any', { words: wordSets[sequence % wordSets.length] })]),
      });
    }),
  );
})();

export function analyst(id: string) {
  return Reads.byId[id] || { id, name: 'אנליסט', letter: '?', color: '#888', role: '' };
}
export function allSearches(state: { savedSearches: SavedSearch[] }): SavedSearch[] {
  return [...state.savedSearches, ...TEAM_SEARCHES];
}
