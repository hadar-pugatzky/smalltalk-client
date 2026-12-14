import { D } from "../data/db";
import { Chat } from "../models/corpus.models";

/* smart summary: per-chat digest sentences, each grounded in source messages */
export const SS_OPTS = [{ v: 0, l: "כבוי" }, { v: 1, l: "יום" }, { v: 2, l: "יומיים" }, { v: 3, l: "3 ימים" }];
export const ssSpan = (n: number) => n === 1 ? "היממה האחרונה" : n === 2 ? "היומיים האחרונים" : n + " הימים האחרונים";
export const ssAge = (date: string) => date === "היום" ? 0 : date === "אתמול" ? 1 : /^יום /.test(date) ? 2 : 99;
const ATT_L: Record<string, string> = { image: "תמונה", video: "סרטון", pdf: "מסמך", audio: "הקלטה", voice: "הקלטה", file: "קובץ" };

/* hand-written summaries for the main corpus · r = "day.msg" source refs */
const SS_AUTH: Record<string, { r: string[]; s: string }[]> = {
  c_family: [
    { r: ['1.0', '1.1'], s: 'דנה ביקשה שמישהו יאסוף את מאיה מהחוג; נועם התנדב לאסוף אחרי פגישה שמסתיימת ב־16:00.' },
    { r: ['1.2', '1.3'], s: 'איתן ייקח את אבא לבדיקה אחר הצהריים, ודנה שלחה את ההפניה למרפאה.' },
    { r: ['2.0', '2.1', '2.2'], s: 'מאיה שכחה את הקלמר בבית ונועם יביא לה אותו בהפסקה.' },
    { r: ['2.3', '2.4', '2.5', '2.6'], s: 'המשפחה מתכננת לצאת שוב לים בשבת — איתן יביא מנגל ודנה תדאג לסלטים.' },
  ],
  c_ali: [
    { r: ['1.0', '1.1', '1.2'], s: 'עלי עדכן שמשלוח של 12 ארגזים מוכן לשליחה מחר בבוקר ושלח רשימת תכולה.' },
    { r: ['1.3'], s: 'נועם ביקש עדכון ברגע שהמשאית יוצאת.' },
    { r: ['2.0', '2.1'], s: 'המשלוח יצא לדרך; עלי שלח צילום עם מספר המעקב.' },
  ],
  c_david: [
    { r: ['1.0', '1.1', '1.2'], s: 'דייוויד וידא שההעברה הבנקאית נקלטה; נועם אישר ושלח את החוזה החתום.' },
    { r: ['1.3'], s: 'השניים קבעו לסנכרן ביום חמישי על המספרים של רבעון 3.' },
  ],
  c_mom: [
    { r: ['0.0', '0.1'], s: 'רינת דאגה שנועם נשמע עייף; הוא הרגיע שהכל בסדר, רק עומס בעבודה.' },
    { r: ['0.2', '0.3'], s: 'רינת הזמינה אותו לארוחת שישי והוא אישר שיגיע.' },
  ],
  c_sales: [
    { r: ['0.0', '0.1', '0.2', '0.3'], s: 'שירה הציבה יעד של 40 פגישות השבוע וחילקה אזורים: גיל בחיפה והקריות, הדס בנהריה, נועם בעכו.' },
    { r: ['0.3', '0.4'], s: 'לבקשת נועם, שירה שלחה מחירון מעודכן.' },
    { r: ['1.0', '1.1', '1.2'], s: 'רון סגר עסקה של 180 אלף ₪ עם הסוכנות בכרמיאל והעלה את החוזה.' },
    { r: ['1.3', '1.4'], s: 'לקוח בחיפה ביקש 15% הנחה; נועם קבע שעד 10% לא נדרש אישור, ומעבר לזה — דרכו.' },
    { r: ['2.0', '2.1'], s: 'רכב החברה תפוס אצל גיל עד רביעי.' },
    { r: ['2.2', '2.3'], s: 'שירה שיתפה הקלטה מהשיחה עם המנכ״ל; נועם שמע וקבע לדון בה בישיבה ב־12.' },
  ],
  c_shira: [
    { r: ['0.0', '0.2', '0.3'], s: 'שירה פנתה בפרטי ודיווחה שגיל נותן הנחות בלי לדווח, וצירפה צילום של החשבוניות.' },
    { r: ['0.4'], s: 'נועם ביקש ממנה לא לפעול בינתיים.' },
    { r: ['1.0', '1.1'], s: 'שירה שאלה אם נועם כבר דיבר עם גיל, וסיפרה שגיל שאל אותה אם סיפרה למישהו.' },
  ],
  c_tamar: [
    { r: ['0.0', '0.3', '0.4'], s: 'תמר שאלה על העברה של 45,000 ₪ ללא פירוט; נועם טען שמדובר בהלוואה מחבר.' },
    { r: ['1.0', '1.1'], s: 'תמר דרשה מסמך שמאשר את ההלוואה, אחרת הסכום ייחשב הכנסה; נועם התחייב לטפל השבוע.' },
  ],
  c_bank: [
    { r: ['0.0'], s: 'בוצעה העברה יוצאת של 12,400 ₪.' },
    { r: ['1.0', '1.1'], s: 'התקבלה העברה נכנסת של 45,000 ₪ מחשבון בחו״ל; הבנק הפנה לסניף לפרטים.' },
  ],
  c_build: [
    { r: ['1.0', '1.1', '1.5'], s: 'הצוות התחיל הבוקר ביציקת היסודות, ואבי מתעד בווידאו.' },
    { r: ['1.2', '1.3', '1.4'], s: 'יוסי דרש אישור מהנדס על הברזל לפני היציקה; שרה עדכנה שהמהנדס אישר ב־06:50 וצירפה את המסמך.' },
    { r: ['1.6'], s: 'נועם ביקש עדכון בסוף היום.' },
  ],
  c_dmitri: [
    { r: ['1.0'], s: 'דמיטרי עדכן שהחלקים נשלחו וצפויים להגיע ביום חמישי.' },
    { r: ['1.1', '1.2', '1.3'], s: 'לבקשת נועם נשלחה חשבונית לתשלום תוך 14 יום, יחד עם סרטון של האריזה.' },
  ],
  c_ball: [
    { r: ['0.0', '0.1', '0.2'], s: 'איתן מארגן משחק מחר וצריך 10 שחקנים; נועם ואבי בפנים.' },
    { r: ['0.3'], s: 'יוסי פצוע ולא ישחק הפעם.' },
  ],
  c_sarah: [
    { r: ['1.0', '1.1'], s: 'שרה הכינה את מצגת רבעון 3 ליום שני והציעה שיחת סקירה; נועם קבע ל־15:00.' },
  ],
};

