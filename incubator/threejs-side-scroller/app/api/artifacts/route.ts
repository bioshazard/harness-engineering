import { listArtifacts } from "../../../lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return Response.json({ artifacts: await listArtifacts() });
  } catch (error) {
    console.error("saved object listing failed", error);
    return Response.json(
      { error: "Saved objects are unavailable." },
      { status: 500 },
    );
  }
}
