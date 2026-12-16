import { PreviewDocumentStageComponent } from './preview-document-stage.component';
import { PreviewSheetStageComponent } from './preview-sheet-stage.component';
import { PreviewSlidesStageComponent } from './preview-slides-stage.component';
import { PreviewTextStageComponent } from './preview-text-stage.component';
import { PreviewZipStageComponent } from './preview-zip-stage.component';
import { PreviewAudioStageComponent } from './preview-audio-stage.component';
import { PreviewVideoStageComponent } from './preview-video-stage.component';
import { PreviewImageStageComponent } from './preview-image-stage.component';
import { PreviewMissingStageComponent } from './preview-missing-stage.component';

export const VIEWER_STAGES = [
  PreviewDocumentStageComponent,
  PreviewSheetStageComponent,
  PreviewSlidesStageComponent,
  PreviewTextStageComponent,
  PreviewZipStageComponent,
  PreviewAudioStageComponent,
  PreviewVideoStageComponent,
  PreviewImageStageComponent,
  PreviewMissingStageComponent,
] as const;
