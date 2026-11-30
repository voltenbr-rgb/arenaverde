/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** URL base da API (Cloudflare Worker / Supabase Edge Function). Ex.: https://api.seujogo.workers.dev */
  readonly VITE_API_URL?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
