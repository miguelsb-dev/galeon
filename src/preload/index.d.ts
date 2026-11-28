import type { GaleonApi } from '../shared/types'

declare global {
  interface Window {
    galeon: GaleonApi
  }
}

export {}
