import type { Room, RoomEvent, ParticipantKind, RemoteParticipant, RemoteTrack } from "livekit-client";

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
  room: Room; RoomEvent: typeof RoomEvent; ParticipantKind?: typeof ParticipantKind; agentIdentity?: string;
}
export interface Attachment {
  player: HTMLElement & {stop(): Promise<void>};
  clock: { state: "ready"; expires_at: string };
  close(): Promise<void>;
}
export function fetchKasamilaBootstrap(endpoint?: string, options?: {signal?: AbortSignal}): Promise<Bootstrap>;
export function attachKasamilaAvatar(options: Options): Promise<Attachment>;
export function findKasamilaAgent(room: Room, options?: {agentIdentity?: string; ParticipantKind?: typeof ParticipantKind; avatarId?: string; templateCode?: string}): RemoteParticipant | null;
export function agentAudioTrack(participant: RemoteParticipant | null): RemoteTrack | null;
export const KASAMILA_ATTRIBUTE_ENABLED: "kasamila.enabled";
export const KASAMILA_ATTRIBUTE_RENDER: "kasamila.render";
