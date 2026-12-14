import { QCond } from '@core/types/query.types';
import { NlPart } from '@features/search/types/query-builder.types';
import { condIsEmpty } from '@core/domain/query.engine';
import { isCapTok, Caps, capTokId } from '@core/domain/capsules.util';
import { D } from '@core/data/corpus.db';
import { LANGS, KINDS } from '@core/consts/query.consts';

/* ---------- query → Hebrew sentence ---------- */
const qq = (s: string) => '”' + s + '“';

export function nlCond(c: QCond): NlPart[] {
  const out: NlPart[] = [];
  if (condIsEmpty(c) && c.field !== 'attachment') return [{ t: 'תנאי ריק', cls: 'nl-dim' }];
  const vals = (f: (v: string) => any) => c.values.map(f).filter(Boolean);
  const push = (t: string, cls?: string) => out.push({ t, cls: cls || 'nl-lead' });
  const list = (arr: string[], cls?: string) =>
    arr.forEach((w, i) => {
      if (i) out.push({ t: '/', cls: 'nl-dim' });
      out.push({ t: w, cls: cls || 'nl-term' });
    });
  switch (c.field) {
    case 'content': {
      const neg = c.op === 'none';
      push(
        ({ all: 'מכילה את', any: 'מכילה אחת מ־', none: 'לא מכילה', phrase: 'מכילה בדיוק' } as any)[c.op],
        neg ? 'nl-not' : 'nl-lead',
      );
      c.words.forEach((w, i) => {
        if (i) out.push({ t: c.op === 'all' ? '+' : '/', cls: 'nl-dim' });
        if (isCapTok(w)) {
          const k = Caps.get(capTokId(w));
          out.push({ t: '#' + (k ? k.name : '?'), cls: 'nl-term ex-cap' });
        } else out.push({ t: qq(w), cls: 'nl-term' });
      });
      break;
    }
    case 'sender':
      push(c.op === 'isNot' ? 'לא נשלחה מאת' : 'נשלחה מאת', c.op === 'isNot' ? 'nl-not' : 'nl-lead');
      list(vals((v) => D.P[v]?.name));
      break;
    case 'chat':
      push(c.op === 'isNot' ? 'לא בצ׳אט' : 'בצ׳אט', c.op === 'isNot' ? 'nl-not' : 'nl-lead');
      list(vals((v) => D.chats.find((x) => x.id === v)?.title));
      break;
    case 'language':
      push(c.op === 'isNot' ? 'לא בשפה' : 'בשפה', c.op === 'isNot' ? 'nl-not' : 'nl-lead');
      list(vals((v) => LANGS[v]));
      break;
    case 'attachment':
      if (c.op === 'hasAny') push('עם קובץ מצורף');
      else if (c.op === 'hasNone') push('בלי קובץ מצורף', 'nl-not');
      else {
        push('עם');
        list([KINDS[c.kind]]);
      }
      break;
    case 'date':
      if (c.op === 'between') {
        push('בין');
        list([c.from, c.to]);
      } else {
        push(c.op === 'after' ? 'אחרי' : 'לפני');
        list([c.from || c.to]);
      }
      break;
  }
  return out;
}
