import { D } from '../data/db';
import { Chat, Message } from '../models/corpus.models';

/* ============================================================
   File content generators — deterministic mock contents for every
   attachment (document pages, sheets, slides, text, transcripts), shared by
   the file viewer and by search (extracted text is searchable).
   ============================================================ */
export const pvHash = s => [...String(s)].reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) >>> 0, 7);
export const pvRand = seed => { let s = (seed >>> 0) || 1; return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296; };
export const pvPick = (r, a) => a[Math.floor(r() * a.length)];
export const pvLang = name => /[\u0600-\u06FF]/.test(name) ? 'ar' : /[\u0400-\u04FF]/.test(name) ? 'ru' : /[\u0590-\u05FF]/.test(name) ? 'he' : 'en';
export const pvDir = l => (l === 'he' || l === 'ar') ? 'rtl' : 'ltr';
export const pvTitle = name => name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ');
export const pvExt = name => (name.match(/\.([^.]+)$/) || [, ''])[1].toLowerCase();
export const pvDurSec = d => { if (!d) return 14; const p = String(d).split(':').map(Number); return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1]; };
export const pvFmt = s => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
export const pvPages = att => att.pages || Math.max(1, Math.min(24, Math.round((parseFloat(att.size) || 1) * (/MB/.test(att.size) ? 6 : 0.02))));

