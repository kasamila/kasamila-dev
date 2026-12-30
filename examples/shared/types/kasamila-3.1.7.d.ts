/** Public playback and full-head controls for the 3.1.7 browser entry. */
export type SpeechModel = 'flash' | 'pro'
export type VoiceStyle = 'C' | 'M' | 'J'
export type Emotion = 'Neutral' | 'Amazement' | 'Anger' | 'Cheekiness' | 'Disgust'
  | 'Fear' | 'Grief' | 'Joy' | 'Out-of-breath' | 'Pain' | 'Sadness'

export interface Controls {
  style: VoiceStyle
  emotion: Emotion
  /** Finite value in [0, 1]. */
  strength: number
}
export interface PublicPose {
  id: string
  frames: number
  duration: number
  range_deg: number[]
  motion: 'nod' | 'turn' | 'tilt'
  sha256: string
}
export type Vector = [number, number, number]
export interface PoseTrack {
  format: 'gnm-relative-input-1'
  units: ['radians', 'metres', 'seconds']
  /** Start at zero and increase strictly. Supply one sample per timestamp. */
  seconds: number[]
  rotations: [Vector, Vector][] | [Vector, Vector, Vector, Vector][]
  translation: Vector[]
}
export interface Clock {
  state: 'ready'
  started_at: string
  expires_at: string
  duration_seconds: number
}
export interface Playback {
  frames?: number
  generatedFrames?: number
  skippedFrames?: number
  rebufferCount?: number
  wallFPS?: number
  cancelled?: boolean
  health?: Record<string, unknown>
}
export interface CreateOptions {
  element: Element
  /** Short-lived session token issued by the application server. */
  sessionToken: string
  /** Verified family directory with trailing slash. */
  resourceBaseUrl: string
  width?: string
  height?: string
  v8Controls?: Partial<Controls>
  v8Model?: SpeechModel
  v8Preload?: 'poster' | 'speech'
  audioContext?: AudioContext
  onV8Loading?: (info: {
    state: string
    stage?: string
    style?: VoiceStyle
    transferSequence?: number
    [field: string]: unknown
  }) => void
  onV8ClockStarted?: (clock: Clock) => void
  onV8SpeechReady?: (info: unknown) => void
}

export interface FullHeadAvatar extends HTMLElement {
  readonly v8Model: SpeechModel
  readonly outputMode: 'original' | 'transparent'
  prepareSpeech(): Promise<Clock>
  setAudioFile(file: File | Blob | string): Promise<Playback>
  setAudioUrl(url: string): Promise<Playback>
  setPcmStream(stream: ReadableStream<Float32Array>, options?: {
    sampleRate?: number
    playback?: boolean
    mode?: 'tts_stream' | 'pcm_stream'
  }): Promise<Playback>
  setMediaStreamTrack(track: MediaStreamTrack): Promise<unknown>
  captureStream(frameRate?: number): MediaStream
  setStyle(style: VoiceStyle): Promise<Controls>
  setEmotion(emotion: Emotion, strength?: number): Promise<Controls>
  getMouthConfiguration(): Controls
  setV8Model(model: SpeechModel): Promise<unknown>
  setV8Backend(options?: {backend?: 'auto' | 'webgpu' | 'wasm'}): Promise<unknown>
  setV85Eyes(mode: 'a2f' | 'template', blink?: 'auto' | 'native'): Promise<unknown>
  listV85Poses(): Promise<PublicPose[]>
  setV85PublicPose(id?: string | null): Promise<unknown>
  setV85Pose(track?: PoseTrack | null): Promise<unknown>
  stop(): Promise<unknown> | void
  destroy(): Promise<void>
}

export interface KasamilaStatic {
  readonly version: string
  create(options: CreateOptions): Promise<FullHeadAvatar>
}
