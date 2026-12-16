import { SkelChatRowsComponent } from './skeleton-chat-rows.component';
import { SkelSubjectRowsComponent } from './skeleton-subject-rows.component';
import { SkelMessagesComponent } from './skeleton-messages.component';
import { SkelFacetsComponent } from './skeleton-facets.component';
import { SkeletonGlobalSearchRowsComponent } from './skeleton-global-search-rows.component';

export const SKELETONS = [
  SkelChatRowsComponent,
  SkelSubjectRowsComponent,
  SkelMessagesComponent,
  SkelFacetsComponent,
  SkeletonGlobalSearchRowsComponent,
] as const;
