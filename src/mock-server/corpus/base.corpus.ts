// @ts-nocheck
/* ============================================================
   Mock server fixture — base corpus (apps, people, chats, subjects, notifications)
   Ported verbatim from the Smalltalk prototype. Globals are written to the
   registry object `g` instead of `window`.
   ============================================================ */
export function installBaseCorpus(g: any): void {
  /* ============================================================
   Smalltalk — sample data (mixed Hebrew / Arabic / English / Russian)
   Read-only investigative corpus. g.STData
   ============================================================ */
  (function () {
    // avatar color palette (PRD: random color saved in local state)
    const AVC = [
      '#0a8d6e',
      '#d9778b',
      '#5b8def',
      '#e0a458',
      '#9b6cd6',
      '#3fb6c9',
      '#e06b5e',
      '#6aa84f',
      '#c45fb0',
      '#4a90a4',
      '#b98a2e',
      '#7d8cff',
    ];
    const ac = (s) => AVC[[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % AVC.length];

    // ---- platforms it ingests (data sources; letter badges, no logos) ----
    const apps = [
      { id: 'all', name: 'כל האפליקציות', letter: '∗', color: '#008069', chats: 0 },
      { id: 'wm', name: 'WhatMesh', letter: 'W', color: '#00a884', chats: 142 },
      { id: 'tg', name: 'TeleNet', letter: 'T', color: '#2aabee', chats: 88 },
      { id: 'sg', name: 'SignalX', letter: 'S', color: '#3a76f0', chats: 51 },
      { id: 'mz', name: 'Mezzo', letter: 'M', color: '#7c5cff', chats: 33 },
      { id: 'vc', name: 'Vextra', letter: 'V', color: '#e0703a', chats: 19 },
      { id: 'lx', name: 'Lynx', letter: 'L', color: '#d4488e', chats: 27 },
      { id: 'kc', name: 'KiteChat', letter: 'K', color: '#1f9e8f', chats: 14 },
      { id: 'pl', name: 'Parley', letter: 'P', color: '#8a6d3b', chats: 9 },
    ];
    const appById = Object.fromEntries(apps.map((a) => [a.id, a]));
    appById.none = { id: 'none', name: 'בחר אפליקציה', letter: '–', color: '#8696a0', chats: 0 };

    // ---- participants ----
    const P = {
      noam: { id: 'noam', name: 'נועם לוי', phone: '+972 50-444-1290', subject: true },
      dana: { id: 'dana', name: 'דנה לוי', phone: '+972 52-871-0034' },
      eitan: { id: 'eitan', name: 'איתן לוי', phone: '+972 54-220-9981' },
      rinat: { id: 'rinat', name: 'רינת כהן', phone: '+972 53-119-8820' },
      avi: { id: 'avi', name: 'אבי מזרחי', phone: '+972 50-661-2200' },
      ali: { id: 'ali', name: 'علي حسن', phone: '+970 59-880-1142' },
      omar: { id: 'omar', name: 'عمر خليل', phone: '+970 56-771-2090' },
      david: { id: 'david', name: 'David Cohen', phone: '+44 7700-900142' },
      sarah: { id: 'sarah', name: 'Sarah Reed', phone: '+44 7700-900781' },
      dmitri: { id: 'dmitri', name: 'Дмитрий Орлов', phone: '+7 921-555-0143' },
      katya: { id: 'katya', name: 'Катя Соколова', phone: '+7 921-555-0992' },
      yossi: { id: 'yossi', name: 'יוסי ברק', phone: '+972 50-303-7711' },
      maya: { id: 'maya', name: 'מאיה שגב', phone: '+972 58-440-1188' },
      shira: { id: 'shira', name: 'שירה אלון', phone: '+972 52-600-4417' },
      gil: { id: 'gil', name: 'גיל רוזן', phone: '+972 54-712-3309' },
      tamar: { id: 'tamar', name: 'תמר פרץ', phone: '+972 50-918-2276' },
      hadas: { id: 'hadas', name: 'הדס נחום', phone: '+972 53-240-7765' },
      lior: { id: 'lior', name: 'ליאור אשכנזי', phone: '+972 58-331-9042' },
      ron: { id: 'ron', name: 'רון גבאי', phone: '+972 52-455-1180' },
      khaled: { id: 'khaled', name: 'خالد منصور', phone: '+970 59-212-4478' },
      lina: { id: 'lina', name: 'لينا عبد الله', phone: '+970 56-390-1123' },
      youssef: { id: 'youssef', name: 'يوسف داود', phone: '+962 79-551-0817' },
      mike: { id: 'mike', name: 'Mike Turner', phone: '+1 646-555-0190' },
      emma: { id: 'emma', name: 'Emma Blake', phone: '+44 7700-900356' },
      tom: { id: 'tom', name: 'Tom Hughes', phone: '+44 7700-900611' },
      olga: { id: 'olga', name: 'Ольга Петрова', phone: '+7 916-555-0318' },
      sergei: { id: 'sergei', name: 'Сергей Волков', phone: '+7 916-555-0724' },
      bank: { id: 'bank', name: 'בנק הצפון — שירות', phone: '*2040' },
    };
    Object.values(P).forEach((p) => {
      p.letter = p.name.trim()[0];
      p.color = ac(p.id);
    });

    const mid = { n: 1 };
    const M = () => 'm' + mid.n++;

    // helper to make a message
    function msg(o) {
      return Object.assign({ id: M(), reactions: [] }, o);
    }

    // ---- chats with messages ----
    const chats = [];

    // 1) Family group (Hebrew)
    chats.push({
      id: 'c_family',
      appId: 'wm',
      type: 'group',
      title: 'משפחת לוי 👨‍👩‍👧‍👦',
      color: ac('family'),
      letter: 'מ',
      participants: ['noam', 'dana', 'eitan', 'rinat', 'maya'],
      online: ['noam', 'dana'],
      admins: ['dana'],
      left: ['rinat'],
      time: '09:42',
      unread: 3,
      days: [
        {
          date: 'יום שלישי',
          msgs: [
            msg({ sender: 'dana', dir: 'in', t: '10:02', text: 'בוקר טוב לכולם ☀️ מי אוסף את מאיה מהחוג היום?' }),
            msg({ sender: 'noam', dir: 'out', t: '10:05', text: 'אני יכול. אסיים פגישה ב-16:00 ואקפוץ' }),
            msg({ sender: 'eitan', dir: 'in', t: '10:09', text: 'מעולה. אני לוקח את אבא לבדיקה אחר הצהריים' }),
            msg({
              sender: 'dana',
              dir: 'in',
              t: '10:11',
              text: 'תודה ❤️ שלחתי לכם את הכתובת של המרפאה',
              attach: { kind: 'pdf', name: 'הפניה_ד״ר_שמש.pdf', size: '240 KB', state: 'present' },
            }),
          ],
        },
        {
          date: 'היום',
          msgs: [
            msg({ sender: 'maya', dir: 'in', t: '09:20', text: 'הצילו, שכחתי את הקלמר בבית 😭' }),
            msg({ sender: 'noam', dir: 'out', t: '09:24', text: 'אביא לך בהפסקה. איזה שיעור יש לך עכשיו?' }),
            msg({ sender: 'maya', dir: 'in', t: '09:25', text: 'מתמטיקה אצל המורה רחל' }),
            msg({
              sender: 'dana',
              dir: 'in',
              t: '09:31',
              text: 'תראו איזה יופי בים אתמול',
              attach: { kind: 'image', name: 'IMG_4821.jpg', size: '2.1 MB', state: 'present', dur: null },
            }),
            msg({ sender: 'noam', dir: 'out', t: '09:33', text: 'מקסים! נצא שוב בשבת?' }),
            msg({
              sender: 'eitan',
              dir: 'in',
              t: '09:40',
              text: 'אני בעד. אביא מנגל',
              attach: { kind: 'video', name: 'VID_0099.mp4', size: '14 MB', state: 'requestable', dur: '0:48' },
            }),
            msg({ sender: 'dana', dir: 'in', t: '09:42', text: 'סגור. אדאג לסלטים 🥗' }),
          ],
        },
      ],
    });

    // 2) Arabic supplier (1:1) — translation showcase
    chats.push({
      id: 'c_ali',
      appId: 'wm',
      type: 'dm',
      title: 'علي — ספק חלקים',
      color: ac('ali'),
      letter: 'ع',
      participants: ['noam', 'ali'],
      online: ['ali'],
      admins: [],
      left: [],
      time: '08:55',
      unread: 0,
      days: [
        {
          date: 'אתמול',
          msgs: [
            msg({
              sender: 'ali',
              dir: 'in',
              t: '14:20',
              lang: 'ar',
              text: 'مرحبا صديقي، الشحنة جاهزة للإرسال غدا صباحا.',
              tr: 'שלום ידידי, המשלוח מוכן לשליחה מחר בבוקר.',
            }),
            msg({ sender: 'noam', dir: 'out', t: '14:25', text: 'מצוין. כמה ארגזים בסך הכל?' }),
            msg({
              sender: 'ali',
              dir: 'in',
              t: '14:31',
              lang: 'ar',
              text: 'اثنا عشر صندوقا. سأرسل لك قائمة المحتويات الآن.',
              tr: 'שנים עשר ארגזים. אשלח לך כעת את רשימת התכולה.',
              attach: { kind: 'pdf', name: 'packing_list_0612.pdf', size: '88 KB', state: 'present' },
            }),
            msg({ sender: 'noam', dir: 'out', t: '14:36', text: 'קיבלתי. תעדכן אותי כשהמשאית יוצאת' }),
          ],
        },
        {
          date: 'היום',
          msgs: [
            msg({
              sender: 'ali',
              dir: 'in',
              t: '08:50',
              lang: 'ar',
              text: 'المرحبة! المشحنة في الطريق الآن. رقم التتبع في الصورة.',
              tr: 'בוקר טוב! המשלוח בדרך כעת. מספר המעקב בתמונה.',
              attach: { kind: 'image', name: 'tracking_slip.jpg', size: '640 KB', state: 'requestable' },
            }),
            msg({ sender: 'noam', dir: 'out', t: '08:55', text: 'תודה רבה علي 🙏' }),
          ],
        },
      ],
    });

    // 3) English (1:1)
    chats.push({
      id: 'c_david',
      appId: 'tg',
      type: 'dm',
      title: 'David Cohen — London',
      color: ac('david'),
      letter: 'D',
      participants: ['noam', 'david'],
      online: [],
      admins: [],
      left: [],
      time: 'אתמול',
      unread: 0,
      days: [
        {
          date: 'יום שני',
          msgs: [
            msg({
              sender: 'david',
              dir: 'in',
              t: '17:40',
              lang: 'en',
              text: 'Hey, did the wire transfer clear on your end?',
              tr: 'היי, האם ההעברה הבנקאית נקלטה אצלך?',
            }),
            msg({
              sender: 'noam',
              dir: 'out',
              t: '17:52',
              lang: 'en',
              text: 'Yes, landed this morning. Sending the signed contract now.',
              tr: 'כן, נכנס הבוקר. שולח עכשיו את החוזה החתום.',
            }),
            msg({
              sender: 'noam',
              dir: 'out',
              t: '17:53',
              text: '',
              attach: { kind: 'pdf', name: 'Agreement_signed.pdf', size: '1.2 MB', state: 'present' },
            }),
            msg({
              sender: 'david',
              dir: 'in',
              t: '18:10',
              lang: 'en',
              text: "Perfect. Let's sync Thursday about the Q3 numbers.",
              tr: 'מושלם. בוא נסנכרן ביום חמישי על המספרים של רבעון 3.',
            }),
          ],
        },
      ],
    });

    // 4) Construction project group (Hebrew + English mix)
    chats.push({
      id: 'c_build',
      appId: 'wm',
      type: 'group',
      title: 'פרויקט הבנייה — רחוב הברזל',
      color: ac('build'),
      letter: 'פ',
      participants: ['noam', 'avi', 'yossi', 'sarah', 'david'],
      online: ['avi', 'yossi'],
      admins: ['noam'],
      left: [],
      time: '07:30',
      unread: 12,
      days: [
        {
          date: 'היום',
          msgs: [
            msg({ sender: 'avi', dir: 'in', t: '07:05', text: 'הצוות בשטח. יוצקים את היסודות הבוקר.' }),
            msg({
              sender: 'avi',
              dir: 'in',
              t: '07:06',
              text: '',
              attach: { kind: 'image', name: 'site_morning.jpg', size: '3.4 MB', state: 'present' },
            }),
            msg({ sender: 'yossi', dir: 'in', t: '07:12', text: 'צריך אישור על הברזל לפני היציקה. שלחתם למהנדס?' }),
            msg({ sender: 'noam', dir: 'out', t: '07:15', text: 'שלחתי אתמול. מחכה לחתימה.' }),
            msg({
              sender: 'sarah',
              dir: 'in',
              t: '07:22',
              lang: 'en',
              text: 'Engineer approved at 06:50. Document attached, go ahead.',
              tr: 'המהנדס אישר ב-06:50. המסמך מצורף, אפשר להמשיך.',
              attach: { kind: 'pdf', name: 'rebar_approval.pdf', size: '310 KB', state: 'present' },
            }),
            msg({
              sender: 'avi',
              dir: 'in',
              t: '07:25',
              text: 'מצוין, מתחילים. אעלה וידאו של היציקה',
              attach: { kind: 'video', name: 'pour_start.mp4', size: '52 MB', state: 'unavailable', dur: '2:14' },
            }),
            msg({ sender: 'noam', dir: 'out', t: '07:30', text: '👍 תעדכנו בסוף היום' }),
          ],
        },
      ],
    });

    // 5) Russian parts supplier — translation
    chats.push({
      id: 'c_dmitri',
      appId: 'sg',
      type: 'dm',
      title: 'Дмитрий — חלקי חילוף',
      color: ac('dmitri'),
      letter: 'Д',
      participants: ['noam', 'dmitri'],
      online: ['dmitri'],
      admins: [],
      left: [],
      time: 'אתמול',
      unread: 1,
      days: [
        {
          date: 'אתמול',
          msgs: [
            msg({
              sender: 'dmitri',
              dir: 'in',
              t: '11:10',
              lang: 'ru',
              text: 'Привет! Детали отправлены, должны прийти в четверг.',
              tr: 'שלום! החלקים נשלחו, אמורים להגיע ביום חמישי.',
            }),
            msg({ sender: 'noam', dir: 'out', t: '11:30', text: 'תודה דמיטרי. אפשר לקבל חשבונית?' }),
            msg({
              sender: 'dmitri',
              dir: 'in',
              t: '11:48',
              lang: 'ru',
              text: 'Конечно, вот счёт. Оплата в течение 14 дней.',
              tr: 'בוודאי, הנה החשבונית. תשלום תוך 14 יום.',
              attach: { kind: 'pdf', name: 'invoice_4471.pdf', size: '120 KB', state: 'present' },
            }),
            msg({
              sender: 'dmitri',
              dir: 'in',
              t: '11:49',
              lang: 'ru',
              text: 'И небольшое видео упаковки.',
              tr: 'וגם סרטון קצר של האריזה.',
              attach: { kind: 'video', name: 'packing.mp4', size: '22 MB', state: 'requestable', dur: '1:02' },
            }),
          ],
        },
      ],
    });

    // 6) Mom (Hebrew, 1:1)
    chats.push({
      id: 'c_mom',
      appId: 'wm',
      type: 'dm',
      title: 'אמא ❤️',
      color: ac('mom'),
      letter: 'א',
      participants: ['noam', 'rinat'],
      online: [],
      admins: [],
      left: [],
      time: 'אתמול',
      unread: 0,
      days: [
        {
          date: 'אתמול',
          msgs: [
            msg({ sender: 'rinat', dir: 'in', t: '19:02', text: 'אכלת משהו היום? אתה נשמע עייף בטלפון' }),
            msg({ sender: 'noam', dir: 'out', t: '19:20', text: 'אכלתי אמא 😅 הכל טוב, רק הרבה עבודה' }),
            msg({ sender: 'rinat', dir: 'in', t: '19:22', text: 'תבוא לארוחת שישי, הכנתי לך את המרק שאתה אוהב' }),
            msg({ sender: 'noam', dir: 'out', t: '19:25', text: 'באתי. תודה ❤️' }),
          ],
        },
      ],
    });

    // 7) Football group (Hebrew)
    chats.push({
      id: 'c_ball',
      appId: 'tg',
      type: 'group',
      title: 'כדורגל רביעי ⚽',
      color: ac('ball'),
      letter: 'כ',
      participants: ['noam', 'eitan', 'avi', 'yossi', 'dmitri'],
      online: ['eitan'],
      admins: ['eitan'],
      left: [],
      time: 'שלישי',
      unread: 0,
      days: [
        {
          date: 'יום שלישי',
          msgs: [
            msg({ sender: 'eitan', dir: 'in', t: '20:00', text: 'מי בא מחר? צריך 10' }),
            msg({ sender: 'noam', dir: 'out', t: '20:03', text: 'אני בפנים' }),
            msg({ sender: 'avi', dir: 'in', t: '20:05', text: '+1' }),
            msg({ sender: 'yossi', dir: 'in', t: '20:14', text: 'אני פצוע, אשב הפעם' }),
          ],
        },
      ],
    });

    // 8) Sarah work (English)
    chats.push({
      id: 'c_sarah',
      appId: 'mz',
      type: 'dm',
      title: 'Sarah Reed — Work',
      color: ac('sarah'),
      letter: 'S',
      participants: ['noam', 'sarah'],
      online: ['sarah'],
      admins: [],
      left: [],
      time: 'שבת',
      unread: 0,
      days: [
        {
          date: 'יום שבת',
          msgs: [
            msg({
              sender: 'sarah',
              dir: 'in',
              t: '12:00',
              lang: 'en',
              text: 'Slides are ready for Monday. Want a quick review call?',
              tr: 'המצגת מוכנה ליום שני. רוצה שיחת סקירה קצרה?',
              attach: { kind: 'pdf', name: 'Q3_review_v4.pdf', size: '4.8 MB', state: 'present' },
            }),
            msg({
              sender: 'noam',
              dir: 'out',
              t: '12:40',
              lang: 'en',
              text: 'Sure, 3pm works.',
              tr: 'בטח, 15:00 מתאים.',
            }),
          ],
        },
      ],
    });

    // ---- extended corpus ----
    const X = (id, appId, type, title, letter, participants, online, admins, time, unread, _m, days) =>
      chats.push({
        id,
        appId,
        type,
        title,
        color: ac(id),
        letter,
        participants,
        online,
        admins,
        left: [],
        time,
        unread,
        days,
      });

    X(
      'c_sales',
      'wm',
      'group',
      'צוות מכירות — צפון',
      'צ',
      ['noam', 'shira', 'gil', 'hadas', 'ron'],
      ['shira', 'gil'],
      ['shira'],
      '10:15',
      5,
      false,
      [
        {
          date: 'יום ראשון',
          msgs: [
            msg({
              sender: 'shira',
              dir: 'in',
              t: '08:30',
              text: 'בוקר טוב צוות. יעד השבוע: 40 פגישות. מי לוקח את חיפה?',
            }),
            msg({ sender: 'gil', dir: 'in', t: '08:34', text: 'אני על חיפה והקריות' }),
            msg({ sender: 'hadas', dir: 'in', t: '08:40', text: 'אני לוקחת את נהריה, יש לי שם שלושה לקוחות חמים' }),
            msg({ sender: 'noam', dir: 'out', t: '08:52', text: 'אני אסגור את עכו. שירה, תשלחי את המחירון המעודכן?' }),
            msg({
              sender: 'shira',
              dir: 'in',
              t: '08:55',
              text: '',
              attach: { kind: 'pdf', name: 'מחירון_ספטמבר.pdf', size: '1.4 MB', state: 'present' },
            }),
          ],
        },
        {
          date: 'אתמול',
          msgs: [
            msg({ sender: 'ron', dir: 'in', t: '16:10', text: 'סגרתי עסקה עם הסוכנות בכרמיאל 🎉 180 אלף' }),
            msg({ sender: 'shira', dir: 'in', t: '16:12', text: 'אלוף! תעלה את החוזה לתיקייה' }),
            msg({
              sender: 'ron',
              dir: 'in',
              t: '16:20',
              text: '',
              attach: { kind: 'pdf', name: 'חוזה_כרמיאל.pdf', size: '780 KB', state: 'requestable' },
            }),
            msg({ sender: 'gil', dir: 'in', t: '17:45', text: 'הלקוח בחיפה ביקש הנחה של 15%. מה עושים?' }),
            msg({ sender: 'noam', dir: 'out', t: '17:50', text: 'עד 10% בלי אישור. מעבר לזה תעביר אליי' }),
          ],
        },
        {
          date: 'היום',
          msgs: [
            msg({ sender: 'hadas', dir: 'in', t: '09:40', text: 'מישהו יודע אם הרכב של החברה פנוי מחר?' }),
            msg({ sender: 'gil', dir: 'in', t: '09:48', text: 'אני לקחתי אותו עד רביעי, סורי' }),
            msg({
              sender: 'shira',
              dir: 'in',
              t: '10:02',
              text: 'הקלטה מהשיחה עם המנכ״ל — חובה לשמוע',
              attach: { kind: 'audio', name: 'שיחה_מנכל.opus', size: '1.1 MB', state: 'present', dur: '3:12' },
            }),
            msg({ sender: 'noam', dir: 'out', t: '10:15', text: 'שמעתי. נדבר על זה בישיבה ב-12' }),
          ],
        },
      ],
    );

    X('c_shira', 'tg', 'dm', 'שירה אלון', 'ש', ['noam', 'shira'], ['shira'], [], '10:30', 2, false, [
      {
        date: 'אתמול',
        msgs: [
          msg({ sender: 'shira', dir: 'in', t: '21:05', text: 'אפשר לדבר רגע בפרטי? לא רוצה שזה יהיה בקבוצה' }),
          msg({ sender: 'noam', dir: 'out', t: '21:10', text: 'בטח, מה קרה?' }),
          msg({ sender: 'shira', dir: 'in', t: '21:12', text: 'גיל נותן הנחות בלי לדווח. ראיתי את החשבוניות' }),
          msg({
            sender: 'shira',
            dir: 'in',
            t: '21:13',
            text: '',
            attach: { kind: 'image', name: 'screenshot_invoices.png', size: '420 KB', state: 'present' },
          }),
          msg({ sender: 'noam', dir: 'out', t: '21:30', text: 'תודה שסיפרת. אל תעשי עם זה כלום בינתיים' }),
        ],
      },
      {
        date: 'היום',
        msgs: [
          msg({ sender: 'shira', dir: 'in', t: '10:28', text: 'דיברת איתו?' }),
          msg({ sender: 'shira', dir: 'in', t: '10:30', text: 'הוא שאל אותי אם סיפרתי למישהו 😬' }),
        ],
      },
    ]);

    X('c_tamar', 'pl', 'dm', 'תמר — רואת חשבון', 'ת', ['noam', 'tamar'], [], [], 'שלישי', 0, false, [
      {
        date: '06.09.2024',
        msgs: [
          msg({ sender: 'tamar', dir: 'in', t: '11:00', text: 'נועם, חסרים לי דפי בנק של יולי ואוגוסט לדוח הרבעוני' }),
          msg({ sender: 'noam', dir: 'out', t: '11:20', text: 'אשלח עד סוף היום' }),
          msg({
            sender: 'noam',
            dir: 'out',
            t: '18:02',
            text: '',
            attach: { kind: 'pdf', name: 'דפי_בנק_07-08.pdf', size: '2.3 MB', state: 'present' },
          }),
          msg({ sender: 'tamar', dir: 'in', t: '18:30', text: 'קיבלתי. יש העברה של 45,000 ב-14.8 בלי פירוט, מה זה?' }),
          msg({ sender: 'noam', dir: 'out', t: '18:41', text: 'הלוואה מחבר. אסביר בטלפון' }),
        ],
      },
      {
        date: 'יום שלישי',
        msgs: [
          msg({ sender: 'tamar', dir: 'in', t: '09:15', text: 'צריכה מסמך שמאשר את ההלוואה, אחרת זה ייחשב הכנסה' }),
          msg({ sender: 'noam', dir: 'out', t: '09:40', text: 'אדאג לזה השבוע' }),
        ],
      },
    ]);

    X('c_bank', 'vc', 'dm', 'בנק הצפון — שירות', 'ב', ['noam', 'bank'], [], [], 'אתמול', 1, true, [
      {
        date: '05.09.2024',
        msgs: [
          msg({ sender: 'bank', dir: 'in', t: '08:00', text: 'בוצעה העברה יוצאת ע״ס 12,400 ₪ לחשבון 12-611-****88.' }),
          msg({ sender: 'bank', dir: 'in', t: '13:22', text: 'קוד האימות שלך: 481 902. אין למסור קוד זה לאף אחד.' }),
        ],
      },
      {
        date: 'אתמול',
        msgs: [
          msg({ sender: 'bank', dir: 'in', t: '10:05', text: 'התקבלה העברה נכנסת ע״ס 45,000 ₪ מחשבון בחו״ל.' }),
          msg({
            sender: 'bank',
            dir: 'in',
            t: '10:06',
            text: 'לפרטים נוספים יש לפנות לסניף.',
            attach: { kind: 'pdf', name: 'אישור_העברה_SWIFT.pdf', size: '96 KB', state: 'unavailable' },
          }),
        ],
      },
    ]);

    X(
      'c_khaled_ops',
      'lx',
      'group',
      'مجموعة النقل — الشمال',
      'م',
      ['khaled', 'ali', 'omar', 'youssef', 'lina'],
      ['khaled', 'omar'],
      ['khaled'],
      '11:40',
      8,
      false,
      [
        {
          date: '03.09.2024',
          msgs: [
            msg({
              sender: 'khaled',
              dir: 'out',
              t: '07:10',
              lang: 'ar',
              text: 'صباح الخير يا شباب. الشاحنة الثانية تتحرك الساعة التاسعة.',
              tr: 'בוקר טוב חבר׳ה. המשאית השנייה יוצאת בשעה תשע.',
            }),
            msg({
              sender: 'omar',
              dir: 'in',
              t: '07:18',
              lang: 'ar',
              text: 'تمام. هل الأوراق جاهزة للمعبر؟',
              tr: 'בסדר. המסמכים למעבר מוכנים?',
            }),
            msg({
              sender: 'ali',
              dir: 'in',
              t: '07:25',
              lang: 'ar',
              text: 'نعم، أرسلتها أمس لعمر.',
              tr: 'כן, שלחתי אותם אתמול לעומר.',
              attach: { kind: 'pdf', name: 'crossing_docs.pdf', size: '410 KB', state: 'present' },
            }),
            msg({
              sender: 'youssef',
              dir: 'in',
              t: '08:02',
              lang: 'ar',
              text: 'أنا في عمّان، البضاعة وصلت المستودع.',
              tr: 'אני בעמאן, הסחורה הגיעה למחסן.',
            }),
          ],
        },
        {
          date: 'אתמול',
          msgs: [
            msg({
              sender: 'omar',
              dir: 'in',
              t: '19:30',
              lang: 'ar',
              text: 'في تأخير على المعبر، التفتيش طويل اليوم.',
              tr: 'יש עיכוב במעבר, הבדיקה ארוכה היום.',
            }),
            msg({
              sender: 'khaled',
              dir: 'out',
              t: '19:34',
              lang: 'ar',
              text: 'لا تتكلم في التفاصيل هنا. اتصل بي.',
              tr: 'אל תדבר על פרטים כאן. תתקשר אליי.',
            }),
            msg({
              sender: 'omar',
              dir: 'in',
              t: '19:36',
              text: '',
              attach: { kind: 'audio', name: 'voice_1936.opus', size: '280 KB', state: 'requestable', dur: '0:41' },
            }),
          ],
        },
        {
          date: 'היום',
          msgs: [
            msg({
              sender: 'lina',
              dir: 'in',
              t: '10:50',
              lang: 'ar',
              text: 'الحساب تم تحويله. أرسلت الإيصال لخالد.',
              tr: 'הסכום הועבר. שלחתי את הקבלה לח׳אלד.',
            }),
            msg({
              sender: 'youssef',
              dir: 'in',
              t: '11:12',
              lang: 'ar',
              text: 'صورة الشحنة بعد التحميل',
              tr: 'תמונה של המשלוח אחרי ההעמסה',
              attach: { kind: 'image', name: 'IMG_load_22.jpg', size: '2.7 MB', state: 'present' },
            }),
            msg({
              sender: 'khaled',
              dir: 'out',
              t: '11:40',
              lang: 'ar',
              text: 'ممتاز. الاجتماع يوم الأحد في نفس المكان.',
              tr: 'מצוין. הפגישה ביום ראשון באותו מקום.',
            }),
          ],
        },
      ],
    );

    X('c_lina', 'kc', 'dm', 'لينا — حسابات', 'ل', ['khaled', 'lina'], ['lina'], [], '10:52', 0, false, [
      {
        date: 'אתמול',
        msgs: [
          msg({
            sender: 'khaled',
            dir: 'out',
            t: '15:00',
            lang: 'ar',
            text: 'لينا، كم بقي في الحساب بعد الدفعة الأخيرة؟',
            tr: 'לינה, כמה נשאר בחשבון אחרי התשלום האחרון?',
          }),
          msg({
            sender: 'lina',
            dir: 'in',
            t: '15:22',
            lang: 'ar',
            text: 'حوالي ثمانين ألف. أرسل لك الكشف.',
            tr: 'בערך שמונים אלף. אשלח לך את הדוח.',
            attach: { kind: 'pdf', name: 'كشف_حساب.pdf', size: '150 KB', state: 'present' },
          }),
          msg({
            sender: 'khaled',
            dir: 'out',
            t: '15:30',
            lang: 'ar',
            text: 'حوّلي عشرين لعلي اليوم.',
            tr: 'תעבירי עשרים לעלי היום.',
          }),
        ],
      },
      {
        date: 'היום',
        msgs: [
          msg({
            sender: 'lina',
            dir: 'in',
            t: '10:48',
            lang: 'ar',
            text: 'تم. هذا الإيصال.',
            tr: 'בוצע. זו הקבלה.',
            attach: { kind: 'image', name: 'receipt_0912.jpg', size: '310 KB', state: 'present' },
          }),
          msg({ sender: 'khaled', dir: 'out', t: '10:52', lang: 'ar', text: 'شكراً 🙏', tr: 'תודה 🙏' }),
        ],
      },
    ]);

    X('c_youssef', 'lx', 'dm', 'يوسف — عمّان', 'ي', ['khaled', 'youssef'], [], [], 'שבת', 0, false, [
      {
        date: 'יום שבת',
        msgs: [
          msg({
            sender: 'youssef',
            dir: 'in',
            t: '20:10',
            lang: 'ar',
            text: 'أخي، الزبون الجديد يريد ضعف الكمية الشهر القادم.',
            tr: 'אחי, הלקוח החדש רוצה כמות כפולה בחודש הבא.',
          }),
          msg({
            sender: 'khaled',
            dir: 'out',
            t: '20:25',
            lang: 'ar',
            text: 'نحتاج شاحنة ثالثة. سأتكلم مع عمر.',
            tr: 'נצטרך משאית שלישית. אדבר עם עומר.',
          }),
          msg({
            sender: 'youssef',
            dir: 'in',
            t: '20:31',
            lang: 'ar',
            text: 'رقم السائق الجديد في الصورة.',
            tr: 'המספר של הנהג החדש בתמונה.',
            attach: { kind: 'image', name: 'driver_card.jpg', size: '520 KB', state: 'requestable' },
          }),
        ],
      },
    ]);

    X('c_olga', 'sg', 'dm', 'Ольга — логистика', 'О', ['dmitri', 'olga'], ['olga'], [], '09:05', 3, false, [
      {
        date: '06.09.2024',
        msgs: [
          msg({
            sender: 'olga',
            dir: 'in',
            t: '14:00',
            lang: 'ru',
            text: 'Дима, склад в Риге подтвердил приём на следующей неделе.',
            tr: 'דימה, המחסן בריגה אישר קבלה בשבוע הבא.',
          }),
          msg({
            sender: 'dmitri',
            dir: 'out',
            t: '14:12',
            lang: 'ru',
            text: 'Отлично. Сколько паллет они примут?',
            tr: 'מצוין. כמה משטחים הם יקבלו?',
          }),
          msg({
            sender: 'olga',
            dir: 'in',
            t: '14:15',
            lang: 'ru',
            text: 'До двадцати. Договор во вложении.',
            tr: 'עד עשרים. החוזה מצורף.',
            attach: { kind: 'pdf', name: 'договор_склад.pdf', size: '640 KB', state: 'present' },
          }),
        ],
      },
      {
        date: 'היום',
        msgs: [
          msg({
            sender: 'olga',
            dir: 'in',
            t: '08:40',
            lang: 'ru',
            text: 'Таможня задержала одну машину. Нужны документы на груз.',
            tr: 'המכס עיכב משאית אחת. צריך מסמכים על המטען.',
          }),
          msg({
            sender: 'olga',
            dir: 'in',
            t: '08:41',
            text: '',
            attach: { kind: 'image', name: 'customs_notice.jpg', size: '880 KB', state: 'present' },
          }),
          msg({
            sender: 'olga',
            dir: 'in',
            t: '09:05',
            lang: 'ru',
            text: 'Позвони, как сможешь. Срочно.',
            tr: 'תתקשר כשתוכל. דחוף.',
          }),
        ],
      },
    ]);

    X(
      'c_ru_group',
      'sg',
      'group',
      'Партнёры — Восток',
      'П',
      ['dmitri', 'olga', 'sergei', 'katya'],
      ['sergei'],
      ['dmitri'],
      'אתמול',
      0,
      true,
      [
        {
          date: 'יום ראשון',
          msgs: [
            msg({
              sender: 'sergei',
              dir: 'in',
              t: '12:00',
              lang: 'ru',
              text: 'Коллеги, итоги за август в таблице.',
              tr: 'עמיתים, סיכום אוגוסט בטבלה.',
              attach: { kind: 'pdf', name: 'итоги_август.pdf', size: '1.9 MB', state: 'present' },
            }),
            msg({
              sender: 'katya',
              dir: 'in',
              t: '12:20',
              lang: 'ru',
              text: 'Выручка выросла на 18%, неплохо!',
              tr: 'ההכנסות עלו ב-18%, לא רע!',
            }),
            msg({
              sender: 'dmitri',
              dir: 'out',
              t: '12:45',
              lang: 'ru',
              text: 'Хорошо. В сентябре открываем направление на Тель-Авив.',
              tr: 'טוב. בספטמבר פותחים את הקו לתל אביב.',
            }),
          ],
        },
        {
          date: 'אתמול',
          msgs: [
            msg({
              sender: 'sergei',
              dir: 'in',
              t: '18:30',
              lang: 'ru',
              text: 'Кто летит в Израиль на встречу с Ноамом?',
              tr: 'מי טס לישראל לפגישה עם נועם?',
            }),
            msg({
              sender: 'dmitri',
              dir: 'out',
              t: '18:42',
              lang: 'ru',
              text: 'Я и Катя. Билеты на 20-е.',
              tr: 'אני וקטיה. כרטיסים ל-20.',
            }),
            msg({
              sender: 'katya',
              dir: 'in',
              t: '18:50',
              text: '',
              attach: { kind: 'pdf', name: 'boarding_pass_TLV.pdf', size: '210 KB', state: 'requestable' },
            }),
          ],
        },
      ],
    );

    X('c_katya', 'tg', 'dm', 'Катя', 'К', ['dmitri', 'katya'], [], [], 'שלישי', 0, false, [
      {
        date: 'יום שלישי',
        msgs: [
          msg({
            sender: 'katya',
            dir: 'in',
            t: '22:10',
            lang: 'ru',
            text: 'Ты забронировал гостиницу в Тель-Авиве?',
            tr: 'הזמנת מלון בתל אביב?',
          }),
          msg({
            sender: 'dmitri',
            dir: 'out',
            t: '22:14',
            lang: 'ru',
            text: 'Да, у моря. Три ночи.',
            tr: 'כן, ליד הים. שלושה לילות.',
          }),
          msg({ sender: 'katya', dir: 'in', t: '22:15', text: '😍' }),
        ],
      },
    ]);

    X('c_emma', 'mz', 'dm', 'Emma Blake — Legal', 'E', ['sarah', 'emma'], ['emma'], [], '11:20', 1, false, [
      {
        date: '05.09.2024',
        msgs: [
          msg({
            sender: 'emma',
            dir: 'in',
            t: '09:30',
            lang: 'en',
            text: 'Sarah, I reviewed the Israeli contract. Clause 7 is a problem.',
            tr: 'שרה, עברתי על החוזה הישראלי. סעיף 7 בעייתי.',
          }),
          msg({
            sender: 'sarah',
            dir: 'out',
            t: '09:45',
            lang: 'en',
            text: 'The payment routing one? Noam insisted on it.',
            tr: 'זה של ניתוב התשלומים? נועם התעקש עליו.',
          }),
          msg({
            sender: 'emma',
            dir: 'in',
            t: '09:52',
            lang: 'en',
            text: 'Yes. Routing through a third country raises compliance flags.',
            tr: 'כן. ניתוב דרך מדינה שלישית מעורר דגלים של ציות.',
            attach: { kind: 'pdf', name: 'contract_redline.pdf', size: '930 KB', state: 'present' },
          }),
        ],
      },
      {
        date: 'היום',
        msgs: [
          msg({
            sender: 'emma',
            dir: 'in',
            t: '11:20',
            lang: 'en',
            text: 'Any update? Legal needs an answer by Friday.',
            tr: 'יש עדכון? המחלקה המשפטית צריכה תשובה עד שישי.',
          }),
        ],
      },
    ]);

    X(
      'c_london',
      'mz',
      'group',
      'London Office',
      'L',
      ['sarah', 'emma', 'tom', 'mike', 'david'],
      ['tom'],
      ['tom'],
      'אתמול',
      4,
      false,
      [
        {
          date: 'יום שני',
          msgs: [
            msg({
              sender: 'tom',
              dir: 'in',
              t: '09:00',
              lang: 'en',
              text: 'Morning all. Standup moved to 10 today.',
              tr: 'בוקר טוב לכולם. הסטנדאפ הוזז ל-10 היום.',
            }),
            msg({
              sender: 'mike',
              dir: 'in',
              t: '09:12',
              lang: 'en',
              text: 'Dialing in from NY, audio only.',
              tr: 'מתחבר מניו יורק, אודיו בלבד.',
            }),
            msg({
              sender: 'david',
              dir: 'in',
              t: '10:40',
              lang: 'en',
              text: 'Notes from the call attached.',
              tr: 'סיכום השיחה מצורף.',
              attach: { kind: 'pdf', name: 'standup_notes.pdf', size: '72 KB', state: 'present' },
            }),
          ],
        },
        {
          date: 'אתמול',
          msgs: [
            msg({
              sender: 'sarah',
              dir: 'out',
              t: '15:05',
              lang: 'en',
              text: 'Who is covering the Tel Aviv visit next week?',
              tr: 'מי מכסה את הביקור בתל אביב בשבוע הבא?',
            }),
            msg({
              sender: 'tom',
              dir: 'in',
              t: '15:10',
              lang: 'en',
              text: 'David and you. Flights booked for the 19th.',
              tr: 'דייוויד ואת. הטיסות הוזמנו ל-19.',
            }),
            msg({
              sender: 'mike',
              dir: 'in',
              t: '15:30',
              lang: 'en',
              text: 'Team photo from the offsite 📸',
              tr: 'תמונה קבוצתית מהאוף־סייט 📸',
              attach: { kind: 'image', name: 'offsite_team.jpg', size: '4.2 MB', state: 'present' },
            }),
            msg({
              sender: 'emma',
              dir: 'in',
              t: '16:00',
              lang: 'en',
              text: 'Reminder: nothing about the Israeli deal in this group please.',
              tr: 'תזכורת: שום דבר על העסקה הישראלית בקבוצה הזו בבקשה.',
            }),
          ],
        },
      ],
    );

    X('c_mike', 'kc', 'dm', 'Mike Turner — NY', 'M', ['sarah', 'mike'], [], [], 'שבת', 0, true, [
      {
        date: 'יום שבת',
        msgs: [
          msg({
            sender: 'mike',
            dir: 'in',
            t: '02:14',
            lang: 'en',
            text: "Can't sleep. Are we sure about the Tel Aviv partner?",
            tr: 'לא מצליח לישון. אנחנו בטוחים לגבי השותף בתל אביב?',
          }),
          msg({
            sender: 'sarah',
            dir: 'out',
            t: '08:30',
            lang: 'en',
            text: "Let's talk Monday, not here.",
            tr: 'בוא נדבר ביום שני, לא כאן.',
          }),
        ],
      },
    ]);

    X(
      'c_channel',
      'tg',
      'group',
      'דרושים — צפון 📢',
      'ד',
      ['avi', 'ron', 'gil', 'lior', 'hadas'],
      [],
      ['avi'],
      '08:10',
      21,
      true,
      [
        {
          date: 'יום ראשון',
          msgs: [
            msg({
              sender: 'avi',
              dir: 'out',
              t: '07:00',
              text: 'דרושים פועלי בניין לפרויקט בחיפה. תשלום יומי. לפרטים בפרטי.',
            }),
            msg({ sender: 'ron', dir: 'in', t: '07:30', text: 'כמה ליום?' }),
            msg({ sender: 'avi', dir: 'out', t: '07:35', text: 'בפרטי בלבד' }),
          ],
        },
        {
          date: 'היום',
          msgs: [
            msg({
              sender: 'avi',
              dir: 'out',
              t: '08:00',
              text: 'עדכון: צריך גם נהג משאית עם רישיון C',
              attach: { kind: 'image', name: 'job_poster.jpg', size: '1.2 MB', state: 'present' },
            }),
            msg({ sender: 'lior', dir: 'in', t: '08:10', text: 'יש לי רישיון, שולח הודעה' }),
          ],
        },
      ],
    );

    X(
      'c_suppliers',
      'vc',
      'group',
      'ספקים — Suppliers',
      'ס',
      ['avi', 'ali', 'dmitri', 'david', 'yossi'],
      ['yossi'],
      ['avi'],
      'אתמול',
      2,
      false,
      [
        {
          date: '28.08.2024',
          msgs: [
            msg({ sender: 'avi', dir: 'out', t: '10:00', text: 'שלום לכולם, פתחתי קבוצה לתיאום משלוחים לפרויקט' }),
            msg({
              sender: 'david',
              dir: 'in',
              t: '10:20',
              lang: 'en',
              text: 'Thanks Avi. Please share delivery windows.',
              tr: 'תודה אבי. נא לשתף חלונות אספקה.',
            }),
            msg({
              sender: 'ali',
              dir: 'in',
              t: '10:45',
              lang: 'ar',
              text: 'نحن جاهزون من الأسبوع القادم.',
              tr: 'אנחנו מוכנים מהשבוע הבא.',
            }),
            msg({
              sender: 'dmitri',
              dir: 'in',
              t: '11:02',
              lang: 'ru',
              text: 'Наша поставка — после 10 сентября.',
              tr: 'האספקה שלנו — אחרי 10 בספטמבר.',
            }),
          ],
        },
        {
          date: 'אתמול',
          msgs: [
            msg({
              sender: 'yossi',
              dir: 'in',
              t: '13:15',
              text: 'לוח זמנים מעודכן לכל הספקים',
              attach: { kind: 'pdf', name: 'לוח_אספקות.pdf', size: '330 KB', state: 'present' },
            }),
            msg({
              sender: 'ali',
              dir: 'in',
              t: '13:40',
              lang: 'ar',
              text: 'هل يمكن الدفع نقداً هذه المرة؟',
              tr: 'אפשר לשלם במזומן הפעם?',
            }),
            msg({ sender: 'avi', dir: 'out', t: '13:42', text: 'נדבר בפרטי' }),
          ],
        },
      ],
    );

    X('c_lior_dm', 'lx', 'dm', 'אבי — עבודה', 'א', ['lior', 'avi'], ['avi'], [], '09:30', 1, false, [
      {
        date: 'היום',
        msgs: [
          msg({ sender: 'lior', dir: 'out', t: '08:15', text: 'היי, ראיתי את המודעה. יש לי רישיון C ו-6 שנות ניסיון' }),
          msg({ sender: 'avi', dir: 'in', t: '08:40', text: 'מעולה. העבודה בלילות, זה מתאים?' }),
          msg({ sender: 'lior', dir: 'out', t: '08:45', text: 'כן. מה בדיוק מובילים?' }),
          msg({
            sender: 'avi',
            dir: 'in',
            t: '09:30',
            text: 'חומרי בניין. תבוא מחר ב-22:00 לאזור התעשייה, אשלח מיקום',
            attach: { kind: 'image', name: 'location_pin.png', size: '180 KB', state: 'present' },
          }),
        ],
      },
    ]);

    X(
      'c_gym',
      'kc',
      'group',
      'חדר כושר 5:30 💪',
      'ח',
      ['lior', 'ron', 'tamar', 'gil'],
      ['ron'],
      ['ron'],
      'שלישי',
      0,
      true,
      [
        {
          date: 'יום שלישי',
          msgs: [
            msg({ sender: 'ron', dir: 'in', t: '05:10', text: 'מי מגיע?' }),
            msg({ sender: 'lior', dir: 'out', t: '05:12', text: 'בדרך' }),
            msg({ sender: 'tamar', dir: 'in', t: '05:20', text: 'היום מוותרת 😴' }),
            msg({
              sender: 'gil',
              dir: 'in',
              t: '06:40',
              text: 'שיא חדש בסקוואט',
              attach: { kind: 'video', name: 'squat_pr.mp4', size: '18 MB', state: 'requestable', dur: '0:22' },
            }),
          ],
        },
      ],
    );

    X(
      'c_neighbors',
      'pl',
      'group',
      'ועד בית — הרצל 12',
      'ו',
      ['lior', 'hadas', 'yossi', 'maya'],
      [],
      ['hadas'],
      '05.09',
      0,
      true,
      [
        {
          date: '05.09.2024',
          msgs: [
            msg({ sender: 'hadas', dir: 'in', t: '19:00', text: 'תזכורת: תשלום ועד לספטמבר עד ה-10' }),
            msg({ sender: 'yossi', dir: 'in', t: '19:30', text: 'המעלית שוב תקועה בקומה 3' }),
            msg({
              sender: 'hadas',
              dir: 'in',
              t: '19:32',
              text: 'הזמנתי טכנאי למחר',
              attach: { kind: 'pdf', name: 'הצעת_מחיר_מעלית.pdf', size: '140 KB', state: 'present' },
            }),
            msg({ sender: 'lior', dir: 'out', t: '20:05', text: 'מישהו ראה את הרכב הלבן שחונה פה כל לילה?' }),
          ],
        },
      ],
    );

    const EXTRA = g.STExtra ? g.STExtra({ P, chats, msg, ac }) : { subjMeta: {} };

    // earlier history for original chats
    const EARLIER = {
      c_family: {
        date: '20.08.2024',
        msgs: [
          msg({ sender: 'eitan', dir: 'in', t: '18:00', text: 'מזל טוב למאיה! 🎂' }),
          msg({
            sender: 'dana',
            dir: 'in',
            t: '18:05',
            text: 'תמונות מהמסיבה',
            attach: { kind: 'image', name: 'party_01.jpg', size: '2.4 MB', state: 'present' },
          }),
          msg({ sender: 'rinat', dir: 'in', t: '18:30', text: 'איזו גדולה היא כבר ❤️' }),
          msg({ sender: 'noam', dir: 'out', t: '18:42', text: 'שנה טובה לכולם, מתגעגע' }),
        ],
      },
      c_ali: {
        date: '03.09.2024',
        msgs: [
          msg({
            sender: 'ali',
            dir: 'in',
            t: '09:00',
            lang: 'ar',
            text: 'السعر ارتفع قليلاً بسبب الجمارك.',
            tr: 'המחיר עלה מעט בגלל המכס.',
          }),
          msg({ sender: 'noam', dir: 'out', t: '09:20', text: 'כמה בדיוק?' }),
          msg({
            sender: 'ali',
            dir: 'in',
            t: '09:31',
            lang: 'ar',
            text: 'عشرة بالمئة. يمكن الدفع نقداً لتجنب ذلك.',
            tr: 'עשרה אחוז. אפשר לשלם במזומן כדי להימנע מזה.',
          }),
          msg({ sender: 'noam', dir: 'out', t: '09:40', text: 'נדבר על זה עם חאלד' }),
        ],
      },
      c_david: {
        date: '28.08.2024',
        msgs: [
          msg({
            sender: 'david',
            dir: 'in',
            t: '12:00',
            lang: 'en',
            text: 'Sarah is looping in legal on the new structure.',
            tr: 'שרה מערבת את המחלקה המשפטית במבנה החדש.',
          }),
          msg({ sender: 'noam', dir: 'out', t: '12:30', text: 'Keep it minimal please' }),
        ],
      },
      c_build: {
        date: '05.09.2024',
        msgs: [
          msg({ sender: 'yossi', dir: 'in', t: '16:00', text: 'הברזל הגיע חסר. 3 טון פחות ממה שהוזמן' }),
          msg({ sender: 'avi', dir: 'in', t: '16:10', text: 'דיברתי עם הספק, ישלים ביום ראשון' }),
          msg({
            sender: 'noam',
            dir: 'out',
            t: '16:15',
            text: 'תצלמו את תעודת המשלוח',
            attach: { kind: 'image', name: 'delivery_note.jpg', size: '1.1 MB', state: 'present' },
          }),
        ],
      },
      c_dmitri: {
        date: '05.09.2024',
        msgs: [
          msg({
            sender: 'dmitri',
            dir: 'in',
            t: '10:00',
            lang: 'ru',
            text: 'Ноам, прилетаем 20-го. Встреча в силе?',
            tr: 'נועם, נוחתים ב-20. הפגישה בתוקף?',
          }),
          msg({ sender: 'noam', dir: 'out', t: '10:30', text: 'בתוקף. אשלח כתובת' }),
        ],
      },
      c_sarah: {
        date: '03.09.2024',
        msgs: [
          msg({
            sender: 'noam',
            dir: 'out',
            t: '19:00',
            lang: 'en',
            text: 'Did Emma sign off on clause 7?',
            tr: 'אמה אישרה את סעיף 7?',
          }),
          msg({
            sender: 'sarah',
            dir: 'in',
            t: '19:45',
            lang: 'en',
            text: 'Not yet. She has concerns.',
            tr: 'עדיין לא. יש לה חששות.',
          }),
        ],
      },
    };
    chats.forEach((c) => {
      if (EARLIER[c.id]) {
        c.days.unshift(EARLIER[c.id]);
      }
    });

    chats.forEach((c) => {
      c.app = appById[c.appId];
    });

    // real ISO dates per day block (so date conditions actually filter)
    const DAY_ISO = {
      היום: '2024-09-12',
      אתמול: '2024-09-11',
      'יום שלישי': '2024-09-10',
      'יום שני': '2024-09-09',
      'יום ראשון': '2024-09-08',
      'יום שבת': '2024-09-07',
      '06.09.2024': '2024-09-06',
      '05.09.2024': '2024-09-05',
      '03.09.2024': '2024-09-03',
      '28.08.2024': '2024-08-28',
      '20.08.2024': '2024-08-20',
    };
    chats.forEach((c) =>
      c.days.forEach((d, i) => {
        d.iso =
          d.iso ||
          DAY_ISO[d.date] ||
          new Date(Date.parse('2024-09-12') - (c.days.length - i) * 86400000).toISOString().slice(0, 10);
      }),
    );
    // shift the whole corpus so its "today" (12.09.2024) lands on the real current date
    const p2 = (n) => String(n).padStart(2, '0');
    const NOW = new Date(),
      TODAY_ISO = `${NOW.getFullYear()}-${p2(NOW.getMonth() + 1)}-${p2(NOW.getDate())}`;
    const T1 = Date.parse(TODAY_ISO + 'T00:00:00Z'),
      SHIFT = T1 - Date.parse('2024-09-12T00:00:00Z');
    const WDN = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
    const relDay = (iso, short) => {
      const diff = Math.round((T1 - Date.parse(iso + 'T00:00:00Z')) / 86400000);
      const [y, m, d] = iso.split('-');
      if (diff === 0) {
        return 'היום';
      }
      if (diff === 1) {
        return 'אתמול';
      }
      if (diff > 1 && diff < 7) {
        const w = WDN[new Date(iso + 'T00:00:00Z').getUTCDay()];
        return short ? w : 'יום ' + w;
      }
      return short ? `${d}.${m}` : `${d}.${m}.${y}`;
    };
    chats.forEach((c) => {
      c.days.forEach((d) => {
        d.iso = new Date(Date.parse(d.iso + 'T00:00:00Z') + SHIFT).toISOString().slice(0, 10);
        d.date = relDay(d.iso);
      });
      const last = c.days[c.days.length - 1];
      if (last && c.time && !/^\d{1,2}:\d{2}$/.test(c.time)) {
        c.time = relDay(last.iso, true);
      }
    });
    g.ST_TODAY = TODAY_ISO;
    const isoBack = (n) => new Date(T1 - (n - 1) * 86400000).toISOString().slice(0, 10);

    // a chat is "in range" when at least one of its messages falls inside the date range
    g.STChatInRange = (c, r) =>
      !r || c.days.some((d) => d.msgs && d.msgs.length && (!r.from || d.iso >= r.from) && (!r.to || d.iso <= r.to));

    // short human description of any message type (list previews, reply quotes)
    function describe(m) {
      if (m.deleted) {
        return '🚫 הודעה זו נמחקה';
      }
      if (m.sticker) {
        return m.sticker + ' מדבקה';
      }
      if (m.call) {
        return m.call.missed
          ? '📵 שיחה ' + (m.call.video ? 'וידאו ' : '') + 'שלא נענתה'
          : (m.call.video ? '📹 שיחת וידאו' : '📞 שיחה קולית') + (m.call.dur ? ' · ' + m.call.dur : '');
      }
      if (m.poll) {
        return '📊 סקר: ' + m.poll.q;
      }
      if (m.loc) {
        return (m.loc.live ? '📍 מיקום חי' : '📍 מיקום') + ' · ' + m.loc.name;
      }
      if (m.contact) {
        return '👤 איש קשר: ' + m.contact.name;
      }
      if (m.text) {
        return m.text;
      }
      if (m.link) {
        return '🔗 ' + m.link.title;
      }
      if (m.attach) {
        const a = m.attach;
        const lbl = {
          image: '📷 תמונה',
          video: '🎬 וידאו',
          gif: 'GIF',
          pdf: '📄 ',
          doc: '📄 ',
          xls: '📊 ',
          csv: '📊 ',
          ppt: '📽️ ',
          txt: '📝 ',
          zip: '🗜️ ',
          music: '🎵 ',
        }[a.kind];
        if (a.kind === 'audio') {
          return a.voice ? '🎙️ הודעה קולית (' + a.dur + ')' : '🎙️ ' + a.name;
        }
        if (['pdf', 'doc', 'xls', 'csv', 'ppt', 'txt', 'zip', 'music'].includes(a.kind)) {
          return lbl + a.name;
        }
        return lbl || 'קובץ';
      }
      return m.tr || '';
    }
    g.STDescribe = describe;

    // last-message preview derived from final message
    chats.forEach((c) => {
      const last = c.days[c.days.length - 1].msgs.slice(-1)[0];
      const sender = P[last.sender];
      const prev = describe(last);
      c.preview = (c.type === 'group' ? sender.name.split(' ')[0] + ': ' : last.dir === 'out' ? 'את/ה: ' : '') + prev;
      c.lastSender = sender;
    });

    // ---- gallery files per chat (present / requestable / unavailable) ----
    // derive from message attachments + a few extra historical items
    function galleryFor(c) {
      const items = [];
      c.days.forEach((d) =>
        d.msgs.forEach((m) => {
          if (m.attach) {
            items.push({ id: m.id + '-f', msgId: m.id, ...m.attach, sender: m.sender, time: m.t });
          }
        }),
      );
      return items;
    }
    const extraGallery = {
      c_family: [
        {
          id: 'g1',
          kind: 'image',
          name: 'חופשה_אילת.jpg',
          size: '2.8 MB',
          state: 'present',
          sender: 'dana',
          time: 'אוג׳',
        },
        {
          id: 'g2',
          kind: 'image',
          name: 'יום_הולדת.jpg',
          size: '1.9 MB',
          state: 'present',
          sender: 'eitan',
          time: 'אוג׳',
        },
        {
          id: 'g3',
          kind: 'video',
          name: 'מסיבה.mp4',
          size: '30 MB',
          state: 'requestable',
          sender: 'dana',
          time: 'יול׳',
          dur: '1:20',
        },
        {
          id: 'g4',
          kind: 'image',
          name: 'בית_חדש.jpg',
          size: '3.1 MB',
          state: 'unavailable',
          sender: 'noam',
          time: 'יול׳',
        },
        {
          id: 'g5',
          kind: 'pdf',
          name: 'חוזה_שכירות.pdf',
          size: '560 KB',
          state: 'present',
          sender: 'noam',
          time: 'יונ׳',
        },
        {
          id: 'g6',
          kind: 'audio',
          name: 'הקלטה_קולית.opus',
          size: '320 KB',
          state: 'present',
          sender: 'maya',
          time: 'מאי',
        },
        {
          id: 'g7',
          kind: 'image',
          name: 'גן_שעשועים.jpg',
          size: '2.2 MB',
          state: 'present',
          sender: 'dana',
          time: 'מאי',
        },
        {
          id: 'g8',
          kind: 'image',
          name: 'ארוחת_ערב.jpg',
          size: '1.6 MB',
          state: 'requestable',
          sender: 'eitan',
          time: 'אפר׳',
        },
      ],
      c_build: [
        {
          id: 'b1',
          kind: 'image',
          name: 'תוכנית_אדריכלית.jpg',
          size: '5.2 MB',
          state: 'present',
          sender: 'noam',
          time: 'אוג׳',
        },
        { id: 'b2', kind: 'image', name: 'מנוף.jpg', size: '2.4 MB', state: 'present', sender: 'avi', time: 'אוג׳' },
        {
          id: 'b3',
          kind: 'video',
          name: 'סיור_באתר.mp4',
          size: '88 MB',
          state: 'unavailable',
          sender: 'yossi',
          time: 'יול׳',
          dur: '4:30',
        },
        {
          id: 'b4',
          kind: 'pdf',
          name: 'גרמושקה.pdf',
          size: '8.1 MB',
          state: 'requestable',
          sender: 'sarah',
          time: 'יול׳',
        },
        { id: 'b5', kind: 'image', name: 'יסודות.jpg', size: '3.0 MB', state: 'present', sender: 'avi', time: 'יונ׳' },
      ],
    };

    chats.forEach((c) => {
      c.gallery = [...galleryFor(c), ...(extraGallery[c.id] || [])];
    });

    // ---- collected targets (device owners) — a chat belongs to one target ----
    const OWNER = {
      c_family: 'noam',
      c_ali: 'noam',
      c_mom: 'noam',
      c_david: 'noam',
      c_build: 'avi',
      c_ball: 'avi',
      c_dmitri: 'dmitri',
      c_sarah: 'sarah',
      c_sales: 'noam',
      c_shira: 'noam',
      c_tamar: 'noam',
      c_bank: 'noam',
      c_khaled_ops: 'khaled',
      c_lina: 'khaled',
      c_youssef: 'khaled',
      c_olga: 'dmitri',
      c_ru_group: 'dmitri',
      c_katya: 'dmitri',
      c_emma: 'sarah',
      c_london: 'sarah',
      c_mike: 'sarah',
      c_channel: 'avi',
      c_suppliers: 'avi',
      c_lior_dm: 'lior',
      c_gym: 'lior',
      c_neighbors: 'lior',
    };
    chats.forEach((c) => {
      c.owner = c.owner || OWNER[c.id] || 'noam';
    });
    // every collected user lives in exactly one app — no overlap between apps
    const HOME = {
      noam: 'wm',
      avi: 'tg',
      dmitri: 'sg',
      sarah: 'mz',
      khaled: 'lx',
      lior: 'kc',
      michal: 'wm',
      yonatan: 'mz',
      rami: 'vc',
      nadia: 'wm',
      alexei: 'tg',
      irina: 'sg',
      james: 'tg',
      chloe: 'mz',
      orly: 'pl',
      benny: 'vc',
    };
    chats.forEach((c) => {
      if (HOME[c.owner]) {
        c.appId = HOME[c.owner];
      }
      c.app = appById[c.appId];
    });
    const SUBJ_META = {
      noam: { label: 'יעד ראשי', device: 'iPhone 13 · אוסף פעיל', since: '02.2024' },
      avi: { label: 'יעד משני', device: 'Galaxy S22 · אוסף פעיל', since: '05.2024' },
      dmitri: { label: 'יעד משני', device: 'Xiaomi 12 · אוסף חלקי', since: '07.2024' },
      sarah: { label: 'יעד משני', device: 'iPhone SE · אוסף מושהה', since: '06.2024' },
      khaled: { label: 'יעד משני', device: 'Galaxy A54 · אוסף פעיל', since: '08.2024' },
      lior: { label: 'יעד משני', device: 'Pixel 7 · אוסף חלקי', since: '09.2024' },
    };
    Object.assign(SUBJ_META, EXTRA.subjMeta);
    const subjects = Object.keys(SUBJ_META).map((id) => {
      const own = chats.filter((c) => c.owner === id);
      const nMsgs = own.reduce((n, c) => n + c.days.reduce((k, d) => k + d.msgs.length, 0), 0);
      const isos = own.map((c) => c.days[c.days.length - 1].iso).sort();
      const lastIso = isos[isos.length - 1] || '';
      const lastChat = own.find((c) => c.days[c.days.length - 1].iso === lastIso);
      return Object.assign({}, P[id], SUBJ_META[id], {
        chatIds: own.map((c) => c.id),
        nChats: own.length,
        nMsgs,
        appIds: [...new Set(own.map((c) => c.appId))],
        unread: own.reduce((n, c) => n + (c.unread || 0), 0),
        lastIso,
        lastTime: lastChat ? lastChat.time : '—',
      });
    });
    const subjectById = Object.fromEntries(subjects.map((s) => [s.id, s]));

    // ---- notifications ----
    const notifications = [
      {
        id: 'n1',
        rule: 'פרויקט הבנייה — עדכוני שטח',
        hit: 'יוצקים',
        src: 'text',
        chatId: 'c_build',
        appId: 'wm',
        sender: 'avi',
        text: 'הצוות בשטח. יוצקים את היסודות הבוקר.',
        time: '07:05',
        unread: true,
        targetMsg: null,
      },
      {
        id: 'n2',
        rule: 'משלוחים — רוסית',
        hit: 'упаковки',
        src: 'image',
        chatId: 'c_dmitri',
        appId: 'sg',
        sender: 'dmitri',
        text: 'И небольшое видео упаковки.',
        time: 'אתמול',
        unread: true,
        targetMsg: null,
      },
      {
        id: 'n3',
        rule: 'רכב — מוסכים',
        hit: 'מוסך חדד',
        src: 'file',
        chatId: 'c_family',
        appId: 'wm',
        sender: 'maya',
        text: 'הצילו, שכחתי את הקלמר בבית 😭',
        time: '09:20',
        unread: true,
        targetMsg: 'm4',
      },
      {
        id: 'n4',
        rule: 'עומס משלוחים',
        hit: 'packing list',
        src: 'file',
        chatId: 'c_ali',
        appId: 'wm',
        sender: 'ali',
        text: 'المرحبة! المشحنة في الطريق الآن. رقم التتبع في الصورة.',
        time: '08:50',
        unread: false,
        targetMsg: 'm14',
      },
      {
        id: 'n5',
        rule: 'פגישות — מילות מפתח',
        hit: 'sync Thursday',
        src: 'text',
        chatId: 'c_david',
        appId: 'tg',
        sender: 'david',
        text: "Let's sync Thursday about the Q3 numbers.",
        time: 'אתמול',
        unread: false,
        targetMsg: null,
      },
      {
        id: 'n6',
        rule: 'סודיות',
        hit: 'סיפרתי למישהו',
        src: 'voice',
        chatId: 'c_shira',
        appId: 'tg',
        sender: 'shira',
        text: 'הוא שאל אותי אם סיפרתי למישהו 😬',
        time: '10:30',
        unread: true,
        targetMsg: null,
      },
      {
        id: 'n7',
        rule: 'פגישות — מילות מפתח',
        hit: 'الاجتماع',
        src: 'text',
        chatId: 'c_khaled_ops',
        appId: 'lx',
        sender: 'khaled',
        text: 'ممتاز. الاجتماع يوم الأحد في نفس المكان.',
        time: '11:40',
        unread: true,
        targetMsg: null,
      },
      {
        id: 'n8',
        rule: 'דחיפות — רוסית',
        hit: 'Срочно',
        src: 'text',
        chatId: 'c_olga',
        appId: 'sg',
        sender: 'olga',
        text: 'Позвони, как сможешь. Срочно.',
        time: '09:05',
        unread: true,
        targetMsg: null,
      },
      {
        id: 'n9',
        rule: 'משפטי',
        hit: 'Legal',
        src: 'file',
        chatId: 'c_emma',
        appId: 'mz',
        sender: 'emma',
        text: 'Any update? Legal needs an answer by Friday.',
        time: '11:20',
        unread: true,
        targetMsg: null,
      },
      {
        id: 'n10',
        rule: 'ממתינים לתשובה',
        hit: 'מחכה לתשובה',
        src: 'voice',
        chatId: 'c_sales',
        appId: 'wm',
        sender: 'shira',
        text: 'הקלטה מהשיחה עם המנכ״ל — חובה לשמוע',
        time: '10:02',
        unread: false,
        targetMsg: 'm55',
      },
      {
        id: 'n11',
        rule: 'העברה מחו״ל — התרעה מידית',
        hit: 'מחשבון בחו״ל',
        src: 'file',
        chatId: 'c_bank',
        appId: 'vc',
        sender: 'bank',
        text: 'התקבלה העברה נכנסת ע״ס 45,000 ₪ מחשבון בחו״ל.',
        time: 'אתמול',
        unread: false,
        targetMsg: null,
      },
      {
        id: 'n12',
        rule: 'מפגשי לילה',
        hit: 'אזור התעשייה',
        src: 'text',
        chatId: 'c_lior_dm',
        appId: 'lx',
        sender: 'avi',
        text: 'תבוא מחר ב-22:00 לאזור התעשייה',
        time: '09:30',
        unread: true,
        targetMsg: null,
      },
    ];
    // map notification target to first message of last day
    notifications.forEach((n) => {
      const c = chats.find((x) => x.id === n.chatId);
      if (c) {
        n.appId = c.appId;
      }
      if (c && n.targetMsg) {
        const m = c.days.flatMap((d) => d.msgs).find((x) => x.id === n.targetMsg);
        if (m) {
          n.sender = m.sender;
          n.text = m.text || '';
          return;
        }
      }
      if (c) {
        const all = c.days.flatMap((d) => d.msgs).reverse();
        const txt = (m) => [m.text, m.transcript, m.attach?.name, m.attach?.caption].filter(Boolean).join(' ');
        const hit =
          all.find((m) => m.sender === n.sender && txt(m).includes(n.text)) ||
          all.find((m) => n.hit && txt(m).includes(n.hit)) ||
          all.find((m) => m.sender === n.sender);
        const last = c.days[c.days.length - 1];
        n.targetMsg = hit?.id || last.msgs[0].id;
        if (hit && hit.tr && hit.text && n.text === hit.tr) {
          n.text = hit.text;
        }
      }
    });

    // ---- translators ----
    const translators = [
      { id: 'auto', name: 'זיהוי אוטומטי → עברית' },
      { id: 'pro', name: 'מתרגם מקצועי (איטי)' },
      { id: 'fast', name: 'מתרגם מהיר' },
      { id: 'en', name: 'תרגום לאנגלית' },
    ];

    // ---- timezones (client-side visual shift only) ----
    const zones = [
      { id: 'il', label: 'ישראל · תל אביב', city: 'Asia/Jerusalem', utc: 3 },
      { id: 'us', label: 'ארה״ב · ניו יורק', city: 'America/New_York', utc: -4 },
      { id: 'uk', label: 'בריטניה · לונדון', city: 'Europe/London', utc: 1 },
      { id: 'de', label: 'גרמניה · ברלין', city: 'Europe/Berlin', utc: 2 },
      { id: 'ae', label: 'איחוד האמירויות · דובאי', city: 'Asia/Dubai', utc: 4 },
    ];
    // offset of the stored corpus timestamps
    g.STtz = { base: 3, offset: 3 };
    g.TZ = function (t) {
      if (typeof t !== 'string') {
        return t;
      }
      const m = /^(\d{1,2}):(\d{2})$/.exec(t.trim());
      if (!m) {
        return t;
      }
      const delta = g.STtz.offset - g.STtz.base;
      if (!delta) {
        return t;
      }
      const h0 = (+m[1] + Math.floor(delta) + 24) % 24;
      const mi0 = +m[2] + Math.round((delta % 1) * 60);
      /* minutes past the hour roll the hour forward or back */
      const carry = mi0 >= 60 ? 1 : mi0 < 0 ? -1 : 0;
      const mi = mi0 - carry * 60;
      const h = carry === 1 ? (h0 + 1) % 24 : carry === -1 ? (h0 + 23) % 24 : h0;
      return String(h).padStart(2, '0') + ':' + String(mi).padStart(2, '0');
    };
    g.tzLabel = function (tz) {
      if (tz.mode === 'utc') {
        return 'UTC' + (tz.offset >= 0 ? '+' : '−') + Math.abs(tz.offset);
      }
      const z = zones.find((x) => x.id === tz.zone) || zones[0];
      return z.label;
    };

    // multi-app scope: 'all' | 'none' | 'wm' | 'wm,tg' (comma-joined, app order)
    const ORD = apps.map((a) => a.id);
    g.STAppList = (id) => (!id || id === 'all' ? null : id === 'none' ? [] : String(id).split(','));
    g.STAppHas = (id, a) => {
      const l = g.STAppList(id);
      return !l || l.includes(a);
    };
    g.STAppMulti = (id) => id === 'all' || String(id || '').includes(',');
    g.STAppKey = (arr) => {
      const s = [...new Set(arr)]
        .filter((x) => appById[x] && x !== 'all' && x !== 'none')
        .sort((a, b) => ORD.indexOf(a) - ORD.indexOf(b));
      return s.length ? s.join(',') : 'none';
    };
    const appProxy = new Proxy(appById, {
      get(t, k) {
        if (typeof k !== 'string' || k in t || !k.includes(',')) {
          return t[k];
        }
        const ids = k.split(',');
        if (!ids.every((x) => t[x] && x !== 'all' && x !== 'none')) {
          return undefined;
        }
        return {
          id: k,
          multi: true,
          ids,
          letter: String(ids.length),
          color: '#54656f',
          name: ids.length === 2 ? ids.map((x) => t[x].name).join(' + ') : ids.length + ' אפליקציות',
          chats: ids.reduce((n, x) => n + t[x].chats, 0),
        };
      },
    });

    const withId = (p) => {
      if (p.baseName || !p.id || !P[p.id]) {
        return;
      }
      p.baseName = p.name;
      p.name = '\u2068' + p.name + '\u2069 (\u2066' + p.id + '\u2069)';
    };
    subjects.forEach(withId);
    Object.values(P).forEach(withId);
    g.STData = {
      apps,
      appById: appProxy,
      P,
      chats,
      subjects,
      subjectById,
      notifications,
      translators,
      zones,
      dateRange: { from: isoBack(90), to: TODAY_ISO, preset: '90d' },
    };
  })();
}
