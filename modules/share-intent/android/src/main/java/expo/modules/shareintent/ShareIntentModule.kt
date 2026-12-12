package expo.modules.shareintent

import android.content.ClipData
import android.content.Intent
import android.net.Uri
import androidx.core.content.FileProvider
import java.io.File
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Receives text handed to SolSeek by other apps:
 *  - ACTION_SEND (share sheet): links shared from Chrome, pump.fun, DexScreener, wallets...
 *  - ACTION_PROCESS_TEXT (text-selection menu): select an address in Telegram/X/Chrome -> "Seek token"
 *
 * Cold start: JS calls getInitialShare() once the router is ready.
 * App already running: the activity is singleTask, so Android delivers onNewIntent -> "onShare" event.
 */
class ShareIntentModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("ShareIntent")
    Events("onShare")

    Function("getInitialShare") {
      val activity = appContext.currentActivity ?: return@Function null
      val intent = activity.intent
      val text = extractText(intent)
      if (text != null) consume(intent)
      return@Function text
    }

    /**
     * Share the verdict image AND a caption in ONE share (expo-sharing can only send the file).
     * The PNG is copied into cache/solseek-share/ and exposed through SolSeek's own FileProvider.
     */
    Function("shareImage") { fileUri: String, text: String, title: String ->
      val activity = appContext.currentActivity ?: throw IllegalStateException("no_activity")
      val src = File(Uri.parse(fileUri).path ?: fileUri)
      val dir = File(activity.cacheDir, "solseek-share").apply { mkdirs() }
      val out = File(dir, "solseek-verdict.png")
      src.copyTo(out, overwrite = true)
      val uri = FileProvider.getUriForFile(activity, activity.packageName + ".solseekshare", out)
      val send = Intent(Intent.ACTION_SEND).apply {
        type = "image/png"
        putExtra(Intent.EXTRA_STREAM, uri)
        putExtra(Intent.EXTRA_TEXT, text)
        putExtra(Intent.EXTRA_SUBJECT, title)
        clipData = ClipData.newRawUri(title, uri)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }
      val chooser = Intent.createChooser(send, title).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      activity.startActivity(chooser)
      return@Function true
    }

    OnNewIntent { intent ->
      val text = extractText(intent) ?: return@OnNewIntent
      consume(intent)
      sendEvent("onShare", mapOf("text" to text))
    }
  }

  private fun extractText(intent: Intent?): String? {
    if (intent == null) return null
    val raw = when (intent.action) {
      Intent.ACTION_SEND ->
        listOfNotNull(
          intent.getCharSequenceExtra(Intent.EXTRA_SUBJECT)?.toString(),
          intent.getCharSequenceExtra(Intent.EXTRA_TEXT)?.toString(),
        ).joinToString(" ")
      Intent.ACTION_PROCESS_TEXT -> intent.getCharSequenceExtra(Intent.EXTRA_PROCESS_TEXT)?.toString()
      else -> null
    }
    return raw?.trim()?.takeIf { it.isNotEmpty() }
  }

  /** Clear the payload so a reload or re-render does not open the same share twice. */
  private fun consume(intent: Intent) {
    intent.removeExtra(Intent.EXTRA_TEXT)
    intent.removeExtra(Intent.EXTRA_SUBJECT)
    intent.removeExtra(Intent.EXTRA_PROCESS_TEXT)
    intent.action = Intent.ACTION_MAIN
  }
}
