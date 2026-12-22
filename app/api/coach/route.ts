import { advise } from "@/skills/istanbul-job-search/engine/advise";
import {
  followUpMessage,
  friendMessage,
  gapNotes,
  interviewQuestions,
  localRoutes,
  reviewInterviewAnswer,
} from "@/skills/istanbul-job-search/engine/coach";
import type { Analysis, Answers } from "@/skills/istanbul-job-search/engine/types";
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
      roleTitle?: string;
      company?: string;
      posting?: string;
      analysis?: Analysis;
      answer?: string;
    };
    if (!body.answers || body.factsConfirmed !== true || !body.acceptedIds?.length) {
      return Response.json({ error: "Bu adım için önce bilgiler onaylanır ve iş kabul edilir." }, { status: 400 });
    }
    const advice = advise(body.cvText ?? "", body.answers);
    const roleTitle = body.roleTitle || "iş";
    return Response.json({
      routes: localRoutes(body.answers.district),
      friendMessage: friendMessage(advice.facts, roleTitle),
      followUp: followUpMessage(body.company || "", roleTitle),
      interview: interviewQuestions(body.posting || "", body.answers),
      gaps: body.analysis ? gapNotes(body.analysis) : [],
      answerReview: body.answer ? reviewInterviewAnswer(body.answer, body.cvText ?? "", body.answers) : null,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Hazırlık yapılamadı.";
    return Response.json({ error: message }, { status: 400 });
  }
}
