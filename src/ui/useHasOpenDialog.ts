import { useSyncExternalStore } from 'react'

const openDialogStack: HTMLDialogElement[] = []
const openDialogListeners = new Set<() => void>()

function notifyOpenDialogListeners() {
  for (const listener of openDialogListeners) {
    listener()
  }
}

function subscribeOpenDialogs(listener: () => void): () => void {
  openDialogListeners.add(listener)
  return () => {
    openDialogListeners.delete(listener)
  }
}

function getHasOpenDialogSnapshot(): boolean {
  return openDialogStack.length > 0
}

export function registerOpenDialog(dialog: HTMLDialogElement) {
  const existingIndex = openDialogStack.indexOf(dialog)
  if (existingIndex !== -1) {
    openDialogStack.splice(existingIndex, 1)
  }
  openDialogStack.push(dialog)
  notifyOpenDialogListeners()
}

export function unregisterOpenDialog(dialog: HTMLDialogElement) {
  const existingIndex = openDialogStack.indexOf(dialog)
  if (existingIndex !== -1) {
    openDialogStack.splice(existingIndex, 1)
    notifyOpenDialogListeners()
  }
}

export function isTopmostOpenDialog(dialog: HTMLDialogElement): boolean {
  const topmost = openDialogStack[openDialogStack.length - 1]
  return topmost === undefined || topmost === dialog
}

export function useHasOpenDialog(): boolean {
  return useSyncExternalStore(
    subscribeOpenDialogs,
    getHasOpenDialogSnapshot,
    () => false,
  )
}
