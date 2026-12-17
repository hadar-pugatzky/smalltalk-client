import { CallState } from './search.types';

/** A user of the app. */
export type User = {
  username: string;
  id: string;
  email?: string;
  userType?: string;
};

/** The signed-in user, as `GET /auth/me` returns it. */
export type CurrentUser = User & {
  /** ids of the applications the user may see */
  allowedApps: string[];
};

export type PermissionsState = CurrentUser & { callState: CallState };
