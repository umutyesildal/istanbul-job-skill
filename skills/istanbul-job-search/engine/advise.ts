import { ROLE_RULES } from "./roles";
import { fold, linesOf } from "./text";
import type { Advice, Answers, Fact, Suggestion } from "./types";

function evidenceFor(text: string, keywords: string[]): string[] {
  const found: string[] = [];
  for (const line of linesOf(text)) {
    const folded = fold(line);
    if (keywords.some((keyword) => folded.includes(fold(keyword)))) {
      found.push(line.slice(0, 220));
    }
  }
  return found.slice(0, 3);
}

function fact(label: string, value: string, evidence: string): Fact | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  return { label, value: trimmed, evidence };
}

export function advise(cvText: string, answers: Answers): Advice {
  const cv = cvText.trim();
  const spoken = [cv, answers.targetHint, answers.certificates, answers.licenses, answers.languages]
    .filter(Boolean)
    .join("\n");

  const facts = [
    fact("İlçe", answers.district, "Kişinin kendi cevabı"),
    fact(
      "Yaka",
      answers.side === "avrupa" ? "Avrupa" : answers.side === "anadolu" ? "Anadolu" : "Fark etmez",
      "Kişinin kendi cevabı",
    ),
    fact("Gidilebilecek ilçeler", answers.reachableDistricts, "Kişinin kendi cevabı"),
    fact("Vardiya", answers.shifts, "Kişinin kendi cevabı"),
    fact("Yarı zamanlı saat", answers.partTime, "Kişinin kendi cevabı"),
    fact("Ehliyet", answers.licenses, "Kişinin kendi cevabı"),
    fact("Belgeler", answers.certificates, "Kişinin kendi cevabı"),
    fact("Diller", answers.languages, "Kişinin kendi cevabı"),
    fact("Maaş tabanı", answers.salaryFloor, "Kişinin kendi cevabı"),
    fact("Kısıtlar", answers.constraints, "Kişinin kendi cevabı"),
    fact("Aradığı iş", answers.targetHint, "Kişinin kendi cevabı"),
  ].filter((item): item is Fact => item !== null);

  if (cv) {
    const lines = linesOf(cv);
    facts.push({
      label: "Özgeçmiş",
      value: `${lines.length} satır okundu`,
      evidence: lines.join(" "),
    });
  }

  const suggestions: Suggestion[] = [];
  for (const role of ROLE_RULES) {
    const evidence = evidenceFor(spoken, role.keywords);
    if (!evidence.length) continue;
    suggestions.push({
      id: role.id,
      title: role.title,
      why: "Bu iş, özgeçmişte veya kişinin kendi cümlesinde geçen bir işle örtüşüyor.",
      evidence,
      searchQueries: role.searchQueries,
      titleWords: role.titleWords,
    });
  }

  const unknowns: string[] = [];
  if (!cv) unknowns.push("Özgeçmiş henüz yok. Arama önerisi yalnızca kişinin söylediklerine dayanır.");
  if (!answers.district.trim()) unknowns.push("İlçe söylenmedi. Yol ve vardiya kontrolü eksik kalır.");
  if (!answers.certificates.trim()) unknowns.push("Belge söylenmedi. İlanda belge istenirse bu eksik olarak işaretlenir.");
  if (!answers.shifts.trim() && !answers.partTime.trim()) {
    unknowns.push("Vardiya veya yarı zamanlı saat söylenmedi.");
  }

  const questions: string[] = [];
  if (!answers.district.trim()) questions.push("Hangi ilçede oturuyorsun?");
  if (!cv) questions.push("Özgeçmişini yapıştırır mısın? Yoksa son işini birkaç cümleyle anlat.");
  if (!suggestions.length) {
    questions.push("Hangi işi arıyorsun? Depo, güvenlik, şoförlük, hemşirelik, kasa, ofis gibi söylemen yeterli.");
  }

  return { facts, unknowns, suggestions, questions };
}

export function acceptedRoles(advice: Advice, acceptedIds: string[]): Suggestion[] {
  const allowed = new Set(acceptedIds);
  return advice.suggestions.filter((suggestion) => allowed.has(suggestion.id));
}
