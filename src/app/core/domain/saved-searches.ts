import { Reads } from './reads';
import { QCond, QGroup, QNode, newCond, newGroup } from './query-engine';

/* ============================================================
   Saved searches (mine + team-shared), alerts and alert triggers — seed data.
   ============================================================ */
export interface SearchQueueMeta { state: 'running' | 'queued' | 'pending' | 'idle'; pending: number; next: string; progress?: number; }
export interface SavedSearch {
  id: string; name: string; appId: string; contacts: string[]; rooms: string[]; note?: string; created: string; lastRun: string;
  hits: number; pinned?: boolean; queue?: SearchQueueMeta; tree: QGroup; owner?: string; shared?: boolean; subs?: number;
}
export interface Alert { id: string; name: string; searchId: string; channels: string[]; active: boolean; lastTrig: string; hits24: number; }

function mkTree(op: 'AND' | 'OR', conds: QNode[]): QGroup { const g = newGroup(op); g.children = conds; return g; }
function mkCond(field: string, op: string, patch?: Partial<QCond>): QCond { return Object.assign(newCond(field), { op }, patch || {}); }

export const SEED_SEARCHES: SavedSearch[] = [
  { id: 's1', name: 'משלוחים ומספרי מעקב', appId: 'wm', contacts: [], rooms: [],
    note: 'כל אזכור של משלוח יחד עם מספר מעקב', created: '12.06.24', lastRun: 'היום 08:20', hits: 14, pinned: true,
    queue: { state: 'running', pending: 0, next: 'כל 15 דקות', progress: 62 },
    tree: mkTree('AND', [
      mkCond('content', 'all', { words: ['משלוח'] }),
      mkTree('OR', [mkCond('content', 'any', { words: ['מעקב', 'tracking'] }), mkCond('attachment', 'hasAny')]),
    ]) },
  { id: 's2', name: 'תשלומים במזומן', appId: 'wm', contacts: [], rooms: [],
    note: 'מזומן / העברה + קובץ מצורף', created: '02.07.24', lastRun: 'אתמול 22:10', hits: 9, pinned: true,
    queue: { state: 'pending', pending: 6, next: 'כל שעה' },
    tree: mkTree('AND', [
      mkCond('content', 'any', { words: ['מזומן', 'העברה', 'כסף'] }),
      mkCond('attachment', 'hasAny'),
    ]) },
  { id: 's3', name: 'חלקי חילוף — מקור רוסי', appId: 'tg,sg', contacts: [], rooms: [],
    note: 'הודעות ברוסית על חלקים ומשלוחים', created: '18.07.24', lastRun: 'לפני 3 ימים', hits: 6,
    queue: { state: 'queued', pending: 2, next: 'בתור — מקום 2' },
    tree: mkTree('AND', [
      mkCond('content', 'any', { words: ['запчасти', 'משלוח'] }),
      mkCond('content', 'all', { words: ['доставка'] }),
    ]) },
  { id: 's4', name: 'קבצים מאיתן', appId: 'tg', contacts: [], rooms: [],
    note: 'כל הודעה עם קובץ שנשלחה מאיתן', created: '30.07.24', lastRun: 'לפני שבוע', hits: 4,
    queue: { state: 'idle', pending: 0, next: 'ידני' },
    tree: mkTree('AND', [
      mkCond('sender', 'isOneOf', { values: ['eitan'] }),
      mkCond('attachment', 'hasAny'),
    ]) },
];
(() => {
  const N: string[] = ['איסוף מנמל אשדוד','ציוד אלקטרוני מסין','פגישות בתל אביב','הזמנות דחופות','כתובות למשלוח','מספרי טלפון זרים','שיחות על חוזים','קבלות וחשבוניות','תיאום הובלה','מחירונים ששותפו','קודי אימות','רכבים והשכרות','טיסות ומלונות','העברות קריפטו','ספקים מטורקיה','מסמכי מכס','תמונות של מוצרים','הודעות קוליות ארוכות','קישורים חיצוניים','שמות קוד','אזכור “המחסן”','מיקומים ששותפו','הודעות שנמחקו','קבוצות חדשות','מועדי אספקה','בקשות תשלום','ביטולי הזמנה','צילומי מסך','שיחות לילה','אזכורי בנקים','חשבונות IBAN','תיאום פגישה בחו״ל','מילות מפתח ברוסית','מילות מפתח בערבית','קבצי PDF','קבצי אקסל','אנשי קשר חדשים','הודעות מועברות','סטיקרים חשודים','תיוגים של @admin'];
  const W: string[][] = [['נמל','מכולה'],['אלקטרוניקה','shenzhen'],['פגישה','ת״א'],['דחוף','עכשיו'],['כתובת','רחוב'],['+44','+7'],['חוזה','חתימה'],['קבלה','חשבונית'],['הובלה','משאית'],['מחיר','הצעה']];
  const R = ['היום 09:12','אתמול 18:40','לפני 2 ימים','לפני 4 ימים','לפני שבוע','לפני שבועיים','לפני חודש'];
  const A = ['wm','tg','sg','wm,tg','tg,sg'];
  N.forEach((name, i) => SEED_SEARCHES.push({
    id: 'sx' + i, name, appId: A[i % A.length], contacts: [], rooms: [], note: '',
    created: ((i % 27) + 1).toString().padStart(2, '0') + '.0' + ((i % 8) + 1) + '.24', lastRun: R[i % R.length],
    hits: (i * 7 + 3) % 41 + 1, pinned: i % 9 === 0, queue: { state: 'idle', pending: 0, next: 'ידני' },
    tree: i % 3 === 0
      ? mkTree('AND', [mkCond('content', 'any', { words: W[i % W.length] }), mkCond('attachment', 'hasAny')])
      : mkTree('AND', [mkCond('content', 'any', { words: W[i % W.length] })]),
  }));
})();

