/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_BOT_NETWORK?: string
  readonly VITE_VAULT_ADDRESS?: string
  readonly VITE_ORACLE_ADDRESS?: string
  readonly VITE_ASSET_ADDRESS?: string
  readonly VITE_RISKY_ADDRESS?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
