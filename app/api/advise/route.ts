import { advise } from "@/skills/istanbul-job-search/engine/advise";
import type { Answers } from "@/skills/istanbul-job-search/engine/types";
import { readJson, refuseCrossSite } from "@/lib/request-guard";

export async function POST(request: Request) {
  const blocked = refuseCrossSite(request);
  if (blocked) return blocked;
  try {
    const body = (await readJson(request)) as { cvText?: string; answers?: Answers };
    if (!body.answers) return Response.json({ error: "Cevaplar eksik." }, { status: 400 });
    return Response.json(advise(body.cvText ?? "", body.answers));
  } catch (error) {
    const message = error instanceof Error ? error.message : "Öneri hazırlanamadı.";
    return Response.json({ error: message }, { status: 400 });
  }
}