export const PV_TXT: Record<string, any> = {
  he: { org: ['לשכת עורכי דין אברהם-זילבר', 'נימבוס טכנולוגיות בע״מ', 'דהן נכסים ושיווק', 'מוסך חדד בע״מ', 'המרכז הרפואי הצפון', 'סאני טורס — נסיעות ותיירות'],
    heads: ['רקע', 'הגדרות', 'התחייבויות הצדדים', 'תשלום ולוחות זמנים', 'סודיות', 'אחריות ושיפוי', 'ממצאים', 'המלצות', 'הוראות סיום'],
    para: ['הצדדים מסכימים כי ההתקשרות תיכנס לתוקף במועד החתימה על מסמך זה ותימשך עד להשלמת כל ההתחייבויות המפורטות בו.',
      'כל שינוי בתנאים ייעשה בכתב בלבד ובחתימת שני הצדדים, ולא יהיה תוקף לכל הסכמה בעל פה.',
      'המסמך מבוסס על המידע שנמסר עד למועד כתיבתו, ויעודכן ככל שיתקבלו נתונים נוספים מהגורמים הרלוונטיים.',
      'התשלום יבוצע בהעברה בנקאית בתוך 30 ימים ממועד קבלת החשבונית, בכפוף לאישור הגורם המוסמך.',
      'הצד המקבל מתחייב לשמור בסודיות מלאה על כל מידע שיימסר לו במסגרת ההתקשרות, ולא להעבירו לצד שלישי.',
      'במקרה של מחלוקת יפעלו הצדדים תחילה ליישובה בדרכי הידברות, ורק לאחר מכן יפנו לערכאות המוסמכות.',
      'לאחר בחינת החומר עולה כי נדרשת השלמת מסמכים נוספים לפני קבלת החלטה סופית בעניין.',
      'הנתונים המוצגים בטבלה שלהלן מתייחסים לתקופה שבין תחילת החודש ועד למועד הפקת הדוח.'],
    L: { date: 'תאריך', ref: 'אסמכתא', page: 'עמוד', of: 'מתוך', total: 'סה״כ לתשלום', sub: 'סכום ביניים', vat: 'מע״מ 17%', sign: 'חתימה', item: 'פריט', qty: 'כמות', price: 'מחיר יח׳', sum: 'סכום', to: 'לכבוד' },
    items: ['שכר דירה', 'ספק ירקות', 'דלק', 'ביטוח', 'חשמל', 'שירותי ענן', 'ציוד משרדי', 'ייעוץ משפטי', 'פרסום', 'תחזוקה', 'חלקי חילוף', 'הובלה'],
    status: ['שולם', 'ממתין', 'באיחור', 'בוטל'], people: ['אבי', 'דנה', 'יוסי', 'מיכל', 'רון', 'שירה', 'גיל'],
    cols: ['תאריך', 'תיאור', 'אחראי', 'כמות', 'סכום (₪)', 'סטטוס'], sheets: ['גיליון1', 'סיכום', 'נתונים גולמיים'],
    slides: ['סקירה כללית', 'האתגר', 'הפתרון שלנו', 'שוק היעד', 'נתוני צמיחה', 'מפת דרכים', 'הצוות', 'תחזית פיננסית', 'סיכונים', 'צעדים הבאים'],
    bullets: ['גידול של 32% ברבעון האחרון', 'הרחבת פעילות לשלוש ערים חדשות', 'צמצום עלויות תפעול', 'שיתופי פעולה עם ספקים מקומיים', 'השקת מוצר חדש ברבעון הבא', 'שיפור זמני תגובה ללקוחות', 'גיוס 4 עובדים נוספים'],
    list: ['חלב', 'לחם', 'ביצים', 'עגבניות', 'גבינה צהובה', 'קפה', 'חיתולים מידה 4', 'נייר טואלט', 'תפוחים'],
    trans: ['היי, רק רציתי לעדכן שהגעתי למקום.', 'תקשיב, אני לא בטוח שזה רעיון טוב לדבר על זה בטלפון.', 'בוא ניפגש מחר בבוקר ונסגור את כל הפרטים.', 'אם יש שינוי תודיע לי מראש, בסדר?', 'טוב, אני מחכה לתשובה שלך. ביי.'] },
  en: { org: ['Nimbus Technologies Ltd.', 'Lumen Studio', 'Price & Hale LLP', 'CloudCo Inc.', 'The Long Read', 'Hôtel Lyon Centre'],
    heads: ['Background', 'Definitions', 'Scope of Work', 'Payment Terms', 'Confidentiality', 'Liability', 'Findings', 'Recommendations', 'Termination'],
    para: ['This agreement enters into force on the date of signature and remains valid until all obligations described herein are fulfilled.',
      'Any amendment to these terms shall be made in writing and signed by both parties; verbal agreements shall have no effect.',
      'This document reflects the information available at the time of writing and will be updated as further data is received.',
      'Payment shall be made by bank transfer within 30 days of receipt of a valid invoice, subject to approval.',
      'The receiving party undertakes to keep all information strictly confidential and not to disclose it to any third party.',
      'In the event of a dispute, the parties will first attempt to resolve it amicably before turning to the competent courts.',
      'Our review indicates that additional supporting documents are required before a final decision can be made.',
      'The figures shown in the table below cover the period from the start of the month until the report date.'],
    L: { date: 'Date', ref: 'Ref.', page: 'Page', of: 'of', total: 'Total due', sub: 'Subtotal', vat: 'VAT 20%', sign: 'Signature', item: 'Item', qty: 'Qty', price: 'Unit price', sum: 'Amount', to: 'To' },
    items: ['Cloud hosting', 'Studio rental', 'Legal review', 'Travel', 'Equipment', 'Licensing', 'Editing', 'Consulting', 'Support plan', 'Storage'],
    status: ['Paid', 'Pending', 'Overdue', 'Cancelled'], people: ['Sarah', 'Tom', 'Mia', 'Leo', 'Anna', 'Mark', 'Ben'],
    cols: ['Date', 'Description', 'Owner', 'Qty', 'Amount', 'Status'], sheets: ['Sheet1', 'Summary', 'Raw data'],
    slides: ['Overview', 'The Problem', 'Our Solution', 'Market', 'Traction', 'Roadmap', 'Team', 'Financials', 'Risks', 'Next Steps'],
    bullets: ['Revenue up 32% quarter over quarter', 'Expansion into three new markets', 'Operating costs reduced', 'Partnerships with local suppliers', 'New product launch next quarter', 'Faster customer response times', 'Four new hires planned'],
    list: ['Milk', 'Bread', 'Eggs', 'Coffee', 'Batteries AA', 'Gaffer tape', 'SD cards 128GB'],
    trans: [['Hi, just letting you know I arrived.', 'היי, רק מעדכן שהגעתי.'], ['Listen, I don’t think we should talk about this on the phone.', 'תקשיב, אני לא חושב שכדאי לדבר על זה בטלפון.'], ['Let’s meet tomorrow morning and settle the details.', 'בוא ניפגש מחר בבוקר ונסגור את הפרטים.'], ['If anything changes, tell me in advance, OK?', 'אם משהו משתנה, תגיד לי מראש, בסדר?'], ['Right, I’ll wait for your answer. Bye.', 'טוב, אחכה לתשובה שלך. ביי.']] },
  ar: { org: ['مطعم الزيتونة', 'مستشفى الشمال', 'شركة النقل الشمالي', 'مكتب الترجمة القانونية', 'بنك الأمل'],
    heads: ['خلفية', 'التعريفات', 'التزامات الطرفين', 'شروط الدفع', 'السرية', 'النتائج', 'التوصيات', 'أحكام ختامية'],
    para: ['يتفق الطرفان على أن يدخل هذا الاتفاق حيز التنفيذ من تاريخ التوقيع ويستمر حتى إتمام جميع الالتزامات الواردة فيه.',
      'أي تعديل على الشروط يجب أن يكون خطياً وموقعاً من الطرفين، ولا يعتد بأي اتفاق شفهي.',
      'يستند هذا المستند إلى المعلومات المتوفرة حتى تاريخ كتابته، وسيتم تحديثه عند ورود معطيات إضافية.',
      'يتم الدفع بتحويل بنكي خلال ثلاثين يوماً من تاريخ استلام الفاتورة.',
      'يلتزم الطرف المستلم بالحفاظ على سرية جميع المعلومات وعدم نقلها لأي طرف ثالث.',
      'تشير المراجعة إلى ضرورة استكمال مستندات إضافية قبل اتخاذ القرار النهائي.'],
    L: { date: 'التاريخ', ref: 'مرجع', page: 'صفحة', of: 'من', total: 'المجموع المستحق', sub: 'المجموع الفرعي', vat: 'ضريبة 17%', sign: 'التوقيع', item: 'البند', qty: 'الكمية', price: 'سعر الوحدة', sum: 'المبلغ', to: 'إلى' },
    items: ['طحين', 'طماطم', 'زيت زيتون', 'لحم', 'أرز', 'بهارات', 'غاز', 'تنظيف', 'نقل', 'صيانة'],
    status: ['مدفوع', 'قيد الانتظار', 'متأخر', 'ملغى'], people: ['سامي', 'هالة', 'طارق', 'كريم', 'منى', 'فادي'],
    cols: ['التاريخ', 'الوصف', 'المسؤول', 'الكمية', 'المبلغ (₪)', 'الحالة'], sheets: ['ورقة1', 'ملخص', 'بيانات'],
    slides: ['نظرة عامة', 'التحدي', 'الحل', 'النتائج', 'الخطة', 'الفريق', 'الخطوات التالية'],
    bullets: ['زيادة عدد الزبائن بنسبة 20%', 'تقليل وقت الانتظار', 'تحسين جودة الخدمة', 'موردون جدد في الشمال', 'تدريب الطاقم'],
    list: ['طحين', 'سكر', 'زيت', 'بصل', 'ليمون'],
    trans: [['مرحبا، بس حبيت أقول إني وصلت.', 'שלום, רק רציתי להגיד שהגעתי.'], ['اسمع، مش منيح نحكي بهالموضوع على التلفون.', 'תקשיב, לא טוב שנדבר על הנושא הזה בטלפון.'], ['خلينا نلتقي بكرة الصبح ونخلص كل التفاصيل.', 'בוא ניפגש מחר בבוקר ונסגור את כל הפרטים.'], ['إذا في تغيير خبرني قبل، تمام؟', 'אם יש שינוי תודיע לי מראש, בסדר?'], ['طيب، بستنى جوابك. مع السلامة.', 'טוב, אחכה לתשובה שלך. להתראות.']] },
  ru: { org: ['Sunny Tours', 'Кузнецов IT', 'ООО «Восток-Логистик»', 'Склад Рига', 'Запчасти Белов'],
    heads: ['Общие положения', 'Определения', 'Обязанности сторон', 'Порядок оплаты', 'Конфиденциальность', 'Результаты', 'Рекомендации', 'Заключительные положения'],
    para: ['Настоящий договор вступает в силу с момента подписания и действует до полного исполнения сторонами своих обязательств.',
      'Любые изменения условий оформляются в письменном виде и подписываются обеими сторонами.',
      'Документ основан на информации, доступной на момент составления, и будет обновлён по мере поступления новых данных.',
      'Оплата производится банковским переводом в течение 14 дней с момента получения счёта.',
      'Получающая сторона обязуется сохранять конфиденциальность всей полученной информации.',
      'По итогам проверки требуется предоставить дополнительные документы до принятия окончательного решения.'],
    L: { date: 'Дата', ref: '№', page: 'Стр.', of: 'из', total: 'Итого к оплате', sub: 'Промежуточный итог', vat: 'НДС 17%', sign: 'Подпись', item: 'Позиция', qty: 'Кол-во', price: 'Цена', sum: 'Сумма', to: 'Кому' },
    items: ['Колодки тормозные', 'Фильтр масляный', 'Перелёт TLV', 'Отель, 3 ночи', 'Трансфер', 'Хостинг', 'Поддержка', 'Лицензия', 'Паллеты', 'Страховка'],
    status: ['Оплачено', 'Ожидает', 'Просрочено', 'Отменено'], people: ['Света', 'Борис', 'Юля', 'Игорь', 'Никита', 'Вера'],
    cols: ['Дата', 'Описание', 'Ответственный', 'Кол-во', 'Сумма', 'Статус'], sheets: ['Лист1', 'Итоги', 'Данные'],
    slides: ['Обзор', 'Проблема', 'Решение', 'Рынок', 'Результаты', 'План', 'Команда', 'Следующие шаги'],
    bullets: ['Рост выручки на 18%', 'Новые направления на весну', 'Снижение издержек', 'Партнёры в Израиле', 'Автоматизация бронирования'],
    list: ['Молоко', 'Хлеб', 'Гречка', 'Сметана', 'Яблоки'],
    trans: [['Привет, просто хотел сказать, что я на месте.', 'היי, רק רציתי להגיד שאני במקום.'], ['Слушай, не стоит обсуждать это по телефону.', 'תקשיב, לא כדאי לדבר על זה בטלפון.'], ['Давай встретимся завтра утром и всё обсудим.', 'בוא ניפגש מחר בבוקר ונדבר על הכל.'], ['Если что-то изменится, предупреди заранее.', 'אם משהו משתנה, תודיע מראש.'], ['Ладно, жду ответа. Пока.', 'טוב, מחכה לתשובה. ביי.']] },
};
export const pvT = l => PV_TXT[l] || PV_TXT.en;
export const PV_INVOICE = /invoice|quote|rates|receipt|price|חשבונית|הצעת|קבלה|מחירון|פוליסה|فاتورة|اسعار|كشف|счёт|счет|прайс|выписка|דף_חשבון|אישור_העברה/i;

