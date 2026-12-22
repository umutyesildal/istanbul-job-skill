import type { Answers, Fact } from "./types";

export function draftCv(facts: Fact[], cvText: string): string {
  const lines = [
    "Özgeçmiş taslağı",
    "",
    "Bu metin yalnızca kişinin onayladığı bilgilere dayanır. Eksik satırı kişi doldurur.",
    "",
  ];
  for (const fact of facts) {
    if (fact.label === "Özgeçmiş") continue;
    lines.push(`${fact.label}: ${fact.value}`);
  }
  lines.push("", "Kişinin verdiği özgeçmiş:", cvText.trim() || "Özgeçmiş yapıştırılmadı.");
  lines.push("", "Profilde olmayan iş, belge veya yıl eklenmedi.");
  return lines.join("\n");
}

export function draftNote(roleTitle: string, facts: Fact[], company: string): string {
  const district = facts.find((fact) => fact.label === "İlçe")?.value;
  const certificates = facts.find((fact) => fact.label === "Belgeler")?.value;
  const licenses = facts.find((fact) => fact.label === "Ehliyet")?.value;
  const parts = [
    `Merhaba,`,
    "",
    `${company || "ilanınızdaki"} ${roleTitle} işi için yazıyorum.`,
  ];
  if (district) parts.push(`${district} ilçesinde oturuyorum.`);
  if (licenses) parts.push(`Ehliyet: ${licenses}.`);
  if (certificates) parts.push(`Belgelerim: ${certificates}.`);
  parts.push("", "Uygun görürseniz görüşmek isterim.", "", "Bu taslak gönderilmez. Kişi kendisi gönderir.");
  return parts.join("\n");
}

export function draftQuestions(answers: Answers): string[] {
  const questions = [
    "Maaş net mi, brüt mü?",
    "SGK işe giriş günü başlıyor mu?",
    "Deneme süresi kaç gün?",
  ];
  if (answers.district) questions.push(`İşyeri ${answers.district} için servis veya yol var mı?`);
  if (answers.constraints) questions.push("Vardiya saatleri ilanda yazdığı gibi mi?");
  return questions;
}
