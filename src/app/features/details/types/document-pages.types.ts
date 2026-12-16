export type DocumentBlock =
  | { type: 'head'; logo: string; organization: string; reference: string }
  | { type: 'title'; text: string }
  | { type: 'small'; text: string; marginBottom?: number }
  | { type: 'paragraph'; text: string; number?: string }
  | { type: 'heading'; text: string }
  | { type: 'table'; rows: (string | number)[][]; subtotal: number };

export type DocumentPage = { blocks: DocumentBlock[]; labels: any; sign: boolean; footer: string };

export type Slide = {
  title: boolean;
  kicker?: string;
  bigText?: string;
  heading?: string;
  bullets?: string[];
  variant?: number;
  chart?: number[];
  hue: number;
  number: number;
};
