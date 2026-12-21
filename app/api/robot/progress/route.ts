import { auth } from "@clerk/nextjs/server";
import { getDatabase } from "@/lib/mongodb";
import { handleMissionProgress, type ProgressFamily } from "@/lib/missionProgressApi";

async function handle(request: Request) {
  return handleMissionProgress(request, (await auth()).userId,
    async () => (await getDatabase()).collection<ProgressFamily>("families"));
}

export { handle as GET, handle as POST };
