import { SmartSummarySentence } from '../types/smart-summary.types';

export const SMART_SUMMARY_OPTIONS = [
  { days: 0, label: 'כבוי' },
  { days: 1, label: 'יום' },
  { days: 2, label: 'יומיים' },
  { days: 3, label: '3 ימים' },
];

export const ATTACHMENT_LABELS: Record<string, string> = {
  image: 'תמונה',
  video: 'סרטון',
  pdf: 'מסמך',
  audio: 'הקלטה',
  voice: 'הקלטה',
  file: 'קובץ',
};

/** Shows `SMART_SUMMARY_MOCKS` in their chats. Turn off once the server writes real summaries. */
export const isSummaryMockEnabled = true;

/**
 * Hand-written summaries of demo chats, by chat id; `ids` are the source messages. The ids are those of the local demo
 * database: a chat that is not here gets the automatic summary.
 */
export const SMART_SUMMARY_MOCKS: Record<string, SmartSummarySentence[]> = {
  // family
  '85945fa27219af01041ff8cd': [
    {
      ids: ['fc52a8f2fc47c8e9abb7cb3e', 'bb9c54798870507f1ea2375e'],
      text: 'דנה ביקשה שמישהו יאסוף את מאיה מהחוג; נועם התנדב לאסוף אחרי פגישה שמסתיימת ב־16:00.',
    },
    {
      ids: ['e2e0dfaab9680bd6589fb6e6', '25684cc579957bb50408ff59'],
      text: 'איתן ייקח את אבא לבדיקה אחר הצהריים, ודנה שלחה את כתובת המרפאה.',
    },
    {
      ids: ['f8663aecfd1f64e2653b0c53', 'f4801ace8e370e0eed25ecfa', '04d2f7255bb4d91a851f4e94'],
      text: 'מאיה שכחה את הקלמר בבית ונועם יביא לה אותו בהפסקה.',
    },
    {
      ids: [
        'e9cb7672ea382eafca45f5c9',
        '6f37e7ce8c4301b6bce7e685',
        '3ec65d5121cd2d2203e597ee',
        'fb41d30cf47f53d5c6c1d25d',
      ],
      text: 'המשפחה מתכננת לצאת שוב לים בשבת — איתן יביא מנגל ודנה תדאג לסלטים.',
    },
  ],
  // ali
  b5810132aef44e1dc5ba3fec: [
    {
      ids: ['3b74124fae838d0ba2e36701', '999c87aabee2ef83b1d4b95f', '2ee4120f2e46fc0796f78284'],
      text: 'עלי עדכן שמשלוח של 12 ארגזים מוכן לשליחה מחר בבוקר ושלח רשימת תכולה.',
    },
    { ids: ['fd77efeaeddf4db81c27cb21'], text: 'נועם ביקש עדכון ברגע שהמשאית יוצאת.' },
    {
      ids: ['f6559c7349d96239cf237bac', 'dceb002a20cf105050579285'],
      text: 'המשלוח יצא לדרך; עלי שלח צילום עם מספר המעקב.',
    },
  ],
  // david
  '227cb37a1a9e1a975aa8da68': [
    {
      ids: ['aa7ca683251d6fbd80d7b95c', 'b040e16ee1a1dd05337383d1', '0dec6aed35357f598a3bf6a2'],
      text: 'דייוויד וידא שההעברה הבנקאית נקלטה; נועם אישר ושלח את החוזה החתום.',
    },
    { ids: ['8ab55ef73fb58de5383808a5'], text: 'השניים קבעו לסנכרן ביום חמישי על המספרים של רבעון 3.' },
  ],
  // mom
  '8369dc8e04f03f3e9e6ac184': [
    {
      ids: ['f59cee6649781f4ecfae1b51', '49ac02c9da644dca0e639532'],
      text: 'רינת דאגה שנועם נשמע עייף; הוא הרגיע שהכל בסדר, רק עומס בעבודה.',
    },
    {
      ids: ['5568092c63ea052974501456', '6e153254a5688bf6d624add3'],
      text: 'רינת הזמינה אותו לארוחת שישי והוא אישר שיגיע.',
    },
  ],
  // sales
  b1280f440287be1e5b28b2f0: [
    {
      ids: [
        '5bfe5ad9ed0303f418c3ec19',
        'bdcd163e9ca1253b04bc4e1f',
        '7c942667aa841771c74d9593',
        'a8894e0bf919a226debff3ca',
      ],
      text: 'שירה הציבה יעד של 40 פגישות השבוע וחילקה אזורים: גיל בחיפה והקריות, הדס בנהריה, נועם בעכו.',
    },
    { ids: ['a8894e0bf919a226debff3ca', '657c1ef215ea8d8eb230bd46'], text: 'לבקשת נועם, שירה שלחה מחירון מעודכן.' },
    {
      ids: ['ebd6e58b32ab96d796e0be22', '0c43ead819381ea05647275e', 'ff003599f9054f0c2b93d3a0'],
      text: 'רון סגר עסקה של 180 אלף ₪ עם הסוכנות בכרמיאל והעלה את החוזה.',
    },
    {
      ids: ['9bd49701ce418e5daba19c3b', 'e8541d40e9755048abcd551f'],
      text: 'לקוח בחיפה ביקש 15% הנחה; נועם קבע שעד 10% לא נדרש אישור, ומעבר לזה — דרכו.',
    },
    { ids: ['6fc5ef600daaf89fd0358260', 'b71dc7485cf9d67271440654'], text: 'רכב החברה תפוס אצל גיל עד רביעי.' },
    {
      ids: ['31da0b7c8d953a16f95400bb', '28697dcb54a3f3a08ca2805f'],
      text: 'שירה שיתפה הקלטה מהשיחה עם המנכ״ל; נועם שמע וקבע לדון בה בישיבה ב־12.',
    },
  ],
  // shira
  cde9dc2dca2c60baf5edd160: [
    {
      ids: ['719bc6e9b2dde00f2337d40f', 'f8785f69c152e5f8315d7dab', '76db6fea5e549dd878bc1f49'],
      text: 'שירה פנתה בפרטי ודיווחה שגיל נותן הנחות בלי לדווח, וצירפה צילום של החשבוניות.',
    },
    { ids: ['fb3fcb09fcab1be780b570aa'], text: 'נועם ביקש ממנה לא לפעול בינתיים.' },
    {
      ids: ['1c17b95e17f12adedeef4738', '0a3fe71cb99130856c914d45'],
      text: 'שירה שאלה אם נועם כבר דיבר עם גיל, וסיפרה שגיל שאל אותה אם סיפרה למישהו.',
    },
  ],
  // tamar
  '45ac15404b67dbe4afad1c21': [
    {
      ids: ['a58315098a95d8b8f9402f74', '78cd7660f74fe86f08affdbf'],
      text: 'תמר שאלה על העברה של 45,000 ₪ ללא פירוט; נועם טען שמדובר בהלוואה מחבר.',
    },
    {
      ids: ['a4646df00d14b71c30ecdfa5', '085a3fc284cb31399d9dcb72'],
      text: 'תמר דרשה מסמך שמאשר את ההלוואה, אחרת הסכום ייחשב הכנסה; נועם התחייב לטפל השבוע.',
    },
  ],
  // bank
  '28eb9d2bc580d172df981dcb': [
    { ids: ['e4058f89e719425b6bc72a63'], text: 'בוצעה העברה יוצאת של 12,400 ₪.' },
    {
      ids: ['b0fe15f60b4b55c41691cfa7', '680d720ce984bf6fdcfc36a4'],
      text: 'התקבלה העברה נכנסת של 45,000 ₪ מחשבון בחו״ל; הבנק הפנה לסניף לפרטים.',
    },
  ],
  // build
  '50ff0f040a503da1ef4652a7': [
    {
      ids: ['f8076c6e63ce71424bb479e9', '1c206072ca1c98cfd8013942', '872bde5e5685e9190e252260'],
      text: 'הצוות התחיל הבוקר ביציקת היסודות, ואבי מתעד בווידאו.',
    },
    {
      ids: ['ec43d87d602b059622b865d8', '2aa0db7550576cd734fabb3a', '6da1339365383e89e5b23d03'],
      text: 'יוסי דרש אישור מהנדס על הברזל לפני היציקה; שרה עדכנה שהמהנדס אישר ב־06:50 וצירפה את המסמך.',
    },
    { ids: ['2ab03526163b572027c515bb'], text: 'נועם ביקש עדכון בסוף היום.' },
  ],
  // dmitri
  '29c52bf6aed3c8ed48f8e06f': [
    { ids: ['eb95fde6acdbe1864311a4e7'], text: 'דמיטרי עדכן שהחלקים נשלחו וצפויים להגיע ביום חמישי.' },
    {
      ids: ['675a9d2b766f636e97b1cb30', '8e596cc6dabfb7d27cde0f71', 'e81afe28512ee92e322e5788'],
      text: 'לבקשת נועם נשלחה חשבונית לתשלום תוך 14 יום, יחד עם סרטון של האריזה.',
    },
  ],
  // ball
  '0dfb4b2d7d57f4ddc964b57a': [
    {
      ids: ['fa29b89c5df887eb0eff200a', '6a35ab1b37926bdfdcaf391b', '7e18e820e19ab690c2e6968d'],
      text: 'איתן מארגן משחק מחר וצריך 10 שחקנים; נועם ואבי בפנים.',
    },
    { ids: ['edfa211d7c0479866378c677'], text: 'יוסי פצוע ולא ישחק הפעם.' },
  ],
  // sarah
  '228187e3eb1ffedcfa8a23a7': [
    {
      ids: ['1533cf254bf10b472e2c75a3', '710639eb03c19ac20082c273'],
      text: 'שרה הכינה את מצגת רבעון 3 ליום שני והציעה שיחת סקירה; נועם קבע ל־15:00.',
    },
  ],
};
