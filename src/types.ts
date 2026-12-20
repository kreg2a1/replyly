export type VerdictAction = 'reply_now' | 'wait' | 'react_only' | 'ignore';

export type ReplyOptionId = 'calm' | 'irony' | 'distance' | 'flirt';

export interface ReplyOption {
  id: ReplyOptionId;
  label: string;
  reply: string;
  why: string;
}

export interface AnalysisResult {
  context_read?: string;
  verdict_action: VerdictAction;
  verdict_text: string;
  detected_intent: string;
  options: ReplyOption[];
  memory_update: string;
}

export type RelationshipType =
  | 'Бывшая / знакомая'
  | 'Дейтинг'
  | 'Рабочее / другое';

export interface HistoryItem {
  id: string;
  date: string;
  summary: string;
  verdictAction: VerdictAction;
  copiedOptionLabel?: string;
  copiedReply?: string;
}

export interface Contact {
  id: string;
  name: string;
  relationship: RelationshipType;
  memory: string;
  history: HistoryItem[];
  updatedAt: string;
}

export type LengthMode = 'ultra_short' | 'normal' | 'free';

export interface StyleSettings {
  tgStyle: boolean;
  boldMaxMode: boolean;
  examples: string;
  stopWords: string;
  lengthMode: LengthMode;
  localApiKey: string;
}

export type GoalMode = 'auto' | 'flirt' | 'meet' | 'cool_down' | 'revive';

export type RefineAction =
  | 'shorter'
  | 'bolder'
  | 'simpler'
  | 'invite_irl'
  | 'soft_exit'
  | 'revive';

export type TabId = 'analyze' | 'contacts' | 'style';

export interface CompressedImage {
  base64: string;
  mimeType: 'image/jpeg';
  previewUrl: string;
  width: number;
  height: number;
  sizeKb: number;
}
