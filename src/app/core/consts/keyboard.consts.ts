export const KBD_SPEC = [
  {
    g: 'ניווט בין אזורים',
    items: [
      {
        k: ['Tab', 'Shift+Tab'],
        d: 'מעבר לאזור הבא / הקודם (סרגל עליון ← משתמשים ← צ׳אטים ← שיחה ← פרטים ← ניווט · בתורים: לוח ← פאנל השיחה)',
      },
      { k: ['↑', '↓'], d: 'מעבר בין פריטים באזור הפעיל' },
      { k: ['←', '→'], d: 'בסרגל העליון: מעבר בין הפקדים' },
      { k: ['Home', 'End'], d: 'פריט ראשון / אחרון' },
      { k: ['PageUp', 'PageDown'], d: 'קפיצה של 10 פריטים · בשיחה: גלילת מסך' },
      { k: ['Enter'], d: 'פתיחה / בחירה — משתמש עובר לצ׳אטים, צ׳אט נפתח ועובר לשיחה' },
      { k: ['Shift+F10'], d: 'תפריט פעולות לפריט (כמו לחיצה ימנית)' },
      { k: ['Esc'], d: 'סגירת תפריט או חלון · יציאה משדה טקסט' },
    ],
  },
  {
    g: 'כלים כלליים',
    items: [
      { k: ['Alt+P', 'Ctrl+K'], d: 'לוח פקודות — חיפוש ופעולה על הכל מתיבה אחת' },
      { k: ['Alt+/', '?'], d: 'מסך הקיצורים הזה' },
      { k: ['החזקת Alt'], d: 'הצגת רמזי מקשים על המסך' },
    ],
  },
  {
    g: 'חיפוש וסינון',
    items: [
      {
        k: ['Alt+G'],
        d: 'חיפוש גלובלי בכל ההודעות',
        sel: '.top-bar .global-search .global-search-icon',
        t: '.top-bar .global-search input',
      },
      {
        k: ['Alt+S'],
        d: 'חיפוש בתוך האזור הפעיל (משתמשים / צ׳אטים / בתוך הצ׳אט)',
        sel: '.subject-search, .conversation-head [title^="חיפוש בצ׳אט"]',
      },
      { k: ['Ctrl+F'], d: 'חיפוש בצ׳אט הפתוח, או גלובלי כשאין צ׳אט' },
      { k: ['Alt+X'], d: 'חיפוש מורכב — פתיחה / סגירה', sel: '.global-search-inline .global-search-button:last-child' },
      { k: ['Alt+V'], d: 'חיפושים שמורים', sel: '.global-search-inline .global-search-button:first-child' },
      { k: ['Alt+A'], d: 'בורר אפליקציות', sel: '.top-bar .app-picker-trigger' },
      { k: ['Alt+D'], d: 'טווח תאריכים', sel: '.top-bar .date-range' },
      { k: ['Alt+R'], d: 'עמודת תוצאות (בחיפוש מורכב)', sel: '.complex-results-rail' },
      { k: ['Alt+F'], d: 'עמודת סינון (בחיפוש מורכב)', sel: '.filter-sidebar-rail' },
    ],
  },
  {
    g: 'עמודות ותצוגה',
    items: [
      { k: ['Alt+U'], d: 'הצגה / הסתרה של עמודת המשתמשים', sel: '.pane-list.subjects .subject-top' },
      { k: ['Alt+C'], d: 'הצגה / הסתרה של עמודת הצ׳אטים' },
      { k: ['Alt+O'], d: 'פרטי הצ׳אט', sel: '.conversation-head [title^="פרטי צ׳אט"]' },
      { k: ['Alt+↑', 'Alt+↓'], d: 'צ׳אט קודם / הבא — מכל מקום' },
      { k: ['Alt+I'], d: 'מעבר בין כינויים לשמות מקוריים (בקבוצה)' },
      { k: ['Alt+Shift+L'], d: 'קישור למצב הנוכחי', sel: '.top-bar [title^="קישור לחיפוש"]' },
    ],
  },
  {
    g: 'בתוך שיחה',
    items: [
      { k: ['↑', '↓'], d: 'הודעה קודמת / הבאה' },
      { k: ['Enter'], d: 'תפריט פעולות להודעה' },
      { k: ['Space'], d: 'פתיחת הקובץ המצורף בתצוגה מקדימה' },
      { k: ['Alt+M'], d: 'סימון / ביטול סימון של ההודעה' },
      { k: ['Alt+L'], d: 'העתקת קישור להודעה' },
      { k: ['Alt+Shift+C'], d: 'העתקת פרטי ההודעה' },
      { k: ['Alt+T'], d: 'תרגום', sel: '.conversation-head [title^="תרגום"], .queue-panel [title^="תרגום"]' },
    ],
  },
  {
    g: 'בעמוד התורים',
    items: [
      { k: ['↑', '↓'], d: 'כרטיס קודם / הבא בתור' },
      { k: ['←', '→'], d: 'מעבר לתור הסמוך' },
      { k: ['Enter'], d: 'פתיחת השיחה בפאנל (על עמודה מכווצת: הרחבה)' },
      { k: ['Esc'], d: 'סגירת הפאנל וחזרה ללוח' },
      { k: ['Alt+E'], d: 'סמן כנראה — הצ׳אט הפתוח, או הכרטיס המסומן', sel: '.queue-panel .queue-seen-all' },
    ],
  },
  {
    g: 'עמודים',
    items: [
      { k: ['Alt+1'], d: 'עמוד ראשי', sel: '.navigation-drawer-items .navigation-drawer-item:nth-child(1)' },
      { k: ['Alt+2'], d: 'הפרופיל שלי', sel: '.navigation-drawer-items .navigation-drawer-item:nth-child(2)' },
      { k: ['Alt+3'], d: 'עמוד התורים', sel: '.navigation-drawer-items .navigation-drawer-item:nth-child(3)' },
    ],
  },
];
