export interface SnackbarAction {
  label: string
  onAction: () => void
}

export interface SnackbarMessage {
  id: number
  message: string
  action?: SnackbarAction
}

export type SnackbarState = SnackbarMessage | null

export type SnackbarReducerAction =
  | { type: 'show'; payload: SnackbarMessage }
  | { type: 'dismiss'; id: number }
  | { type: 'clear' }

export function snackbarReducer(
  state: SnackbarState,
  action: SnackbarReducerAction,
): SnackbarState {
  switch (action.type) {
    case 'show':
      return action.payload
    case 'dismiss':
      return state !== null && state.id === action.id ? null : state
    case 'clear':
      return null
  }
}
