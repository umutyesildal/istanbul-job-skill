import { advise } from "@/skills/istanbul-job-search/engine/advise";
import { draftCv, draftNote, draftQuestions } from "@/skills/istanbul-job-search/engine/draft";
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
      roleTitle?: string;
      company?: string;
    };
    if (!body.answers || body.factsConfirmed !== true) {
      return Response.json({ error: "Taslak için bilgiler onaylanmalı." }, { status: 400 });
    }
    const advice = advise(body.cvText ?? "", body.answers);
    return Response.json({
      cv: draftCv(advice.facts, body.cvText ?? ""),
      note: draftNote(body.roleTitle || "iş", advice.facts, body.company || ""),
      questions: draftQuestions(body.answers),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Taslak yazılamadı.";
    return Response.json({ error: message }, { status: 400 });
  }
}
