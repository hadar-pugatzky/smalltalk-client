import { PvDocStageComponent } from './pv-doc-stage.component';
import { PvSheetStageComponent } from './pv-sheet-stage.component';
import { PvSlidesStageComponent } from './pv-slides-stage.component';
import { PvTextStageComponent } from './pv-text-stage.component';
import { PvZipStageComponent } from './pv-zip-stage.component';
import { PvAudioStageComponent } from './pv-audio-stage.component';
import { PvVideoStageComponent } from './pv-video-stage.component';
import { PvImageStageComponent } from './pv-image-stage.component';
import { PvMissingStageComponent } from './pv-missing-stage.component';

export const range = (n: number) => Array.from({ length: n }, (_, i) => i);

export const VIEWER_STAGES = [
  PvDocStageComponent,
  PvSheetStageComponent,
  PvSlidesStageComponent,
  PvTextStageComponent,
  PvZipStageComponent,
  PvAudioStageComponent,
  PvVideoStageComponent,
  PvImageStageComponent,
  PvMissingStageComponent,
] as const;
