import { getDatabase } from "@/lib/mongodb";
import type { FamilyRecord } from "@/lib/childrenApi";
import { handleRobotPairing } from "@/lib/robotPairing";

// Authorized by ELXIE_PAIRING_SERVICE_TOKEN, not by a Clerk session (see proxy.ts).
export async function POST(request: Request) {
  return handleRobotPairing(request, process.env.ELXIE_PAIRING_SERVICE_TOKEN,
    async () => (await getDatabase()).collection<FamilyRecord>("families"));
}
