import { NativeModule, requireOptionalNativeModule } from 'expo'

type ShareIntentEvents = {
  onShare(event: { text: string }): void
}

declare class ShareIntentModule extends NativeModule<ShareIntentEvents> {
  getInitialShare(): string | null
}

// Optional: returns null instead of crashing if the native module isn't in this build yet.
export default requireOptionalNativeModule<ShareIntentModule>('ShareIntent')
