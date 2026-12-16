// @ts-nocheck
/* Ported verbatim from the Smalltalk prototype: a framework-free DOM layer that talks to the app through
   window.STState / STDispatch / STData (set up by LegacyBridge). The Remez agent parts are removed. */
const TOUR_SPEC = {
  newDays: 30,
  topics: [
    {
      id: 'basics',
      core: true,
      title: 'סיור בסיס',
      desc: 'אפליקציה, משתמשים, צ׳אטים וחיפוש · כ־3 דקות',
      steps: [
        {
          id: 'b-app',
          sel: '.top-bar .app-picker-trigger',
          title: 'בורר אפליקציות',
          prep: () => STTour.h.page(),
          body: 'הכל מתחיל כאן: בוחרים מאיזו אפליקציה — אחת או כמה — נטענים המשתמשים והצ׳אטים.',
          tip: 'בפרופיל אפשר לקבוע אפליקציית ברירת מחדל שתיטען בכל כניסה.',
          kbd: 'Alt+A',
          do: { hint: 'בחר אפליקציה כדי להמשיך', until: () => STState.appId !== 'none' },
        },
        {
          id: 'b-dates',
          sel: '.top-bar .date-range',
          title: 'טווח תאריכים',
          body: 'נטענים רק משתמשים וצ׳אטים שיש להם הודעות בטווח — טווח צר נותן רשימות קצרות וממוקדות.',
          kbd: 'Alt+D',
        },
        {
          id: 'b-users',
          sel: '.pane-list.subjects',
          title: 'עמודת המשתמשים',
          prep: () => STTour.h.usersPane(),
          body: 'כל משתמשי האפליקציה, עם מספר הצ׳אטים והיקף הפעילות של כל אחד. חיפוש לפי שם או מספר בראש העמודה.',
          tip: 'לחיצה ימנית על משתמש מצמידה אותו לראש הרשימה.',
          kbd: 'Alt+U הצגה / הסתרה',
        },
        {
          id: 'b-pick',
          sel: '.pane-list.subjects .list-scroll',
          title: 'בחר משתמש',
          body: 'לחיצה על משתמש טוענת את הצ׳אטים שלו; לחיצה נוספת מבטלת את הבחירה.',
          do: { hint: 'לחץ על משתמש כלשהו', until: () => !!STState.subjectId },
        },
        {
          id: 'b-chats',
          sel: '.pane-zone .pane-list:not(.subjects)',
          title: 'עמודת הצ׳אטים',
          prep: () => STTour.h.user(),
          body: 'כל הצ׳אטים של המשתמש שנבחר, מהחדש לישן. וי כחול מסמן שההודעה נקראה.',
          tip: 'לחיצה ימנית על צ׳אט מצמידה אותו למעלה.',
          kbd: 'Alt+C הצגה / הסתרה · Alt+↑ / Alt+↓ צ׳אט קודם / הבא',
        },
        {
          id: 'b-open',
          sel: '.pane-zone .pane-list:not(.subjects) .list-scroll',
          title: 'פתח צ׳אט',
          body: 'הצ׳אט נפתח במרכז המסך, והעמודות מתכווצות כדי לפנות לו מקום.',
          do: { hint: 'לחץ על צ׳אט כלשהו', until: () => !!STState.activeChat },
        },
        {
          id: 'b-convo',
          sel: '.conversation-head .head-actions',
          title: 'כלי השיחה',
          prep: () => STTour.h.chat(),
          body: 'חיפוש בתוך הצ׳אט, תרגום ופרטי הצ׳אט — כולם בראש השיחה.',
          tip: 'לחיצה ימנית על הודעה פותחת סימון, העתקת פרטים וקישור ישיר אליה.',
          kbd: 'Ctrl+F · Alt+T · Alt+O',
        },
        {
          id: 'b-globalSearch',
          sel: '.top-bar .global-search',
          title: 'חיפוש גלובלי',
          body: 'מחפש בכל ההודעות של כל הצ׳אטים תוך כדי הקלדה. Enter מציג את כל התוצאות בעמודה עם סינון.',
          tip: '@ מחפש לפי שולח · : מחפש לפי שדה (סוג קובץ, שם קובץ…) · # מוסיף כמוסה — קבוצת מילים מוכנה.',
          kbd: 'Alt+G',
        },
        {
          id: 'b-cx',
          sel: '.global-search-inline .global-search-button[title^="חיפוש מורכב"]',
          title: 'חיפוש מורכב',
          body: 'כשמילה אחת לא מספיקה: בונים שאילתה מתנאים, קבוצות ו־"וגם / או", על שולח, צ׳אט, תאריך וסוג קובץ.',
          kbd: 'Alt+X',
        },
        {
          id: 'b-saved',
          sel: '.global-search-inline .global-search-button[title^="חיפושים שמורים"]',
          title: 'חיפושים שמורים',
          body: 'כל חיפוש אפשר לשמור, להצמיד ולהריץ שוב בלחיצה — וגם להפעיל עליו תור.',
          kbd: 'Alt+V',
        },
        {
          id: 'b-help',
          sel: '.top-bar .tour-button-trigger',
          title: 'תמיד אפשר לחזור',
          body: 'כאן הסיור ונושאים מתקדמים: סיכום חכם, כינויים, מקלדת ועוד.',
          tip: 'נקודה ירוקה על כפתור במערכת = פיצ׳ר חדש שעוד לא ראית. לחיצה עליה מסבירה אותו.',
        },
      ],
    },
    {
      id: 'convo',
      title: 'כלים בתוך שיחה',
      desc: 'סימון, קישור, קבצים, תרגום ופרטים',
      steps: [
        {
          id: 'c-menu',
          sel: '.message-row .bubble',
          title: 'תפריט הודעה',
          prep: () => STTour.h.chat(),
          body: 'לחיצה ימנית על הודעה: סימון, העתקת פרטים, קישור ישיר, הורדה או בקשת קובץ.',
          tip: 'בניווט מקלדת: Enter פותח את התפריט, Space פותח קובץ מצורף בתצוגה מקדימה.',
          kbd: 'Alt+M סימון · Alt+L קישור · Alt+Shift+C פרטים',
        },
        {
          id: 'c-search',
          sel: '.conversation-head [title="חיפוש בצ׳אט"]',
          title: 'חיפוש בצ׳אט',
          body: 'מדגיש את ההתאמות בצ׳אט הפתוח ומנווט ביניהן.',
          kbd: 'Ctrl+F',
        },
        {
          id: 'c-trans',
          sel: '.conversation-head [title="תרגום"]',
          title: 'תרגום',
          body: 'מתרגם הודעות בשפה זרה לעברית, בתוך הבועה עצמה.',
          kbd: 'Alt+T',
        },
        {
          id: 'c-details',
          sel: '.conversation-head [title="פרטי צ׳אט"]',
          title: 'פרטי הצ׳אט',
          body: 'משתתפים, קבצים ומדיה. לחיצה על קובץ קופצת להודעה שבה נשלח.',
          tip: 'גם לחיצה על שם הצ׳אט בראש השיחה פותחת את הפרטים.',
          kbd: 'Alt+O',
        },
      ],
    },
    {
      id: 'smart',
      title: 'סיכום חכם',
      desc: 'מה קרה בצ׳אט — בנקודות',
      steps: [
        {
          id: 'ss-on',
          sel: '.settings-row:has(.smart-summary-segment)',
          title: 'הפעלת הסיכום החכם',
          prep: () => STTour.h.profile('.smart-summary-segment'),
          body: 'כאן בוחרים על כמה זמן אחורה הסיכום מתבסס — או מכבים אותו לגמרי.',
          tip: 'טווח קצר נותן סיכום ממוקד במה שקרה עכשיו; שבוע נותן תמונה רחבה.',
          do: { hint: 'בחר טווח כדי להדליק את הסיכום', until: () => STState.smartSummaryDays > 0 },
        },
        {
          id: 'ss-toggle',
          sel: '.chat-row .smart-summary-toggle',
          title: 'סיכום לצ׳אט',
          prep: async () => {
            if (!STState.smartSummaryDays) {
              STDispatch({ type: 'SET_SMART_SUMMARY_DAYS', days: 2 });
            }
            await STTour.h.user();
          },
          body: 'החץ שליד צ׳אט פותח סיכום בנקודות של הפעילות האחרונה. לחיצה על משפט קופצת להודעות שעליהן הוא מבוסס.',
          tip: 'טווח הסיכום — יום, יומיים, שבוע — נקבע בפרופיל.',
          kbd: '← פתח · → סגור',
        },
        {
          id: 'smart-summary-all',
          sel: '.smart-summary-bar .smart-summary-all',
          title: 'פתח הכל',
          body: 'פותח את הסיכומים של כל הצ׳אטים ברשימה בבת אחת.',
        },
      ],
    },
    {
      id: 'names',
      title: 'כינויים ושמות',
      desc: 'שמות משלך לאנשים',
      steps: [
        {
          id: 'n-menu',
          sel: ['.bubble .sender', '.subject-name-text'],
          title: 'כינוי לאדם',
          added: '2026-10-08',
          prep: () => STTour.h.chat(true),
          body: 'לחיצה ימנית על שם: מתן כינוי משלך, העתקת השם המקורי או מספר הטלפון.',
          tip: 'הכינוי מוצג בכל המערכת; השם המקורי תמיד נשמר ומוצג בריחוף.',
          kbd: 'Alt+I כינויים / שמות מקוריים (בקבוצה)',
        },
      ],
    },
    {
      id: 'search',
      title: 'חיפוש מתקדם',
      desc: 'תחביר, סינון וקישורים',
      steps: [
        {
          id: 's-syntax',
          sel: '.top-bar .global-search',
          title: 'תחביר החיפוש',
          prep: () => STTour.h.page(),
          body: '@שם מחפש הודעות מאדם מסוים, : פותח רשימת שדות (סוג קובץ, שם קובץ, שפה…), # מוסיף כמוסה — קבוצת מילים נושאית.',
          tip: 'ההשלמה האוטומטית מופיעה תוך כדי הקלדה; ↑↓ ו־Enter לבחירה.',
        },
        {
          id: 's-filter',
          title: 'עמודת תוצאות וסינון',
          body: 'אחרי Enter, התוצאות מחליפות את רשימות המשתמשים והצ׳אטים, ולצידן עמודת סינון לפי אנשים, צ׳אטים, סוג ותקופה.',
          kbd: 'Alt+R תוצאות · Alt+F סינון',
        },
        {
          id: 's-link',
          sel: '.top-bar [title^="קישור לחיפוש"]',
          title: 'קישור למצב הנוכחי',
          body: 'אפליקציה, משתמש, צ׳אט וחיפוש — הכל נשמר בקישור. עמית שפותח אותו רואה בדיוק את אותו מסך.',
          kbd: 'Alt+Shift+L',
        },
      ],
    },
    {
      id: 'queues',
      title: 'תורים',
      desc: 'הודעות חדשות מחיפושים שמורים, עד שמסמנים שנראו',
      steps: [
        {
          id: 'q-board',
          sel: '.queue-board',
          title: 'עמוד התורים',
          added: '2026-10-16',
          prep: async () => {
            STDispatch({ type: 'SET', page: 'queues', queuePanel: null });
            await new Promise((r) => setTimeout(r, 150));
          },
          body: 'עמודה לכל תור. הודעה נשארת בתור עד שמישהו בצוות מסמן אותה כנראתה, ואז היא יוצאת מהתור אצל כולם.',
          tip: 'גלגלת למעלה/למטה גוללת בין התורים; גוררים כותרת כדי לסדר, ו־“—” מכווץ עמודה.',
          kbd: 'Alt+3',
        },
        {
          id: 'q-card',
          sel: ['.queue-stack-wrap', '.queue-dense-card'],
          title: 'פריט בתור',
          added: '2026-10-16',
          body: 'כל כרטיס הוא צ׳אט; פריטים נוספים מאותו צ׳אט מוצגים כערימה. רואים מתי ההודעה נשלחה ומתי נכנסה לתור.',
          tip: '“סמן הכול” מסמן את כל הצ׳אט בבת אחת.',
        },
        {
          id: 'q-scroll',
          sel: '.queue-column-body',
          title: 'גלילה אינסופית',
          added: '2026-10-17',
          body: 'כל עמודה נטענת בהדרגה: גוללים למטה והפריטים הבאים נטענים, ורק מה שעל המסך מוצג בפועל.',
          tip: 'גלילה שהתחילה לרוחב הלוח נשארת לרוחב (וכך גם לאורך התור) עד שמפסיקים לגלול.',
        },
        {
          id: 'q-sort',
          sel: '.queue-sort .queue-sort-button',
          title: 'מיון לכל תור',
          added: '2026-10-21',
          body: 'כל עמודה ממוינת בנפרד — נכנס אחרון, נכנס ראשון או לפי צ׳אט; בזמן ההחלפה העמודה נטענת מחדש.',
        },
        {
          id: 'q-group',
          sel: '.queue-view .queue-view-button',
          title: 'אפשרויות תצוגה',
          added: '2026-10-16',
          body: 'כפתור “תצוגה” בפינת הלוח: קיבוץ לפי צ׳אט, הסתרת תורים ריקים ומצב צפוף.',
        },
        {
          id: 'q-time',
          sel: '.queues .queue-entry',
          title: 'מתי נכנס לתור',
          added: '2026-10-16',
          body: 'הזמן מוצג באופן יחסי (לפני 5 דק׳, אתמול) עד שבוע, ואחר כך רק התאריך; ריחוף מציג את הזמן המלא.',
        },
        {
          id: 'q-panel',
          sel: '.queue-panel',
          title: 'השיחה בהקשר',
          added: '2026-10-16',
          prep: async () => {
            const s = STState,
              q = QueueModel.active(s).find((x) => QueueModel.pending(s, x.id).length);
            if (q) {
              STDispatch({ type: 'SET', page: 'queues', queuePanel: { queueId: q.id, chatId: QueueModel.pending(s, q.id)[0].chatId } });
            }
            await new Promise((r) => setTimeout(r, 250));
          },
          body: 'לחיצה על כרטיס פותחת את השיחה בשני שליש מהמסך: 5 הודעות לפני ואחרי כל פריט, והפריטים מודגשים. התור נשאר בשליש.',
          tip: '“עוד הודעות” מרחיב את ההקשר; תרגום ופתיחה בשיחה המלאה בראש הפאנל.',
        },
        {
          id: 'q-trans',
          sel: '.queue-panel [title^="תרגום"]',
          title: 'תרגום בפאנל',
          added: '2026-10-17',
          body: 'כפתור התרגום בפאנל פותח את אותה בחירת מתרגם כמו בצ׳אט; “טקסט מקור” מכבה את התרגום.',
        },
        {
          id: 'q-kbd',
          sel: '.queue-board',
          title: 'תורים מהמקלדת',
          added: '2026-10-17',
          body: 'Tab עובר בין הלוח לפאנל; חצים למעלה/למטה בין כרטיסים, ימינה/שמאלה בין תורים, Enter פותח ו־Esc סוגר.',
          kbd: 'Tab · ↑↓←→ · Enter · Alt+E סמן כנראה',
        },
        {
          id: 'q-seen',
          sel: '.queue-panel .queue-seen-all',
          title: 'סמן כנראה',
          added: '2026-10-16',
          body: 'מסמן את כל פריטי הצ׳אט כנראו, או כל פריט לבד בכפתור “נראה” שמתחתיו. אפשר להחזיר פריט לתור.',
        },
        {
          id: 'q-hist',
          sel: '.queue-tabs .queue-history-tab',
          title: 'היסטוריית תור',
          added: '2026-10-17',
          body: 'לשונית “נראו” בכל עמודה מציגה את מה שכבר סומן בתור — מי סימן ומתי — ומשם אפשר להחזיר פריט לתור.',
        },
        {
          id: 'q-activate',
          sel: '.search-card-queue',
          title: 'הפעלת תור',
          added: '2026-10-16',
          prep: () => STTour.h.profile('.search-card-queue'),
          body: 'תור מופעל על חיפוש שמור, שלך או של הצוות. מכאן מדליקים, משביתים או קופצים לתור.',
        },
        {
          id: 'a-profile',
          sel: '.navigation-drawer-items .navigation-drawer-item:nth-child(2)',
          title: 'הפרופיל שלי',
          body: 'חיפושים שמורים ותורים, אזור זמן, אפליקציית ברירת מחדל וטווח הסיכום החכם.',
          kbd: 'Alt+2',
        },
      ],
    },
    {
      id: 'layout',
      title: 'פריסה ותצוגה',
      desc: 'עמודות, תפריט צד ואיפוס',
      steps: [
        {
          id: 'l-div',
          sel: '.pane-divider',
          title: 'רוחב העמודות',
          prep: () => STTour.h.usersPane(),
          body: 'גרירת המפריד משנה רוחב; לחיצה עליו מצמצמת את העמודה לפס צר. הרוחב נשמר לפעם הבאה.',
          kbd: 'Alt+U · Alt+C',
        },
        {
          id: 'l-nav',
          sel: '.navigation-drawer',
          title: 'תפריט הצד',
          body: 'עמוד ראשי, פרופיל וחיפושים שמורים אחרונים. אפשר לצמצם אותו לאייקונים בלבד.',
        },
        {
          id: 'l-brand',
          sel: '.navigation-drawer-brand .brand',
          title: 'איפוס',
          body: 'לחיצה על הלוגו מאפסת הכל — בלי אפליקציה, משתמש או צ׳אט נבחרים.',
        },
      ],
    },
    {
      id: 'keys',
      title: 'מקלדת ולוח פקודות',
      desc: 'לעבוד בלי עכבר',
      steps: [
        {
          id: 'k-zones',
          title: 'ניווט בין אזורים',
          added: '2026-10-15',
          body: 'Tab עובר בין הסרגל, המשתמשים, הצ׳אטים, השיחה והפרטים; חצים בין פריטים, Enter פותח.',
          kbd: 'Tab · ↑↓ · Enter · Shift+F10 תפריט',
        },
        {
          id: 'k-palette',
          title: 'לוח פקודות',
          added: '2026-10-15',
          body: 'כל פעולה, משתמש או צ׳אט — מתיבה אחת. מקלידים ומקישים Enter.',
          kbd: 'Ctrl+K · Alt+P',
          action: { label: 'פתח את לוח הפקודות', run: () => window.STKbd && STKbd.palette() },
        },
        {
          id: 'k-hints',
          title: 'רמזי מקשים',
          added: '2026-10-15',
          body: 'החזקת Alt מציגה על המסך את המקש של כל כפתור. ? פותח את רשימת כל הקיצורים.',
          kbd: 'Alt · ?',
          action: { label: 'הצג את כל הקיצורים', run: () => window.STKbd && STKbd.show() },
        },
      ],
    },
  ],
};

