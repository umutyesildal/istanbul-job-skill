import { fold, quoteAround } from "./text";
import type { Analysis, Answers, Fact } from "./types";
import type { SearchLink } from "./links";

export type TrackStatus = "bakildi" | "kisi-basvurdu" | "donus" | "gorusme" | "sessiz";

export const TRACK_LABELS: Record<TrackStatus, string> = {
  bakildi: "İlana bakıldı",
  "kisi-basvurdu": "Kişi kendisi başvurdu",
  donus: "Dönüş geldi",
  gorusme: "Görüşme var",
  sessiz: "Dönüş yok",
};

export function localRoutes(district: string): SearchLink[] {
  const routes: SearchLink[] = [
    {
      name: "İŞKUR",
      url: "https://esube.iskur.gov.tr/",
      note: "Kendi girişinle bak. Bu araç hesap açmaz ve başvuru göndermez.",
    },
    {
      name: "İşin Olsun",
      url: "https://isinolsun.com/",
      note: "Siteyi kendin aç. Beğendiğin ilanı buraya yapıştır.",
    },
  ];
  const folded = fold(district);
  if (folded.includes("esenyurt")) {
    routes.unshift({
      name: "ESBİM Esenyurt",
      url: "https://esbim.esenyurt.bel.tr/",
      note: "Esenyurt Belediyesi iş arayanla işvereni buluşturuyor. Kayıt ve başvuru sana ait. Telefon: 444 0 411.",
    });
  }
  if (folded.includes("kadikoy")) {
    routes.unshift({
      name: "Kadıköy Kariyer",
      url: "https://kariyer.kadikoy.bel.tr/",
      note: "Kayıt olup özgeçmişini kendin oluşturursun. Uygun iş çıkınca belediye seninle iletişime geçer.",
    });
  }
  return routes;
}

export function friendMessage(facts: Fact[], roleTitle: string): string {
  const district = facts.find((fact) => fact.label === "İlçe")?.value;
  const certificates = facts.find((fact) => fact.label === "Belgeler")?.value;
  const lines = [
    "Merhaba,",
    "",
    `${roleTitle} işi arıyorum.`,
  ];
  if (district) lines.push(`${district} tarafında çalışabilirim.`);
  if (certificates) lines.push(`Belgelerim: ${certificates}.`);
  lines.push("", "Duyduğun bir iş olursa haber verir misin?", "", "Bu taslak gönderilmez. Mesajı kişi kendisi gönderir.");
  return lines.join("\n");
}

export function followUpMessage(company: string, roleTitle: string): string {
  return [
    "Merhaba,",
    "",
    `${company || "Firmanızdaki"} ${roleTitle} başvurusu için yazıyorum.`,
    "Başvurumun durumunu öğrenebilir miyim?",
    "",
    "Bu taslak gönderilmez. Kişi kendisi gönderir.",
  ].join("\n");
}

export function interviewQuestions(posting: string, answers: Answers): string[] {
  const questions = [
    "Bu işte bir günün nasıl geçiyor, kısaca anlat.",
    "Özgeçmişinde yazan işlerden birini, abartmadan anlat.",
  ];
  const shift = quoteAround(posting, /vardiya|gece|hafta sonu|yarı zamanlı|yari zamanli/i);
  if (shift) questions.push(`İlanda şu cümle var: “${shift}” Bu saatte çalışabilir misin?`);
  const certificate = quoteAround(posting, /src|psikoteknik|forklift|ehliyet|belge|sertifika|özel güvenlik|ozel guvenlik/i);
  if (certificate) questions.push(`İlanda şu belge isteniyor: “${certificate}” Belgen yanında mı?`);
  if (answers.salaryFloor) questions.push("Maaş beklentin nedir? Tabanını söylemeden önce net mi brüt mü diye sor.");
  questions.push("İşe ne zaman başlayabilirsin?");
  return questions;
}

export function gapNotes(analysis: Analysis): string[] {
  return analysis.rows
    .filter((row) => row.status === "eksik")
    .map((row) => `${row.topic}: ${row.note} İlandaki cümle: “${row.quote}”`);
}

export function reviewInterviewAnswer(answer: string, cvText: string, answers: Answers): string {
  const text = answer.trim();
  if (!text) return "Cevap boş. Özgeçmişinde olan bir işi kendi cümlenle anlat.";
  const profile = fold(`${cvText}\n${answers.certificates}\n${answers.licenses}\n${answers.district}`);
  const claims = ["forklift", "SRC", "hemşire", "ehliyet", "özel güvenlik"];
  const invented = claims.filter((claim) => fold(text).includes(fold(claim)) && !profile.includes(fold(claim)));
  if (invented.length) {
    return `Cevapta profilde olmayan bir şey var: ${invented.join(", ")}. Bunu çıkar.`;
  }
  return "Cevap profilde olmayan bir belge eklemiyor. Yine de yalnızca yaşadığın işi anlat.";
}
