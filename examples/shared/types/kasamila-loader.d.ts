/** Type declarations for bootstrap contract 1 with a 3.1.7 full-head session. */
import type { KasamilaStatic } from './kasamila-3.1.7'

/** Pass the sdk object returned with the authorized session. */
export interface KasamilaSdkContract {
  version: string
  protocol: 'kasamila-runtime-v1'
  entry_sha256: string
  loader_url: string
}

export declare function loadKasamila(
  sdk: KasamilaSdkContract,
  apiBase?: string
): Promise<KasamilaStatic>
