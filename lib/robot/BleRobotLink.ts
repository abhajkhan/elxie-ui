import type { ProtocolClient } from "../ble/protocolClient";
import type { Profile, RobotLink } from "./RobotLink";

export class BleRobotLink implements RobotLink {
  constructor(private client: ProtocolClient) {}

  listProfiles() { return this.client.listProfiles(); }
  registerProfile(profile: Profile) { return this.client.registerProfile(profile); }

  onProfileChange(listener: () => void) {
    return this.client.onMessage(message => {
      if (message.type === "card_event" && message.payload.kind === "profile") listener();
      if (message.type === "robot_status" || (message.type === "profile_list" && !message.id)) listener();
    });
  }
}
