export type SmartSummarySentence = { text: string; ids: string[] };

/** `isMock`: hand-written, so it does not depend on the chosen range. */
export type SmartSummary = {
  sentences: SmartSummarySentence[];
  messageCount: number;
  isMock: boolean;
};