export const TEAM_SEARCHES: SavedSearch[] = [
  { id: 'ts1', name: 'העברות בנקאיות מחו״ל', appId: 'wm', owner: 'a_ro', shared: true, contacts: [], rooms: [],
    note: 'אזכור העברה בצירוף מסמך — בניית צוות כספים', created: '04.06.24', lastRun: 'היום 07:40', hits: 21, subs: 5,
    queue: { state: 'pending', pending: 3, next: 'כל 30 דקות' },
    tree: mkTree('AND', [
      mkCond('content', 'any', { words: ['העברה', 'swift', 'iban'] }),
      mkCond('attachment', 'hasAny'),
    ]) },
  { id: 'ts2', name: 'גיוס בקבוצות טלגרם', appId: 'tg', owner: 'a_ta', shared: true, contacts: [], rooms: [],
    note: 'פרופיל גיוס בקבוצות פתוחות', created: '21.06.24', lastRun: 'אתמול 19:05', hits: 12, subs: 3,
    queue: { state: 'running', pending: 0, next: 'כל שעה', progress: 38 },
    tree: mkTree('AND', [
      mkCond('content', 'all', { words: ['הצטרפו'] }),
      mkTree('OR', [mkCond('content', 'any', { words: ['קבוצה', 'ערוץ'] }), mkCond('attachment', 'kindIs')]),
    ]) },
  { id: 'ts3', name: 'חלקים מספקים רוסיים — בניית צוות', appId: 'sg', owner: 'a_mi', shared: true, contacts: [], rooms: [],
    note: 'מעקב שיחות רקע עם דמיטרי', created: '09.07.24', lastRun: 'לפני יומיים', hits: 8, subs: 2,
    queue: { state: 'idle', pending: 0, next: 'ידני' },
    tree: mkTree('AND', [
      mkCond('sender', 'isOneOf', { values: ['dmitri'] }),
      mkCond('content', 'any', { words: ['запчасти', 'доставка'] }),
    ]) },
];
(() => {
  const T = ['העברות כספים','משלוחים','פגישות','חשבוניות','מכולות','רכבים','טיסות','קריפטו','מסמכי מכס','ספקים','שיחות לילה','קבצים מצורפים','מיקומים','קודי אימות','הזמנות','חוזים','אנשי קשר חדשים','הודעות קוליות','צילומי מסך','קבוצות פתוחות'];
  const S = ['מטורקיה','מסין','מאירופה','בנמל חיפה','בנמל אשדוד','באילת','בתל אביב','בירושלים','ברוסית','בערבית','באנגלית','— מעקב שבועי','— דחוף','— רבעון 3','— תיק 214','מספקים חדשים','מחו״ל','בסופ״ש','ממספרים זרים','עם קבצי PDF'];
  const W: string[][] = [['העברה','חשבון'],['משלוח','מכולה'],['פגישה','מחר'],['חשבונית','קבלה'],['נמל','שחרור'],['רכב','השכרה'],['טיסה','מלון'],['btc','usdt']];
  const own = [...new Set(TEAM_SEARCHES.map(s => s.owner))];
  const R = ['היום 08:20','אתמול 21:10','לפני 3 ימים','לפני שבוע','לפני חודש'];
  const A = ['wm','tg','sg','wm,tg'];
  let k = 0;
  S.forEach((suf, j) => T.forEach((t, i) => { if ((i + j) % 3 === 2) return; const n = k++;
    TEAM_SEARCHES.push({ id: 'tx' + n, name: t + ' ' + suf, appId: A[n % A.length], owner: own[n % own.length], shared: true, contacts: [], rooms: [], note: '',
      created: ((n % 27) + 1).toString().padStart(2, '0') + '.0' + ((n % 9) + 1) + '.24', lastRun: R[n % R.length],
      hits: (n * 11 + 5) % 57 + 1, subs: n % 6, queue: { state: 'idle', pending: 0, next: 'ידני' },
      tree: mkTree('AND', [mkCond('content', 'any', { words: W[n % W.length] })]) }); }));
})();

