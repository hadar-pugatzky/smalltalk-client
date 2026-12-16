export type DocumentBlock =
  | { t: 'head'; logo: string; org: string; ref: string }
  | { t: 'title'; text: string }
  | { t: 'small'; text: string; mb?: number }
  | { t: 'p'; text: string; n?: string }
  | { t: 'h2'; text: string }
  | { t: 'table'; rows: (string | number)[][]; sub: number };

export type DocumentPage = { blocks: DocumentBlock[]; L: any; sign: boolean; foot: string };

export type Slide = {
  title: boolean;
  kicker?: string;
  big?: string;
  h?: string;
  bullets?: string[];
  variant?: number;
  chart?: number[];
  hue: number;
  num: number;
};
