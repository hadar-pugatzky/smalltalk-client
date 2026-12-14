import { SkelChatRowsComponent } from './skel-chat-rows.component';
import { SkelSubjectRowsComponent } from './skel-subject-rows.component';
import { SkelMessagesComponent } from './skel-messages.component';
import { SkelFacetsComponent } from './skel-facets.component';
import { SkelGsRowsComponent } from './skel-gs-rows.component';

export const SKELETONS = [
  SkelChatRowsComponent,
  SkelSubjectRowsComponent,
  SkelMessagesComponent,
  SkelFacetsComponent,
  SkelGsRowsComponent,
] as const;
