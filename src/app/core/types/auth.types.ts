import { CallState } from './search.types';

/** The signed-in user, as `GET /auth/me` returns it. */
export type CurrentUser = { email: string; username: string; userType: string };

export type PermissionsState = CurrentUser & { callState: CallState };
