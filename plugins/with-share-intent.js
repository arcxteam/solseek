// Expo config plugin: register SolSeek as a share target and a text-selection action.
// app.json -> "plugins": [..., "./plugins/with-share-intent"]
const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins')

const SEND = 'android.intent.action.SEND'
const PROCESS_TEXT = 'android.intent.action.PROCESS_TEXT'

module.exports = function withShareIntent(config) {
  return withAndroidManifest(config, (cfg) => {
    const activity = AndroidConfig.Manifest.getMainActivityOrThrow(cfg.modResults)
    activity['intent-filter'] = activity['intent-filter'] ?? []

    const has = (action) =>
      activity['intent-filter'].some((f) => (f.action ?? []).some((a) => a.$['android:name'] === action))

    const add = (action, label) => {
      if (has(action)) return
      activity['intent-filter'].push({
        $: { 'android:label': label },
        action: [{ $: { 'android:name': action } }],
        category: [{ $: { 'android:name': 'android.intent.category.DEFAULT' } }],
        data: [{ $: { 'android:mimeType': 'text/plain' } }],
      })
    }

    add(SEND, 'SolSeek') // label in the share sheet
    add(PROCESS_TEXT, 'Seek token') // label in the text-selection menu

    // Deliver shares to the running app via onNewIntent instead of stacking a second copy.
    activity.$['android:launchMode'] = 'singleTask'
    return cfg
  })
}
