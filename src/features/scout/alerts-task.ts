/**
 * Background alert checks. Import this file ONCE at app start (index.js, after the polyfill)
 * so the task is defined before Android wakes the app headlessly.
 *
 * Android schedules background tasks at >= 15 minute intervals (WorkManager). While the app
 * is open, the foreground poller in use-alert-loop.ts checks every 60 seconds.
 */
import * as BackgroundTask from 'expo-background-task'
import * as TaskManager from 'expo-task-manager'
import { runAlertCheck } from './alerts'

export const ALERT_TASK = 'solseek-alert-check'

TaskManager.defineTask(ALERT_TASK, async () => {
  try {
    await runAlertCheck()
    return BackgroundTask.BackgroundTaskResult.Success
  } catch {
    return BackgroundTask.BackgroundTaskResult.Failed
  }
})

export async function registerAlertTask() {
  const status = await BackgroundTask.getStatusAsync()
  if (status !== BackgroundTask.BackgroundTaskStatus.Available) return false
  const already = await TaskManager.isTaskRegisteredAsync(ALERT_TASK)
  if (!already) await BackgroundTask.registerTaskAsync(ALERT_TASK, { minimumInterval: 15 })
  return true
}
