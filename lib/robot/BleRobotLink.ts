import type { ProtocolClient } from "../ble/protocolClient";
import type { Profile, RobotLink } from "./RobotLink";

export class BleRobotLink implements RobotLink {
  constructor(private client: ProtocolClient) {}

  async listProfiles() {
    const state = await this.client.listProfiles();
    const validCardId = (id: unknown) => typeof id === "string" && id.length > 0;
    if (!state || !Array.isArray(state.profiles) ||
        !state.profiles.every(p => p && validCardId(p.cardId) && Number.isInteger(p.slot)) ||
        (state.activeCardId !== null && !validCardId(state.activeCardId)) ||
        !["inserted", "restored", "default"].includes(state.activeCardSource)) {
      throw new Error("ELXIE returned an invalid profile list.");
    }
    return state;
  }
  registerProfile(profile: Profile) { return this.client.registerProfile(profile); }

  onProfileChange(listener: () => void) {
    return this.client.onMessage(message => {
      if (message.type === "card_event" && message.payload.kind === "profile") listener();
      if (message.type === "robot_status" || (message.type === "profile_list" && !message.id)) listener();
    });
  }
}
