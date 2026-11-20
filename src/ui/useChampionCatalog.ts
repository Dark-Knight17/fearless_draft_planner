import { useEffect, useState } from 'react'
import type { CatalogError, CatalogResult } from '../data/championCatalog'
import { loadChampionCatalog } from '../data/championCatalog'
import type { Champion } from '../data/championParser'

export type CatalogLoadState =
  | { status: 'loading' }
  | { status: 'ready'; champions: Champion[] }
  | { status: 'error'; error: CatalogError; message: string }

let inFlightCatalogRequest: Promise<CatalogResult<Champion[]>> | null = null

function requestChampionCatalog(): Promise<CatalogResult<Champion[]>> {
  if (inFlightCatalogRequest === null) {
    inFlightCatalogRequest = loadChampionCatalog().finally(() => {
      inFlightCatalogRequest = null
    })
  }

  return inFlightCatalogRequest
}

function formatCatalogError(error: CatalogError): string {
  switch (error.code) {
    case 'NetworkFailed':
      return 'Could not load the champion catalog. Check your internet connection and reload the page.'
    case 'InvalidResponse':
      return 'Received an invalid champion catalog response from Data Dragon.'
  }
}

export function useChampionCatalog(): CatalogLoadState {
  const [state, setState] = useState<CatalogLoadState>({ status: 'loading' })

  useEffect(() => {
    let ignore = false

    void requestChampionCatalog().then((result) => {
      if (ignore) return

      if (result.ok) {
        setState({ status: 'ready', champions: result.value })
      } else {
        setState({
          status: 'error',
          error: result.error,
          message: formatCatalogError(result.error),
        })
      }
    })

    return () => {
      ignore = true
    }
  }, [])

  return state
}