/* fallback for the generated corpus: one sentence per short exchange */
function ssClean(s: string) {
  return (s || "").replace(/[🌀-🫿☀-➿️]/gu, "").replace(/^(בוקר טוב|ערב טוב|שלום|היי|אחי|חבר׳ה)[,!. ]*/, "").replace(/\s+/g, " ").trim();
}
function ssTopic(t: string) { const w = t.replace(/[?.!…]+$/, "").split(" "); return w.slice(0, 9).join(" ") + (w.length > 9 ? "…" : ""); }
function ssAuto(chat: Chat, dayIdx: number) {
  const d = chat.days[dayIdx], out: { r: string[]; s: string }[] = [];
  const first = (id: string) => (((D.P[id] || {}) as any).name || "").split(" ")[0];
  for (let i = 0; i < d.msgs.length; i += 3) {
    const chunk: any[] = d.msgs.slice(i, i + 3);
    const lead = chunk.find(m => ssClean(m.tr || m.text).length >= 8);
    const att = chunk.find(m => m.attach);
    if (!lead && !att) continue;
    const r = chunk.map((_, k) => dayIdx + "." + (i + k));
    let s: string;
    if (lead) {
      const t = ssClean(lead.tr || lead.text), A = first(lead.sender);
      const reply = chunk.find(m => m !== lead && m.sender !== lead.sender);
      s = /\?\s*$/.test(t) ? A + " ביקש/ה לברר: " + ssTopic(t) + (reply ? "; " + first(reply.sender) + " השיב/ה" : "")
        : A + " עדכן/ה — " + ssTopic(t);
      if (att) s += " (צורף/ה " + (ATT_L[att.attach.kind] || "קובץ") + ")";
    } else s = first(att.sender) + " שיתף/ה " + (ATT_L[att.attach.kind] || "קובץ");
    out.push({ r, s: s + "." });
  }
  return out;
}

export interface SsSummary { sents: { s: string; ids: string[] }[]; msgs: number; ppl: number; }
export function ssBuild(chat: Chat, n: number): SsSummary {
  const auth = SS_AUTH[chat.id];
  const raw = auth || chat.days.flatMap((d, i) => ssAge(d.date) < n ? ssAuto(chat, i) : []);
  const ids = new Set<string>(), ppl = new Set<string>();
  const sents = raw.map(x => {
    const msgs = x.r.map(k => { const [di, mi] = k.split(".").map(Number); const day = chat.days[di]; return day && day.msgs[mi] ? { m: day.msgs[mi], date: day.date } : null; }).filter(Boolean) as { m: any; date: string }[];
    return { s: x.s, msgs };
  }).filter(x => x.msgs.length && x.msgs.some(o => ssAge(o.date) < n));
  sents.forEach(x => x.msgs.forEach(o => { ids.add(o.m.id); ppl.add(o.m.sender); }));
  return { sents: sents.map(x => ({ s: x.s, ids: x.msgs.map(o => o.m.id) })), msgs: ids.size, ppl: ppl.size };
}
export function ssNavOf(chat: Chat, sum: SsSummary, days: number) {
  const items: { id: string; s: number }[] = []; sum.sents.forEach((x, si) => x.ids.forEach(id => items.push({ id, s: si })));
  return { chatId: chat.id, title: chat.title, days, sents: sum.sents.map(x => x.s), items };
}
