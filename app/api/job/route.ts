import { analyzePosting } from "@/skills/istanbul-job-search/engine/analyze";
import { fetchJobDetail, LinkedInBlockedError } from "@/skills/istanbul-job-search/engine/linkedin";
import type { Answers } from "@/skills/istanbul-job-search/engine/types";
import { readJson, refuseCrossSite } from "@/lib/request-guard";

export async function POST(request: Request) {
  const blocked = refuseCrossSite(request);
  if (blocked) return blocked;
  try {
    const body = (await readJson(request)) as {
      jobId?: string;
      posting?: string;
      cvText?: string;
      answers?: Answers;
      factsConfirmed?: boolean;
    };
    if (!body.answers || body.factsConfirmed !== true) {
      return Response.json({ error: "İlan kontrolünden önce bilgiler onaylanmalı." }, { status: 400 });
    }
    let posting = (body.posting ?? "").trim();
    let detail = null;
    if (!posting && body.jobId) {
      detail = await fetchJobDetail(body.jobId);
      posting = [detail.title, detail.company, detail.location, detail.description].filter(Boolean).join("\n");
    }
    if (!posting) return Response.json({ error: "İlan metni veya ilan numarası gerekli." }, { status: 400 });
    return Response.json({
      detail,
      posting,
      analysis: analyzePosting(posting, body.answers, body.cvText ?? ""),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "İlan okunamadı.";
    const status = error instanceof LinkedInBlockedError ? 502 : 400;
    return Response.json({ error: message }, { status });
  }
}
