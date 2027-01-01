import { KasamilaException, validateAvatarIds } from "./contract.js";

export const ATTRIBUTE_ENABLED = "kasamila.enabled";
export const ATTRIBUTE_AVATAR_ID = "kasamila.avatar_id";
export const ATTRIBUTE_TEMPLATE_CODE = "kasamila.template_code";
export const ATTRIBUTE_RENDER = "kasamila.render";

/**
 * Node Agents helper. Kasamila renders in the browser, so this session
 * advertises participant attributes and leaves agent audio published.
 */
export class AvatarSession {
  constructor({
    avatarId = process.env.KASAMILA_AVATAR_ID,
    templateCode = process.env.KASAMILA_TEMPLATE_CODE || "001",
  } = {}) {
    validateAvatarIds(avatarId, templateCode);
    this.avatarId = avatarId;
    this.templateCode = templateCode;
    this.provider = "kasamila";
    this._room = null;
    this._started = false;
  }

  get avatarIdentity() {
    return this._room?.localParticipant?.identity || "";
  }

  participantAttributes() {
    return {
      [ATTRIBUTE_ENABLED]: "1",
      [ATTRIBUTE_AVATAR_ID]: this.avatarId,
      [ATTRIBUTE_TEMPLATE_CODE]: this.templateCode,
      [ATTRIBUTE_RENDER]: "browser",
    };
  }

  async start(_agentSession, room) {
    if (this._started || !room?.localParticipant?.setAttributes) {
      throw new KasamilaException("Connect the agent before starting a fresh avatar");
    }
    await room.localParticipant.setAttributes(this.participantAttributes());
    this._room = room;
    this._started = true;
  }

  async waitForJoin() {
    if (!this._started) {
      throw new KasamilaException("AvatarSession.start must be called before waitForJoin");
    }
  }

  async aclose() {
    const participant = this._room?.localParticipant;
    this._room = null;
    this._started = false;
    if (participant?.setAttributes) {
      const cleared = Object.fromEntries(Object.keys(this.participantAttributes()).map((key) => [key, ""]));
      await participant.setAttributes(cleared);
    }
  }
}
