import { NativeModule, requireOptionalNativeModule } from 'expo'

type ShareIntentEvents = {
  onShare(event: { text: string }): void
}

declare class ShareIntentModule extends NativeModule<ShareIntentEvents> {
  getInitialShare(): string | null
  /** Image + caption in one Android share (added in v0.2.0; older builds don't have it). */
  shareImage?(fileUri: string, text: string, title: string): boolean
}

// Optional: returns null instead of crashing if the native module isn't in this build yet.
export default requireOptionalNativeModule<ShareIntentModule>('ShareIntent')
