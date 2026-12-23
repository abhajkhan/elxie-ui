import type { FixtureSource } from "./snapshot";

export const mockRobotId = "fictional-profile-robot";
const updateKey = "elxie_mock_profile_robot_changed_v1";

export function updateMockRobot(storage: Pick<Storage, "setItem">) {
  storage.setItem(updateKey, "yes");
}

export function mockSource(storage: Pick<Storage, "getItem">, interrupt: boolean): FixtureSource {
  const updated = storage.getItem(updateKey) === "yes";
  const cursor = { robotId: mockRobotId, generation: "1", revision: updated ? "9007199254740994" : "9007199254740993" };
  const profiles = [
    { id: "mock-maya", name: "Maya", stars: updated ? 2 : 1, petScore: 17 },
    { id: "mock-arun", name: "Arun", stars: 3, petScore: 63 },
  ];
  let session: { id: string; pagesRead: number } | undefined;

  return {
    robotId: mockRobotId,
    async begin() {
      session = { id: crypto.randomUUID(), pagesRead: 0 };
      return { ...cursor, transferId: session.id, pageCount: profiles.length, activeProfileId: profiles[0].id };
    },
    async readPage(transferId, index) {
      if (!session || session.id !== transferId || index !== session.pagesRead || !profiles[index]) {
        throw new Error("The mock sync session expired.");
      }
      if (interrupt && index === 1) {
        session = undefined;
        throw new Error("Simulated disconnect after the first page.");
      }
      session.pagesRead++;
      return { ...cursor, transferId, index, profile: profiles[index] };
    },
    async acknowledgeReceipt(transferId) {
      if (!session || session.id !== transferId || session.pagesRead !== profiles.length) {
        throw new Error("The mock session ended before receipt could be confirmed.");
      }
      session = undefined;
    },
  };
}
