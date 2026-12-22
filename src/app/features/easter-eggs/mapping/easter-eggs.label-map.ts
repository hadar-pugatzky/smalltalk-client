export const SNAKE_LABELS = {
  board: 'משחק סנייק: חיצים או WASD כדי לנווט',
  score: 'הודעות שנאספו',
  best: 'שיא',
  start: 'רווח, חץ או קליק כדי להתחיל',
  crashed: 'אופס, התנגשת!',
  collected: (count: number): string =>
    count === 0 ? 'לא אספת אף הודעה' : count === 1 ? 'אספת הודעה אחת' : `אספת ${count} הודעות`,
  again: 'רווח או קליק כדי לשחק שוב',
};

export const OFFLINE_LABELS = {
  title: 'אין חיבור לשרת',
  subtitle: 'ננסה להתחבר שוב לבד. בינתיים, אפשר לאסוף כמה הודעות:',
  retry: 'לנסות עכשיו',
  checking: 'בודק…',
};

export const SLEEP_LABELS = {
  wake: 'אני ער, אני ער!',
  hint: 'נערו את העכבר כדי להעיר אותי',
};