export const pvSeekFrac = (e, el) => { const b = el.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)); };
export const pvDragSeek = (e, el, fn) => { if (e.button !== 0) return; e.preventDefault(); e.stopPropagation(); fn(pvSeekFrac(e, el));
  const mv = ev => fn(pvSeekFrac(ev, el)), up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); document.body.classList.remove('pv-dragging'); };
  document.body.classList.add('pv-dragging'); window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up); };

export const PV_LANG_HE: Record<string, string> = { ar: 'ערבית', ru: 'רוסית', en: 'אנגלית', he: 'עברית' };
export function pvAudioLang(item, chat) {
  if (item.kind === 'music') return null;
  const all = chat ? chat.days.flatMap(d => d.msgs) : [];
  const m = all.find(x => x.sender === item.sender && x.lang) || all.find(x => x.lang);
  return m ? m.lang : 'he';
}
export function pvMakeVt(name, dur, lang) {
  const src = pvT(lang).trans, n = Math.max(2, Math.min(5, Math.ceil(pvDurSec(dur) / 15))), off = pvHash(name) % src.length;
  const en = PV_TXT.en.trans;
  return Array.from({ length: Math.min(n, src.length) }, (_, i) => { const k = (off + i) % src.length, s = src[k]; return Array.isArray(s) ? [s[0], s[1]] : [s, en[k] ? en[k][0] : null]; });
}

