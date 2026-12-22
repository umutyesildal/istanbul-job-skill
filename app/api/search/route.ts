import { searchAccepted } from "@/skills/istanbul-job-search/engine/search";
import type { Answers } from "@/skills/istanbul-job-search/engine/types";
import { readJson, refuseCrossSite } from "@/lib/request-guard";

export async function POST(request: Request) {
  const blocked = refuseCrossSite(request);
  if (blocked) return blocked;
  try {
    const body = (await readJson(request)) as {
      cvText?: string;
      answers?: Answers;
      factsConfirmed?: boolean;
      acceptedIds?: string[];
    };
    if (!body.answers || !Array.isArray(body.acceptedIds)) {
      return Response.json({ error: "Arama için onaylı iş listesi gerekli." }, { status: 400 });
    }
    const result = await searchAccepted({
      cvText: body.cvText ?? "",
      answers: body.answers,
      factsConfirmed: body.factsConfirmed === true,
      acceptedIds: body.acceptedIds.slice(0, 3),
    });
    return Response.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Arama yapılamadı.";
    return Response.json({ error: message }, { status: 400 });
  }
}
