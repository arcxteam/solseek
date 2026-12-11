// Order matters: the crypto polyfill must run before anything touches @solana/kit.
import './polyfill'
import { registerWidgetTaskHandler } from 'react-native-android-widget'
import './src/features/scout/alerts-task'
import { widgetTaskHandler } from './src/features/scout/widget/widget-task-handler'
import 'expo-router/entry'

registerWidgetTaskHandler(widgetTaskHandler)
