import type { Profile, RobotLink } from "../RobotLink";
import { SimRobot } from "./SimRobot";

export class SimRobotLink implements RobotLink {
  private listeners = new Set<() => void>();

  constructor(private robot: SimRobot) {}

  async listProfiles() { return this.robot.list(); }
  async registerProfile(profile: Profile) { return this.robot.register(profile); }

  onProfileChange(listener: () => void) {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  insert(cardId: string) {
    this.robot.insert(cardId);
    this.listeners.forEach(listener => listener());
  }

  restart() {
    this.robot.restart();
    this.listeners.forEach(listener => listener());
  }
}