(window as any).TOUR_SPEC = TOUR_SPEC;
let isStarted = false;
export function startTour(): void {
  if (isStarted) {
    return;
  }
  isStarted = true;
  const LS = { done: 'st.tour.done', seen: 'st.tour.seen' };
  const rd = (k, f) => {
    try {
      const v = localStorage.getItem(k);
      return v ? JSON.parse(v) : f;
    } catch (e) {
      return f;
    }
  };
  const wr = (k, v) => {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch (e) {}
  };
  const SPEC = window.TOUR_SPEC || { topics: [] };
  SPEC.topics.forEach((t) =>
    t.steps.forEach((s) => {
      s.topic = t;
    }),
  );
  const ALL = SPEC.topics.flatMap((t) => t.steps);
  const seen = new Set(rd(LS.seen, []));
  const markSeen = (id) => {
    if (!seen.has(id)) {
      seen.add(id);
      wr(LS.seen, [...seen]);
    }
  };
  const isNew = (s) => !!s.added && (Date.now() - new Date(s.added).getTime()) / 864e5 <= (SPEC.newDays || 30);
  const unseenNew = () => ALL.filter((s) => isNew(s) && !seen.has(s.id));
  const esc = (s) =>
    String(s == null ? '' : s).replace(
      /[&<>"]/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c],
    );
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const el = (tag, cls, html) => {
    const e = document.createElement(tag);
    if (cls) {
      e.className = cls;
    }
    if (html != null) {
      e.innerHTML = html;
    }
    return e;
  };

  /* ---------- state helpers (used by spec preps) ---------- */
  const S = () => window.STState || {},
    Dp = (a) => window.STDispatch && window.STDispatch(a),
    D = () => window.STData;
  const inR = (c) => window.STAppHas(S().appId, c.appId) && window.STChatInRange(c, S().range);
  const h = {
    async page() {
      if (S().page !== 'chats') {
        Dp({ type: 'SET', page: 'chats' });
        await frame();
      }
      if (S().complexSearchOpen) {
        Dp({ type: 'CLOSE_COMPLEX_SEARCH' });
        await frame();
      }
    },
    async profile(sel) {
      if (S().page !== 'profile') {
        Dp({ type: 'SET', page: 'profile' });
        await frame();
      }
      const t = Date.now();
      let e;
      while (!(e = document.querySelector(sel)) && Date.now() - t < 1000) {
        await wait(40);
      }
      if (!e) {
        return;
      }
      let p = e.parentElement;
      while (p && !(p.scrollHeight > p.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(p).overflowY))) {
        p = p.parentElement;
      }
      if (p) {
        const pr = p.getBoundingClientRect(),
          r = e.getBoundingClientRect();
        p.scrollTop += r.top - pr.top - pr.height / 3;
        await frame();
      }
    },
    async app() {
      await h.page();
      if (S().appId === 'none') {
        Dp({ type: 'SET_APP', appId: 'all' });
        await frame();
      }
    },
    async plain() {
      await h.app();
      if (S().complexSearchRun) {
        Dp({ type: 'CLEAR_COMPLEX_SEARCH' });
        await frame();
      }
    },
    async usersPane() {
      await h.plain();
      if (!find('.pane-list.subjects')) {
        window.STPanes && STPanes.users(true);
        await frame();
      }
    },
    async user() {
      await h.plain();
      if (!S().subjectId) {
        const s = D().subjects.find((u) => D().chats.some((c) => c.participants.includes(u.id) && inR(c)));
        if (s) {
          Dp({ type: 'PICK_SUBJECT', id: s.id });
          await frame();
        }
      }
      if (!find('.pane-zone .pane-list:not(.subjects)')) {
        window.STPanes && STPanes.chat(true);
        await frame();
      }
    },
    async chat(group) {
      const cur = D().chats.find((c) => c.id === S().activeChat);
      if (cur && (!group || cur.type === 'group')) {
        await h.page();
        return;
      }
      if (group) {
        await h.plain();
        const g = D().chats.find((c) => c.type === 'group' && inR(c));
        if (g) {
          Dp({ type: 'SET', subjectId: g.participants[0], activeChat: g.id });
          await frame();
          return;
        }
      }
      await h.user();
      const c = D().chats.find((x) => x.participants.includes(S().subjectId) && inR(x));
      if (c) {
        Dp({ type: 'OPEN_CHAT', chatId: c.id });
        await frame();
      }
    },
  };

  /* ---------- DOM ---------- */
  const root = el('div', 'tour');
  root.hidden = true;
  const blocks = [0, 1, 2, 3].map(() => el('div', 'tour-block'));
  const hole = el('div', 'tour-hole');
  const pop = el('div', 'tour-popover');
  pop.setAttribute('role', 'dialog');
  blocks.forEach((b) => root.appendChild(b));
  root.appendChild(hole);
  root.appendChild(pop);
  const dots = el('div', 'tour-dots');
  const nudge = el('div', 'tour-nudge');
  nudge.hidden = true;
  let hub = null;

  const visible = (r) =>
    r.width > 2 && r.height > 2 && r.bottom > 0 && r.right > 0 && r.top < innerHeight && r.left < innerWidth;
  const LAYERS = () => [root, dots, nudge, hub].filter(Boolean);
  const reach = (e) => {
    const r = e.getBoundingClientRect(),
      x = Math.min(innerWidth - 2, Math.max(1, r.left + r.width / 2)),
      y = Math.min(innerHeight - 2, Math.max(1, r.top + r.height / 2));
    const L = LAYERS(),
      prev = L.map((l) => l.style.pointerEvents);
    L.forEach((l) => {
      l.style.pointerEvents = 'none';
      l.classList.add('tour-probe');
    });
    const hit = document.elementFromPoint(x, y);
    L.forEach((l, i) => {
      l.style.pointerEvents = prev[i];
      l.classList.remove('tour-probe');
    });
    return !!hit && (hit === e || e.contains(hit));
  };
  const find = (sel) => {
    if (!sel) {
      return null;
    }
    for (const s of [].concat(sel)) {
      for (const e of document.querySelectorAll(s)) {
        if (visible(e.getBoundingClientRect()) && reach(e)) {
          return e;
        }
      }
    }
    return null;
  };
  const waitEl = async (sel, ms = 1200) => {
    const t = Date.now();
    let e;
    while (!(e = find(sel)) && Date.now() - t < ms) {
      await wait(40);
    }
    return e;
  };
  const kbdHtml = (k) =>
    k
      ? '<div class="tour-keys">' +
        k
          .split(' · ')
          .map((p) => {
            const m = /^(\S+(?: \/ \S+)*)(\s.*)?$/.exec(p);
            return (
              '<span class="tour-palette-key">' +
              m[1]
                .split(' / ')
                .map((x) => '<kbd>' + esc(x) + '</kbd>')
                .join('<i>/</i>') +
              (m[2] ? '<span>' + esc(m[2].trim()) + '</span>' : '') +
              '</span>'
            );
          })
          .join('') +
        '</div>'
      : '';

  /* ---------- run ---------- */
  const R = { on: false, steps: [], i: 0, el: null, mode: 'see', poll: 0, raf: 0, tok: 0 };
  function start(steps) {
    closeHub();
    nudge.hidden = true;
    R.steps = steps.filter(Boolean);
    if (!R.steps.length) {
      return;
    }
    R.on = true;
    R.i = 0;
    root.hidden = false;
    document.documentElement.classList.add('tour-on');
    show();
  }
  function end() {
    if (!R.on) {
      return;
    }
    if (R.steps.some((s) => s.topic && s.topic.core)) {
      wr(LS.done, true);
    }
    R.on = false;
    R.tok++;
    clearInterval(R.poll);
    cancelAnimationFrame(R.raf);
    root.hidden = true;
    root.classList.remove('user-action', 'no-target');
    document.documentElement.classList.remove('tour-on');
    syncDots();
  }
  function go(d) {
    const n = R.i + d;
    if (n < 0) {
      return;
    }
    if (n >= R.steps.length) {
      return end();
    }
    R.i = n;
    show();
  }
  async function show() {
    const tok = ++R.tok,
      s = R.steps[R.i];
    clearInterval(R.poll);
    cancelAnimationFrame(R.raf);
    const bt = setTimeout(() => pop.classList.add('busy'), 180);
    try {
      if (s.prep) {
        await s.prep();
      }
    } catch (e) {}
    if (tok !== R.tok) {
      return;
    }
    R.el = s.sel ? await waitEl(s.sel) : null;
    if (tok !== R.tok) {
      return;
    }
    markSeen(s.id);
    const isDoing = !!(s.do && R.el && !s.do.until());
    R.mode = isDoing ? 'do' : 'see';
    root.classList.toggle('user-action', isDoing);
    root.classList.toggle('no-target', !R.el);
    const isLast = R.i === R.steps.length - 1,
      isFirst = R.i === 0;
    pop.innerHTML =
      '<div class="tour-top"><span class="tour-topic">' +
      esc(s.topic ? s.topic.title : '') +
      '</span>' +
      (isNew(s) ? '<span class="tour-new">חדש</span>' : '') +
      '<button class="tour-close" title="סגירת הסיור (Esc)" aria-label="סגירה">✕</button></div>' +
      '<h4>' +
      esc(s.title) +
      '</h4><p>' +
      esc(s.body) +
      '</p>' +
      (s.tip ? '<div class="tour-tip"><b>טיפ</b><span>' + esc(s.tip) + '</span></div>' : '') +
      kbdHtml(s.kbd) +
      (isDoing ? '<div class="tour-do"><span class="tour-pulse"></span>' + esc(s.do.hint) + '</div>' : '') +
      '<div class="tour-footer">' +
      (isFirst ? '<span></span>' : '<button class="tour-button tour-previous">הקודם</button>') +
      '<span class="tour-spacer"></span>' +
      (s.action ? '<button class="tour-button tour-action">' + esc(s.action.label) + '</button>' : '') +
      (isDoing
        ? '<button class="tour-button tour-skip">דלג</button>'
        : '<button class="tour-button primary tour-next">' + (isLast ? 'סיום' : 'הבא') + '</button>') +
      '</div>';
    pop.querySelector('.tour-close').onclick = end;
    const q = (c) => pop.querySelector(c);
    if (q('.tour-previous')) {
      q('.tour-previous').onclick = () => go(-1);
    }
    if (q('.tour-next')) {
      q('.tour-next').onclick = () => go(1);
    }
    if (q('.tour-skip')) {
      q('.tour-skip').onclick = () => go(1);
    }
    if (q('.tour-action')) {
      q('.tour-action').onclick = () => {
        end();
        setTimeout(s.action.run, 60);
      };
    }
    clearTimeout(bt);
    pop.classList.remove('busy');
    if (isDoing) {
      R.poll = setInterval(() => {
        if (s.do.until()) {
          clearInterval(R.poll);
          pop.classList.add('ok');
          setTimeout(() => {
            pop.classList.remove('ok');
            if (tok === R.tok) {
              go(1);
            }
          }, 550);
        }
      }, 200);
    }
    place(true);
    const f = q('.tour-next') || q('.tour-skip');
    f && f.focus({ preventScroll: true });
  }
  function place(firstTime) {
    if (!R.on) {
      return;
    }
    const W = innerWidth,
      H = innerHeight,
      pad = 6;
    if (R.el && !R.el.isConnected) {
      const s = R.steps[R.i];
      R.el = find(s.sel);
    }
    let r = R.el ? R.el.getBoundingClientRect() : null;
    if (r && !visible(r)) {
      r = null;
    }
    const x = r ? Math.max(4, r.left - pad) : W / 2,
      y = r ? Math.max(4, r.top - pad) : H / 2;
    const w = r ? Math.min(W - 8, r.right + pad) - x : 0,
      hh = r ? Math.min(H - 8, r.bottom + pad) - y : 0;
    const key = [x, y, w, hh, W, H, pop.offsetWidth, pop.offsetHeight].map(Math.round).join();
    if (!firstTime && key === R.key) {
      R.raf = requestAnimationFrame(() => place(false));
      return;
    }
    R.key = key;
    Object.assign(hole.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: hh + 'px' });
    const [b0, b1, b2, b3] = blocks;
    Object.assign(b0.style, { left: 0, top: 0, width: W + 'px', height: y + 'px' });
    Object.assign(b1.style, { left: 0, top: y + hh + 'px', width: W + 'px', height: Math.max(0, H - y - hh) + 'px' });
    Object.assign(b2.style, { left: 0, top: y + 'px', width: x + 'px', height: hh + 'px' });
    Object.assign(b3.style, {
      left: x + w + 'px',
      top: y + 'px',
      width: Math.max(0, W - x - w) + 'px',
      height: hh + 'px',
    });
    const pw = pop.offsetWidth,
      ph = pop.offsetHeight,
      g = 14;
    let px, py;
    if (!r) {
      px = (W - pw) / 2;
      py = (H - ph) / 2;
    } else {
      const cx = x + w / 2;
      if (y + hh + g + ph < H - 8) {
        py = y + hh + g;
        px = cx - pw / 2;
      } else if (y - g - ph > 8) {
        py = y - g - ph;
        px = cx - pw / 2;
      } else if (x - g - pw > 8) {
        px = x - g - pw;
        py = y + hh / 2 - ph / 2;
      } else if (x + w + g + pw < W - 8) {
        px = x + w + g;
        py = y + hh / 2 - ph / 2;
      } else {
        px = (W - pw) / 2;
        py = H - ph - 16;
      }
    }
    px = Math.max(8, Math.min(W - pw - 8, px));
    py = Math.max(8, Math.min(H - ph - 8, py));
    pop.style.transform = 'translate(' + Math.round(px) + 'px,' + Math.round(py) + 'px)';
    if (firstTime) {
      pop.classList.add('in');
    }
    R.raf = requestAnimationFrame(() => place(false));
  }
  window.addEventListener(
    'keydown',
    (e) => {
      if (!R.on && hub && e.key === 'Escape') {
        closeHub();
        return;
      }
      if (!R.on) {
        return;
      }
      const typing =
        /^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName || '') || (e.target && e.target.isContentEditable);
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        end();
      } else if (typing && R.mode === 'do') {
        return;
      } else if (e.key === 'ArrowLeft' && R.mode !== 'do') {
        e.preventDefault();
        e.stopPropagation();
        go(1);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        e.stopPropagation();
        go(-1);
      }
    },
    true,
  );

  /* ---------- hub ---------- */
  function closeHub() {
    if (hub) {
      hub.remove();
      hub = null;
    }
  }
  function openHub(anchor) {
    if (hub) {
      return closeHub();
    }
    if (R.on) {
      end();
    }
    const nn = unseenNew();
    const core = SPEC.topics.find((t) => t.core),
      rest = SPEC.topics.filter((t) => !t.core);
    hub = el('div', 'tour-hub');
    hub.innerHTML =
      '<div class="tour-hub-header"><b>סיור ועזרה</b><button class="tour-close" aria-label="סגירה">✕</button></div>' +
      (nn.length
        ? '<button class="tour-card" data-new="1"><span class="tour-card-title">מה חדש · ' +
          nn.length +
          '</span><span class="tour-card-description">' +
          esc(
            nn
              .slice(0, 3)
              .map((s) => s.title)
              .join(', '),
          ) +
          (nn.length > 3 ? '…' : '') +
          '</span><span class="tour-card-start">התחל</span></button>'
        : '') +
      (core
        ? '<button class="tour-card' +
          (nn.length ? ' tour-card-wide' : '') +
          '" data-topic="' +
          core.id +
          '"><span class="tour-card-title">' +
          esc(core.title) +
          '</span><span class="tour-card-description">' +
          esc(core.desc) +
          '</span><span class="tour-card-start">התחל</span></button>'
        : '') +
      (nn.length > 1
        ? '<div class="tour-section">חדש — אחד־אחד</div>' +
          nn
            .map(
              (s) =>
                '<button class="tour-row" data-step="' +
                s.id +
                '"><span class="tour-dot-mini"></span><span class="tour-row-title">' +
                esc(s.title) +
                '</span><span class="tour-row-description">' +
                esc(s.topic.title) +
                '</span></button>',
            )
            .join('') +
          ''
        : '') +
      '<div class="tour-section">נושאים מתקדמים</div>' +
      rest
        .map((t) => {
          const n = t.steps.filter((s) => isNew(s) && !seen.has(s.id)).length;
          return (
            '<button class="tour-row" data-topic="' +
            t.id +
            '"><span class="tour-row-title">' +
            esc(t.title) +
            (n ? '<span class="tour-new">חדש</span>' : '') +
            '</span><span class="tour-row-description">' +
            esc(t.desc) +
            '</span></button>'
          );
        })
        .join('') +
      '<div class="tour-hub-footer"><button class="tour-link" data-keyboard-help="1">כל קיצורי המקלדת<kbd>?</kbd></button></div>';
    document.body.appendChild(hub);
    const r = anchor && anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : null;
    if (r) {
      hub.style.top = r.bottom + 8 + 'px';
      hub.style.left =
        Math.max(8, Math.min(innerWidth - hub.offsetWidth - 8, r.left + r.width / 2 - hub.offsetWidth / 2)) + 'px';
    } else {
      hub.classList.add('centered');
    }
    hub.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) {
        return;
      }
      if (b.classList.contains('tour-close')) {
        return closeHub();
      }
      if (b.dataset.keyboardHelp) {
        closeHub();
        window.STKbd && STKbd.show();
        return;
      }
      if (b.dataset.new) {
        return start(unseenNew());
      }
      if (b.dataset.step) {
        return start([ALL.find((s) => s.id === b.dataset.step)]);
      }
      if (b.dataset.topic) {
        start(SPEC.topics.find((t) => t.id === b.dataset.topic).steps);
      }
    });
    setTimeout(
      () =>
        window.addEventListener('mousedown', function o(e) {
          if (hub && !hub.contains(e.target) && !(anchor && anchor.contains && anchor.contains(e.target))) {
            closeHub();
          }
          if (!hub) {
            window.removeEventListener('mousedown', o);
          }
        }),
      0,
    );
  }

  /* ---------- welcome / what's-new ---------- */
  function welcome() {
    const core = SPEC.topics.find((t) => t.core);
    start([
      {
        id: '_welcome',
        title: 'ברוכים הבאים ל־Smalltalk',
        topic: { title: 'סיור בסיס' },
        body: 'סיור קצר על הבסיס: בוחרים אפליקציה ותאריכים, משתמש, צ׳אט — ומחפשים. בחלק מהצעדים תתבקש לעשות בעצמך.',
        tip: 'אפשר לצאת בכל רגע עם Esc ולחזור מכפתור ה־? בסרגל העליון.',
      },
      ...core.steps,
    ]);
  }
  function showNudge() {
    const nn = unseenNew();
    if (!nn.length || sessionStorage.getItem('st.tour.nudged')) {
      return;
    }
    nudge.innerHTML =
      '<span class="tour-dot-mini"></span><span class="tour-nudge-text"><b>' +
      (nn.length === 1 ? 'פיצ׳ר חדש' : nn.length + ' פיצ׳רים חדשים') +
      '</b> · ' +
      esc(
        nn
          .slice(0, 2)
          .map((s) => s.title)
          .join(', '),
      ) +
      (nn.length > 2 ? '…' : '') +
      '</span>' +
      '<button class="tour-button primary">הצג</button><button class="tour-close" aria-label="סגירה">✕</button>';
    nudge.querySelector('.primary').onclick = () => {
      sessionStorage.setItem('st.tour.nudged', 1);
      start(unseenNew());
    };
    nudge.querySelector('.tour-close').onclick = () => {
      sessionStorage.setItem('st.tour.nudged', 1);
      nudge.hidden = true;
    };
    nudge.hidden = false;
  }

  /* ---------- "new" dots on real elements ---------- */
  function syncDots() {
    const btn = document.querySelector('.tour-button-trigger');
    const nn = unseenNew();
    if (btn) {
      btn.classList.toggle('has-new', nn.length > 0);
    }
    dots.innerHTML = '';
    return;
    const want = nn
      .filter((s) => s.sel)
      .map((s) => [s, find(s.sel)])
      .filter(([, e]) => e);
    dots.innerHTML = '';
    want.forEach(([s, e]) => {
      const r = e.getBoundingClientRect(),
        d = el('button', 'tour-dot');
      d.title = 'חדש: ' + s.title + ' — לחץ להסבר';
      d.style.left = r.left + 2 + 'px';
      d.style.top = r.top + 2 + 'px';
      d.onclick = (ev) => {
        ev.stopPropagation();
        start([s]);
      };
      dots.appendChild(d);
    });
  }

  function init() {
    document.body.appendChild(root);
    document.body.appendChild(dots);
    document.body.appendChild(nudge);
    (function ready() {
      if (!document.querySelector('.top-bar') || !window.STDispatch) {
        return setTimeout(ready, 150);
      }
      setTimeout(() => {
        if (!rd(LS.done, false)) {
          welcome();
        }
      }, 700);
      setInterval(syncDots, 700);
      addEventListener('resize', syncDots);
    })();
  }
  window.STTour = {
    h,
    start,
    end,
    hub: openHub,
    topic: (id) => {
      const t = SPEC.topics.find((x) => x.id === id);
      t && start(t.steps);
    },
    basics: welcome,
    reset: () => {
      wr(LS.done, false);
      wr(LS.seen, []);
      seen.clear();
    },
  };

  init();
}
