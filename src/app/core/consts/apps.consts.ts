import { AppSource } from '../types/chat.types';

/** The "every app" scope, first in the app picker; its `chats` is the total. */
export const APP_ALL: AppSource = { id: 'all', name: 'כל האפליקציות', letter: '∗', color: '#36d5b9', chats: 0 };

/** No app chosen: lists stay empty and the general search does not run. */
export const APP_NONE: AppSource = { id: 'none', name: 'בחר אפליקציה', letter: '–', color: '#8696a0', chats: 0 };

/** The avatar colour of a scope of several apps. */
export const APP_MULTI_COLOR = '#54656f';

/** Avatar colours, picked by a hash of the id: one soft family, dark enough for a white letter. */
export const AVATAR_COLORS = [
  '#7482cf',
  '#8d78c4',
  '#4b9fb0',
  '#a98d58',
  '#5b8ba0',
  '#ac74a0',
  '#3f9382',
  '#789f6a',
  '#6a8fcb',
  '#c4955c',
  '#c67a70',
  '#c07d90',
];
