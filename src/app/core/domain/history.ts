import { signal } from "@angular/core";

/* synthetic chat history (infinite scroll upward) + the attachments currently loaded in the open chat */

/** attachments of the messages rendered in the open conversation (details pane gallery / viewer read it) */
export const loadedAtt = signal<{ chatId: string; items: any[] } | null>(null);

export const HIST_BATCH = 50;
const HIST_MONTHS = ['ינואר','פברואר','מרץ','אפריל','מאי','יוני','יולי','אוגוסט','ספטמבר','אוקטובר','נובמבר','דצמבר'];
const HIST_LINES_IN = [
  'שלחתי לך את המסמך שביקשת, תעדכן אם חסר משהו.',
  'סיכמנו על מחר ב-10:00 במשרד?',
  'הגעתי, מחכה בחניון התחתון.',
  'אוקיי, אני מטפל בזה עכשיו.',
  'יש עדכון לגבי המשלוח מהשבוע שעבר?',
  'תודה, מעריך את זה מאוד 🙏',
  'אני חושב שכדאי לדחות את הפגישה ליום חמישי.',
  'קיבלתי אישור מהמשרד הראשי.',
  'שכחתי לציין — צריך גם את החתימה השנייה.',
  'זה דחוף, אפשר לחזור אליי כשמתפנה?',
  'בסדר גמור, נדבר בהמשך היום.',
  'העברתי את הפרטים לאיש הקשר שלנו.',
];
const HIST_LINES_OUT = [
  'מצוין, רשמתי אצלי.',
  'אני בפגישה, אחזור אליך בעוד שעה.',
  'תשלח לי את זה בבקשה שוב, לא נפתח אצלי.',
  'סגור. נתראה שם.',
  'בדקתי, הכל תקין מהצד שלי.',
  'קיבלתי, תודה.',
  'אפשר לקבל את המספר המעודכן?',
  'אני מעדיף לסגור את זה בשיחה.',
  'נשמע הגיוני, בוא נתקדם ככה.',
  'אעדכן אותך ברגע שיהיה לי משהו.',
];
export function histDateLabel(daysAgo: number): string {
  const d = new Date(2026, 8, 15); d.setDate(d.getDate() - daysAgo);
  return `${d.getDate()} ב${HIST_MONTHS[d.getMonth()]}`;
}
// oldest-first pool of messages inside the CURRENT date range
const HIST_FOREIGN: Record<string, { text: string; tr: string }[]> = {
  ar: [
    { text:'صباح الخير، هل وصلت الفاتورة إلى مكتبك؟', tr:'בוקר טוב, האם החשבונית הגיעה למשרד שלך?' },
    { text:'سأرسل لك التفاصيل بعد الظهر إن شاء الله.', tr:'אשלח לך את הפרטים אחר הצהריים.' },
    { text:'الشحنة تأخرت يومين بسبب الحدود.', tr:'המשלוח התעכב ביומיים בגלל הגבול.' },
    { text:'شكرا جزيلا على المتابعة، أنت دائما سريع.', tr:'תודה רבה על המעקב, אתה תמיד מהיר.' },
  ],
  ru: [
    { text:'Добрый день, счёт я отправил вчера вечером.', tr:'צהריים טובים, את החשבונית שלחתי אתמול בערב.' },
    { text:'Партия будет готова к отправке в среду.', tr:'המשלוח יהיה מוכן לשליחה ביום רביעי.' },
    { text:'Нужен номер заказа, иначе склад не отпустит.', tr:'צריך מספר הזמנה, אחרת המחסן לא ישחרר.' },
    { text:'Хорошо, договорились. До связи.', tr:'בסדר, סגרנו. נהיה בקשר.' },
  ],
  en: [
    { text:'Morning — could you confirm the delivery window?', tr:'בוקר טוב — תוכל לאשר את חלון המשלוח?' },
    { text:'The revised quote is attached, prices held for 30 days.', tr:'הצעת המחיר המעודכנת מצורפת, המחירים תקפים ל-30 יום.' },
    { text:'We are still waiting on the engineer sign-off.', tr:'אנחנו עוד מחכים לאישור המהנדס.' },
    { text:'Thanks, that works on our side too.', tr:'תודה, זה מתאים גם לנו.' },
  ],
};
export function chatLangOf(chat: any): string | null {
  for (const d of chat.days) for (const m of d.msgs) if (m.lang) return m.lang;
  return null;
}
export function buildHistory(chat: any, total: number): { m: any; day: string }[] {
  const me = chat.owner || 'noam';
  const others = chat.participants.filter((p: string) => p !== me);
  const lang = chatLangOf(chat);
  const foreignEvery = lang ? (chat.type === 'group' ? 4 : 2) : 0;
  const perDay = 14;
  const out: { m: any; day: string }[] = [];
  const extras: Record<number, any> = {}; (chat.gallery || []).filter((g: any) => !g.msgId || g._hist).forEach((g: any, k: number) => { const i = 6 + k * 11; if (i < total) { extras[i] = g; g.msgId = `${chat.id}-h-${i}`; g._hist = true; } });
  for (let i = 0; i < total; i++) { // i = 0 is the newest history message
    const dayIdx = Math.floor(i / perDay) + 1;
    const inDay = i % perDay;
    const outgoing = (i % 3) === 1;
    const hour = 21 - inDay; const min = ((i * 7) % 60);
    const m: any = {
      id: `${chat.id}-h-${i}`,
      sender: outgoing ? me : (others[i % Math.max(1, others.length)] || me),
      dir: outgoing ? 'out' : 'in',
      t: `${String(Math.max(8, hour)).padStart(2, '0')}:${String(min).padStart(2, '0')}`,
      text: outgoing ? HIST_LINES_OUT[i % HIST_LINES_OUT.length] : HIST_LINES_IN[i % HIST_LINES_IN.length],
    };
    if (!outgoing && foreignEvery && i % foreignEvery === 0) {
      const f = HIST_FOREIGN[lang][i % HIST_FOREIGN[lang].length];
      m.lang = lang; m.text = f.text; m.tr = f.tr;
    }
    if (i % 17 === 5) m.attach = { kind: 'pdf', name: `סיכום_${dayIdx}.pdf`, size: '180 KB', state: ['present', 'requestable', 'present', 'unavailable', 'present'][Math.floor(i / 17) % 5] };
    const ex = extras[i];
    if (ex) { const { id: _gid, msgId: _mid, _hist, time: _t, sender: _s, ...att } = ex; m.attach = { ...att, _extra: true }; if (ex.sender) { m.sender = ex.sender; m.dir = ex.sender === me ? 'out' : 'in'; } }
    out.push({ m, day: histDateLabel(dayIdx) });
  }
  return out.reverse();
}

// synthetic older messages when expanding the range
export function makeOlderDay(chat: any, i: number) {
  const me = chat.owner || 'noam';
  const others = chat.participants.filter((p: string) => p !== me);
  const s1 = others[i % others.length] || me;
  return {
    date: histDateLabel(28 + i * 30),
    msgs: [
      { id: `${chat.id}-old-${i}-1`, sender: s1, dir: 'in', t: '13:0' + i, text: 'שלחתי לך את הפרטים שביקשת, תעבור כשתספיק.' },
      { id: `${chat.id}-old-${i}-2`, sender: me, dir: 'out', t: '13:1' + i, text: 'קיבלתי, תודה. נמשיך מכאן.' },
    ],
  };
}
