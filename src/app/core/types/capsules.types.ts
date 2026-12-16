export type Capsule = { id: string; name: string; words: string[]; lower: string[] };

/** A capsule as the server (Vectavor) lists it: no terms. */
export type BaseCapsuleDto = {
  originId: string;
  name: string;
  description: string;
  created_by: string;
  updatedAt: string;
  termsAmount?: number;
};

/** A capsule with its terms, from `capsule/:id` and `capsule/bulk`. */
export type CapsuleWithTermsDto = BaseCapsuleDto & { terms: string[] };

export type CapsuleBulkResultDto = { capsules: CapsuleWithTermsDto[]; missing: string[] };

export type TokenContext = { query: string; start: number; end: number };
