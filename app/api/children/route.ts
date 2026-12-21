import { auth } from "@clerk/nextjs/server";
import { getDatabase } from "@/lib/mongodb";
import { handleChildrenRequest, type FamilyRecord } from "@/lib/childrenApi";

async function handle(request: Request) {
  return handleChildrenRequest(request, (await auth()).userId,
    async () => (await getDatabase()).collection<FamilyRecord>("families"));
}

export { handle as GET, handle as POST, handle as PATCH };
