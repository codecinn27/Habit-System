import type { QuestApi } from '../shared/ipc'

declare global {
  interface Window {
    quest: QuestApi
  }
}
