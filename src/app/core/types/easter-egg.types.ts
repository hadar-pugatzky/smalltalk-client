/** Where the logo's speech bubble is: "typing" dots first, then the line, then it fades out. */
export type LogoSpeechPhase = 'typing' | 'talking' | 'leaving';

/** What the logo says after a double-click. */
export type LogoSpeech = { text: string; phase: LogoSpeechPhase };

/** The sleep easter egg: after a while with no input the app dozes off, and the next move wakes it (lights flicker back on). */
export type AppSleepPhase = 'awake' | 'asleep' | 'waking';
