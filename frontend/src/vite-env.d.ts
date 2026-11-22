/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Injected at build time (Docker build arg APP_VERSION); absent in dev. */
  readonly VITE_APP_VERSION?: string
}