/* ---------- voice-note transcripts: attached to messages so every search can reach them ---------- */
export function stAttachTranscript(m: Message, chat: Chat) {
  const a = m.attach;
  if (!a || a.kind !== 'audio' || m.deleted || m.vt) return;
  const lang = pvAudioLang({ kind: 'audio', sender: m.sender }, chat);
  const segs = pvMakeVt(a.name, a.dur, lang);
  m.vt = { lang, segs };
  m.vtText = segs.map(s => s[0]).join(' ');
  m.vtTr = segs.map(s => s[1] || '').join(' ').trim();
}
/* ---------- searchable inner content: text extracted from documents / OCR on images / text on stickers ---------- */
export const ST_STK: Record<string, string> = { '😂': 'חחחח מתה מצחוק', '🙏': 'תודה רבה!', '🥳': 'מזל טוב! חוגגים', '😇': 'את מלאך', '💃': 'יאללה רוקדים', '😘': 'נשיקות, אוהבת', '🤝': 'סגרנו! דיל', '📸': 'קליק! צילום', '😍': 'מושלם, מתה על זה', '🙌': 'יש! כל הכבוד', '💪': 'בהצלחה! כוח', '👍': 'סבבה, מעולה', '🙄': 'נו באמת…', '✈️': 'טסים! נסיעה טובה', '🙋‍♂️': 'אני בפנים' };
export const ST_FC: Record<string, string> = { pdf: 'תוכן המסמך', doc: 'תוכן המסמך', xls: 'תוכן הגיליון', sheet: 'תוכן הגיליון', ppt: 'תוכן המצגת', txt: 'תוכן הקובץ', image: 'טקסט בתמונה' };
export const ST_OCR = /מכתב|קבל|מסך|רשימ|חשבונית|אישור|screen|receipt|invoice|letter|отзыв|скрин|прайс|счёт|فاتورة|رسالة|ECG/i;
// mirrors the viewer generators page-by-page, so whatever is visible in the viewer is searchable
export function pvDocPagesText(att) {
  const lang = pvLang(att.name), T = pvT(lang), L = T.L, total = pvPages(att), inv = PV_INVOICE.test(att.name);
  const org = T.org[pvHash(att.name) % T.org.length], out = [];
  for (let idx = 0; idx < total; idx++) {
    const r = pvRand(pvHash(att.name + idx)), x = [];
    const paras = n => Array.from({ length: n }, () => pvPick(r, T.para));
    const table = rows => Array.from({ length: rows }, () => { const q = 1 + Math.floor(r() * 9), p = 40 + Math.floor(r() * 900); return pvPick(r, T.items) + ' ' + q + ' × ' + p; }).join(' · ');
    if (idx === 0) {
      x.push(org, L.ref + ' ' + (1000 + pvHash(att.name) % 9000) + ' · ' + L.date + ' 12.09.2024', pvTitle(att.name));
      if (inv) { x.push(L.to + ': ' + pvPick(r, T.people)); x.push(table(6 + Math.floor(r() * 4))); x.push(pvPick(r, T.para)); }
      else x.push(...paras(3));
    } else {
      x.push(idx + '. ' + T.heads[idx % T.heads.length], ...paras(2));
      if (idx % 3 === 2) x.push(table(4)); else x.push(T.heads[(idx + 3) % T.heads.length]);
      x.push(...paras(idx % 3 === 2 ? 1 : 3));
    }
    out.push({ n: idx + 1, text: x.join(' ') });
  }
  return out;
}
export function pvSlidesText(att) {
  const lang = pvLang(att.name), T = pvT(lang), total = att.pages || 10, out = [];
  for (let idx = 0; idx < total; idx++) {
    const r = pvRand(pvHash(att.name + 's' + idx));
    out.push({ n: idx + 1, text: idx === 0 ? [T.org[pvHash(att.name) % T.org.length], pvTitle(att.name), '09 · 2024'].join(' ')
      : [T.slides[idx % T.slides.length], ...Array.from({ length: 3 + (idx % 2) }, () => pvPick(r, T.bullets))].join(' · ') });
  }
  return out;
}
export function pvSheetText(att) {
  const T = pvT(pvLang(att.name)), r = pvRand(pvHash(att.name + 0)), rows = [T.cols.join(' · ')];
  for (let i = 0; i < 28; i++) { const d = 1 + Math.floor(r() * 28); rows.push([String(d).padStart(2, '0') + '.09.2024', pvPick(r, T.items), pvPick(r, T.people), 1 + Math.floor(r() * 20), (100 + Math.floor(r() * 9000)).toLocaleString(), pvPick(r, T.status)].join(' · ')); }
  return rows.map((t, i) => ({ n: i + 1, text: t }));
}
export function pvTxtText(att) {
  const T = pvT(pvLang(att.name));
  const lines = /קניות|list|shopping/i.test(att.name) ? T.list : /תמלול|transcript/i.test(att.name) ? T.trans.map(x => Array.isArray(x) ? x[0] : x) : T.para.concat(T.para.slice(0, 3));
  return lines.map((t, i) => ({ n: i + 1, text: t }));
}
export const ST_FC_UNIT: Record<string, string> = { pdf: 'עמ׳', doc: 'עמ׳', ppt: 'שקף', xls: 'שורה', sheet: 'שורה', txt: 'שורה' };
export function stAttachContent(m: Message) {
  if (m.sticker && !m.stkText) m.stkText = ST_STK[m.sticker] || '';
  const a = m.attach;
  if (!a || m.deleted || m.fc || !ST_FC[a.kind] || (a.kind === 'image' && !ST_OCR.test(a.name)) || /\.log$/i.test(a.name)) return;
  let pages;
  if (a.kind === 'pdf' || a.kind === 'doc') pages = pvDocPagesText(a);
  else if (a.kind === 'ppt') pages = pvSlidesText(a);
  else if (a.kind === 'xls' || (a.kind as string) === 'sheet') pages = pvSheetText(a);
  else if (a.kind === 'txt') pages = pvTxtText(a);
  else { const t = pvT(pvLang(a.name)), r = pvRand(pvHash(a.name)); pages = [{ n: 1, text: [pvPick(r, t.org), t.L.to + ' ' + pvPick(r, t.people), pvPick(r, t.para)].join(' ') }]; }
  m.fc = { label: ST_FC[a.kind], unit: ST_FC_UNIT[a.kind] || null, pages, text: pages.map(p => p.text).join(' \n ') };
}
export const stHay = m => [m.text, m.vtText, m.fc && m.fc.text, m.stkText].filter(Boolean).join(' ');
// search is source-text only (no translations): body → voice transcript → file content → sticker text
export function stMatchText(m: Message, terms: string[], srcs?: string[] | null): { text: string; src: string } {
  const ts = (terms || []).filter(Boolean).map(t => String(t).toLowerCase());
  const has = s => !!s && ts.some(t => s.toLowerCase().includes(t));
  if (srcs) {
    if (srcs.includes('vt') && has(m.vtText)) return { text: m.vtText, src: 'vt' };
    if (srcs.includes('fc') && m.fc && has(m.fc.text)) return { text: m.fc.text, src: 'fc' };
    if (srcs.includes('text') && has(m.text)) return { text: m.text, src: 'text' };
  }
  if (has(m.text)) return { text: m.text, src: 'text' };
  if (has(m.vtText)) return { text: m.vtText, src: 'vt' };
  if (m.fc && has(m.fc.text)) return { text: m.fc.text, src: 'fc' };
  if (has(m.stkText)) return { text: m.stkText, src: 'stk' };
  return { text: m.text || m.tr || m.vtText || (m.attach ? m.attach.name : ''), src: 'text' };
}


/** enrich the corpus once at load: voice transcripts + searchable file contents */
export function enrichCorpus(): void {
  D.chats.forEach(c => c.days.forEach(d => d.msgs.forEach(m => { stAttachTranscript(m, c); stAttachContent(m); })));
}
