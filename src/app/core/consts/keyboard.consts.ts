import { isQueuesEnabled } from './app.consts';

export const KBD_SPEC = [
  {
    group: 'ניווט בין אזורים',
    items: [
      {
        keys: ['Tab', 'Shift+Tab'],
        description:
          'מעבר לאזור הבא / הקודם (סרגל עליון ← משתמשים ← צ׳אטים ← שיחה ← פרטים ← ניווט' +
          (isQueuesEnabled ? ' · בתורים: לוח ← פאנל השיחה)' : ')'),
      },
      { keys: ['↑', '↓'], description: 'מעבר בין פריטים באזור הפעיל' },
      { keys: ['←', '→'], description: 'בסרגל העליון: מעבר בין הפקדים' },
      { keys: ['Home', 'End'], description: 'פריט ראשון / אחרון' },
      { keys: ['PageUp', 'PageDown'], description: 'קפיצה של 10 פריטים · בשיחה: גלילת מסך' },
      { keys: ['Enter'], description: 'פתיחה / בחירה — משתמש עובר לצ׳אטים, צ׳אט נפתח ועובר לשיחה' },
      { keys: ['Shift+F10'], description: 'תפריט פעולות לפריט (כמו לחיצה ימנית)' },
      { keys: ['Esc'], description: 'סגירת תפריט או חלון · יציאה משדה טקסט' },
    ],
  },
  {
    group: 'כלים כלליים',
    items: [
      { keys: ['Alt+P', 'Ctrl+K'], description: 'לוח פקודות — חיפוש ופעולה על הכל מתיבה אחת' },
      { keys: ['Alt+/', '?'], description: 'מסך הקיצורים הזה' },
      { keys: ['החזקת Alt'], description: 'הצגת רמזי מקשים על המסך' },
    ],
  },
  {
    group: 'חיפוש וסינון',
    items: [
      {
        keys: ['Alt+G'],
        description: 'חיפוש גלובלי בכל ההודעות',
        selector: '.top-bar .global-search .global-search-icon',
        target: '.top-bar .global-search input',
      },
      {
        keys: ['Alt+S'],
        description: 'חיפוש בתוך האזור הפעיל (משתמשים / צ׳אטים / בתוך הצ׳אט)',
        selector: '.subject-search, .conversation-head [title^="חיפוש בצ׳אט"]',
      },
      { keys: ['Ctrl+F'], description: 'חיפוש בצ׳אט הפתוח, או גלובלי כשאין צ׳אט' },
      {
        keys: ['Alt+X'],
        description: 'חיפוש מורכב — פתיחה / סגירה',
        selector: '.global-search-inline .global-search-button:last-child',
      },
      {
        keys: ['Alt+V'],
        description: 'חיפושים שמורים',
        selector: '.global-search-inline .global-search-button:first-child',
      },
      { keys: ['Alt+A'], description: 'בחירת אפליקציה', selector: '.top-bar .app-picker-trigger' },
      { keys: ['Alt+D'], description: 'טווח תאריכים', selector: '.top-bar .date-range' },
      { keys: ['Alt+R'], description: 'עמודת תוצאות (בחיפוש מורכב)', selector: '.complex-results-rail' },
      { keys: ['Alt+F'], description: 'עמודת סינון (בחיפוש מורכב)', selector: '.filter-sidebar-rail' },
    ],
  },
  {
    group: 'עמודות ותצוגה',
    items: [
      { keys: ['Alt+U'], description: 'הצגה / הסתרה של עמודת המשתמשים', selector: '.pane-list.subjects .subject-top' },
      { keys: ['Alt+C'], description: 'הצגה / הסתרה של עמודת הצ׳אטים' },
      { keys: ['Alt+O'], description: 'פרטי הצ׳אט', selector: '.conversation-head [title^="פרטי צ׳אט"]' },
      { keys: ['Alt+↑', 'Alt+↓'], description: 'צ׳אט קודם / הבא — מכל מקום' },
      { keys: ['Alt+I'], description: 'מעבר בין כינויים לשמות מקוריים (בקבוצה)' },
      { keys: ['Alt+Shift+L'], description: 'קישור למצב הנוכחי', selector: '.top-bar [title^="קישור לחיפוש"]' },
    ],
  },
  {
    group: 'בתוך שיחה',
    items: [
      { keys: ['↑', '↓'], description: 'הודעה קודמת / הבאה' },
      { keys: ['Enter'], description: 'תפריט פעולות להודעה' },
      { keys: ['Space'], description: 'פתיחת הקובץ המצורף בתצוגה מקדימה' },
      { keys: ['Alt+M'], description: 'סימון / ביטול סימון של ההודעה' },
      { keys: ['Alt+L'], description: 'העתקת קישור להודעה' },
      { keys: ['Alt+Shift+C'], description: 'העתקת פרטי ההודעה' },
      {
        keys: ['Alt+T'],
        description: 'תרגום',
        selector: '.conversation-head [title^="תרגום"], .queue-panel [title^="תרגום"]',
      },
    ],
  },
  ...(isQueuesEnabled
    ? [
        {
          group: 'בעמוד התורים',
          items: [
            { keys: ['↑', '↓'], description: 'כרטיס קודם / הבא בתור' },
            { keys: ['←', '→'], description: 'מעבר לתור הסמוך' },
            { keys: ['Enter'], description: 'פתיחת השיחה בפאנל (על עמודה מכווצת: הרחבה)' },
            { keys: ['Esc'], description: 'סגירת הפאנל וחזרה ללוח' },
          ],
        },
      ]
    : []),
  {
    group: 'עמודים',
    items: [
      {
        keys: ['Alt+1'],
        description: 'עמוד ראשי',
        selector: '.navbar-items .navbar-item:nth-child(1)',
        // the side nav shows the name in its own tooltip: the engine's title goes on the hidden label
        target: '.navbar-items .navbar-item:nth-child(1) .navbar-label',
      },
      {
        keys: ['Alt+2'],
        description: 'הפרופיל שלי',
        selector: '.navbar-items .navbar-item:nth-child(2)',
        target: '.navbar-items .navbar-item:nth-child(2) .navbar-label',
      },
      ...(isQueuesEnabled
        ? [
            {
              keys: ['Alt+3'],
              description: 'עמוד התורים',
              selector: '.navbar-items .navbar-item:nth-child(3)',
              target: '.navbar-items .navbar-item:nth-child(3) .navbar-label',
            },
          ]
        : []),
    ],
  },
];
