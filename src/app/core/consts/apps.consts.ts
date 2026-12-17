import { AppSource } from '../types/chat.types';

/** The "every app" scope, first in the app picker; its `chats` is the total. */
export const APP_ALL: AppSource = { id: 'all', name: 'כל האפליקציות', letter: '∗', color: '#008069', chats: 0 };

/** No app chosen: lists stay empty and the general search does not run. */
export const APP_NONE: AppSource = { id: 'none', name: 'בחר אפליקציה', letter: '–', color: '#8696a0', chats: 0 };

/** The avatar colour of a scope of several apps. */
export const APP_MULTI_COLOR = '#54656f';

/** Avatar colours, picked by a hash of the id (the same list and hash as the server). */
export const AVATAR_COLORS = [
  '#7d8cff',
  '#9b6cd6',
  '#3fb6c9',
  '#b98a2e',
  '#4a90a4',
  '#c45fb0',
  '#0a8d6e',
  '#6aa84f',
  '#5b8def',
  '#e0a458',
  '#e06b5e',
  '#d9778b',
];