export function analyst(id: string) { return Reads.byId[id] || { id, name: 'אנליסט', letter: '?', color: '#888', role: '' }; }
export function allSearches(state: { savedSearches: SavedSearch[] }): SavedSearch[] { return [...state.savedSearches, ...TEAM_SEARCHES]; }

export const CHANNELS: Record<string, { label: string; icon: string }> = { app: { label: 'במערכת', icon: 'bell' }, mail: { label: 'דוא״ל', icon: 'mail' }, sms: { label: 'SMS', icon: 'msgmatch' }, hook: { label: 'Webhook', icon: 'link' } };

export const SEED_ALERTS: Alert[] = [
  { id: 'a1', name: 'אזכור מזומן — זמן אמת', searchId: 's2', channels: ['app', 'mail'], active: true, lastTrig: '09:12', hits24: 7 },
  { id: 'a2', name: 'עומס משלוחים', searchId: 's1', channels: ['app'], active: true, lastTrig: '21:40', hits24: 2 },
  { id: 'a3', name: 'קבצים חדשים מספקים', searchId: 's4', channels: ['mail', 'hook'], active: false, lastTrig: '—', hits24: 0 },
  { id: 'a4', name: 'העברה מחו״ל — התרעה מידית', searchId: 'ts1', channels: ['app', 'sms'], active: true, lastTrig: '07:41', hits24: 4 },
];

export const SEED_TRIGGERS = [
  { id: 't1', alertId: 'a1', chatId: 'c_ali', sender: 'ali', time: '09:12', text: 'המשלוח בדרך כעת. מספר המעקב בתמונה.' },
  { id: 't2', alertId: 'a1', chatId: 'c_build', sender: 'avi', time: '08:05', text: 'שילמנו במזומן לספק הברזל, קבלה מצורפת.' },
  { id: 't3', alertId: 'a2', chatId: 'c_dmitri', sender: 'dmitri', time: '21:40', text: 'Отправка завтра утром, 4 коробки.' },
  { id: 't4', alertId: 'a1', chatId: 'c_family', sender: 'dana', time: '19:22', text: 'העברתי את הכסף לחשבון של המורה.' },
  { id: 't5', alertId: 'a2', chatId: 'c_ali', sender: 'ali', time: '17:03', text: 'משלוח נוסף יוצא ביום ראשון.' },
];

export const QSTATE: Record<string, { l: string; c: string }> = { running: { l: 'רץ כעת', c: 'run' }, queued: { l: 'ממתין בתור', c: 'que' }, pending: { l: 'תוצאות ממתינות', c: 'pen' }, idle: { l: 'ללא תור', c: 'idle' } };
