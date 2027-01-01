export declare class KasamilaException extends Error {}

export declare class AvatarSession {
  constructor(options?: { avatarId?: string; templateCode?: string });
  readonly avatarId: string;
  readonly templateCode: string;
  readonly provider: string;
  readonly avatarIdentity: string;
  participantAttributes(): Record<string, string>;
  start(agentSession: unknown, room: unknown): Promise<void>;
  waitForJoin(): Promise<void>;
  aclose(): Promise<void>;
}

export declare class KasamilaAPI {
  constructor(options?: { apiKey?: string; apiBase?: string });
  listReleases(): Promise<unknown>;
  createSession(options: {origin: string; avatarId?: string; templateCode?: string; managedMedia?: boolean; resourceBaseUrl?: string; [name: string]: unknown}): Promise<Record<string, unknown>>;
  endSession(sessionToken: string, origin: string): Promise<void>;
}

export declare const ATTRIBUTE_ENABLED: string;
export declare const ATTRIBUTE_AVATAR_ID: string;
export declare const ATTRIBUTE_TEMPLATE_CODE: string;
export declare const ATTRIBUTE_RENDER: string;
