import type { PipecatClient, RTVIEvent } from "@pipecat-ai/client-js";

export interface Bootstrap {
  sessionId: string; sessionToken: string; apiBase: string; sdk: Record<string, unknown>;
  avatarId: string; templateCode: string; inputModes: string[]; managedMedia: boolean; resourceBaseUrl?: string;
}
export interface Options {
  element: HTMLElement;
  signal?: AbortSignal;
  fetchBootstrap?: () => Promise<Bootstrap>;
  onStatus?: (text: string) => void;
  onError?: (error: Error) => void;
  onClose?: () => void;
  transport?: "daily" | "webrtc"; client: PipecatClient; RTVIEvent: typeof RTVIEvent;
}
export interface Attachment {
  player: HTMLElement & {stop(): Promise<void>};
  clock: { state: "ready"; expires_at: string };
  close(): Promise<void>;
}
export function fetchKasamilaBootstrap(endpoint?: string, options?: {signal?: AbortSignal}): Promise<Bootstrap>;
export function attachPipecatAvatar(options: Options): Promise<Attachment>;
