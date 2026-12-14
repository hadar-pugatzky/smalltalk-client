import { PH } from './name-translate.consts';
/* File-name translation (foreign → Hebrew) via a token dictionary, and fixed phrase translations. */
const W: Record<string, string> = {
  img:'תמונה',vid:'סרטון',packing:'אריזה',list:'רשימה',tracking:'מעקב',slip:'תעודה',agreement:'הסכם',signed:'חתום',site:'אתר',morning:'בוקר',rebar:'ברזל זיון',approval:'אישור',pour:'יציקה',start:'התחלה',
  invoice:'חשבונית',invoices:'חשבוניות',review:'סקירה',screenshot:'צילום מסך',crossing:'מעבר',docs:'מסמכים',load:'מטען',receipt:'קבלה',driver:'נהג',card:'כרטיס',customs:'מכס',notice:'הודעה',boarding:'עלייה למטוס',pass:'כרטיס',
  contract:'חוזה',redline:'תיקונים',standup:'סטנדאפ',notes:'הערות',offsite:'אוף־סייט',team:'צוות',job:'משרה',poster:'פוסטר',location:'מיקום',pin:'נעץ',party:'מסיבה',delivery:'משלוח',note:'תעודה',draft:'טיוטה',comments:'הערות',
  cap:'הון',table:'טבלת',meetup:'מפגש',deploy:'פריסה',error:'שגיאה',spike:'קפיצה',hotfix:'תיקון דחוף',architecture:'ארכיטקטורה',renewal:'חידוש',quote:'הצעת מחיר',usage:'שימוש',breakdown:'פירוט',offer:'הצעה',letter:'מכתב',
  bench:'בנצ׳מרק',cv:'קורות חיים',acceptance:'אישור קבלה',triage:'טריאז׳',pilot:'פיילוט',data:'נתונים',analysis:'ניתוח',scripts:'סקריפטים',syslog:'יומן מערכת',output:'פלט',monitoring:'ניטור',security:'אבטחה',audit:'ביקורת',report:'דוח',
  fix:'תיקון',estimate:'הערכה',project:'פרויקט',brief:'תקציר',group:'קבוצתי',rates:'תעריפים',hotel:'מלון',tour:'סיור',relocation:'רילוקיישן',shipping:'שילוח',port:'נמל',night:'לילה',story:'כתבה',legal:'משפטי',ledger:'פנקס',page:'עמוד',
  internal:'פנימי',memo:'מזכר',drone:'רחפן',warehouse:'מחסן',plates:'לוחיות',zoom:'זום',raw:'גולמי',fact:'עובדות',check:'בדיקת',log:'יומן',cease:'מכתב',desist:'התראה',last:'אחרון',episode:'פרק',preview:'טעימה',press:'עיתונות',
  accreditation:'הסמכה',form:'טופס',sunset:'שקיעה',balcony:'מרפסת',booking:'הזמנה',confirmation:'אישור',moodboard:'לוח השראה',autumn:'סתיו',call:'יום צילום',sheet:'דף',tue:'שלישי',selects:'נבחרות',select:'נבחרת',day:'יום',
  wedding:'חתונה',teaser:'טיזר',product:'מוצר',brand:'מותג',guidelines:'הנחיות',exhibition:'תערוכה',portrait:'דיוקן',hires:'ברזולוציה גבוהה',image:'תמונה',license:'רישיון',lobby:'לובי',garden:'גינה',roses:'ורדים',dog:'כלב',pool:'בריכה',
  commission:'עמלה',listings:'נכסים',north:'צפון',front:'חזית',cam:'מצלמה',charger:'מטען',series:'סבב',sept:'ספטמבר',squat:'סקוואט',req:'דרישות',requirements:'דרישות',
  'كشف':'דף חשבון','حساب':'חשבון','ورديات':'משמרות','اكتوبر':'אוקטובר','طبق':'מנה','جديد':'חדשה','الأولاد':'הילדים','في':'ב','الحديقة':'גינה','فاتورة':'חשבונית','تخرج':'סיום לימודים','سلمى':'סלמה','حفلة':'מסיבת','التخرج':'סיום',
  'شكوى':'תלונת','زبون':'לקוח','تقرير':'דוח','المطبخ':'המטבח','اسعار':'מחירי','الخضار':'הירקות','زيت':'שמן','زيتون':'זית','مقلوبة':'מקלובה','منيو':'תפריט','الخريف':'סתיו','موسيقى':'מוזיקת','المطعم':'המסעדה','سبتمبر':'ספטמבר',
  'مناوبات':'תורנויות','العشاء':'ארוחת ערב','نتائج':'תוצאות','مختبر':'מעבדה','وصفة':'מתכון','فستان':'שמלה','رقصة':'ריקוד','نقص':'מחסור','ادوية':'תרופות','خزانة':'ארון','الادوية':'התרופות','اسئلة':'שאלות','المقابلة':'הראיון',
  'تسجيل':'הקלטת','اجتماع':'פגישה','مخطط':'תוכנית','الأرض':'הקרקע','فرامل':'בלמים',
  'договор':'חוזה','склад':'מחסן','итоги':'סיכום','август':'אוגוסט','соня':'סוניה','рисунок':'ציור','дача':'דאצ׳ה','урожай':'יבול','разрешение':'אישור','экскурсия':'טיול','класс':'כיתה','фото':'תמונה','логотип':'לוגו',
  'предложение':'הצעה','сайт':'אתר','пассажиры':'נוסעים','тбилиси':'טביליסי','выписка':'דף חשבון','авиа':'טיסות','номер':'חדר','отель':'מלון','видео':'וידאו','программа':'תוכנית','батуми':'בטומי','отзывы':'ביקורות',
  'скриншоты':'צילומי מסך','прайс':'מחירון','запчасти':'חלקי חילוף'
};

export const phraseTr = (s: string | null | undefined): string | null => (s && PH[s]) || null;

export function nameTr(name: string | null | undefined): string | null {
  if (!name || /[֐-׿]/.test(name)) return null;
  const m = name.match(/^(.*?)(\.[^.]+)?$/)!, base = m[1], ext = m[2] || '';
  let hit = 0;
  const out = base.split(/[_\-\s]+/).filter(Boolean).map(t => { const w = W[t.toLowerCase()]; if (w) { hit++; return w; } return t; });
  return hit ? out.join(' ') + ext : null;
}
