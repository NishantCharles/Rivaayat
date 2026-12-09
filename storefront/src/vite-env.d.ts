/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the Rivaayat API, e.g. https://example.com/api/v1. See src/lib/config.ts. */
  readonly VITE_API_URL?: string;
  /** Public demo only: where the dashboard demo lives; shows the floating link to it. */
  readonly VITE_DASHBOARD_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
