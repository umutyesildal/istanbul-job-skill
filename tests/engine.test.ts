import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { advise } from "../skills/istanbul-job-search/engine/advise";
import { analyzePosting } from "../skills/istanbul-job-search/engine/analyze";
import { isIstanbulLocation, parseJobCards, titleMatches } from "../skills/istanbul-job-search/engine/linkedin";
import { titleFits } from "../skills/istanbul-job-search/engine/search";
import { followUpMessage, friendMessage, interviewQuestions, localRoutes, reviewInterviewAnswer } from "../skills/istanbul-job-search/engine/coach";
import { searchAccepted } from "../skills/istanbul-job-search/engine/search";
import type { Answers } from "../skills/istanbul-job-search/engine/types";

const answers: Answers = {
  district: "Esenyurt",
  side: "avrupa",
  reachableDistricts: "Esenyurt, Beylikdüzü",
  shifts: "Gündüz",
  partTime: "",
  licenses: "",
  certificates: "Forklift belgesi",
  languages: "Türkçe",
  salaryFloor: "30000",
  constraints: "",
  targetHint: "Depo işi arıyorum",
};

const cv = "2022-2024 Esenyurt depo\nForklift kullandım, belgem var.";

test("öneri, kabulden önce arama başlatmaz ve kanıt gösterir", () => {
  const advice = advise(cv, answers);
  assert.equal(advice.suggestions[0]?.id, "depo");
  assert.match(advice.suggestions[0]?.evidence.join(" ") ?? "", /depo|Forklift/i);
  assert.equal(advice.suggestions.some((item) => item.id === "hemsire"), false);
});

test("onay ve kabul yoksa arama reddedilir", async () => {
  await assert.rejects(
    () => searchAccepted({ cvText: cv, answers, factsConfirmed: false, acceptedIds: ["depo"] }),
    /onayı alınır/,
  );
  await assert.rejects(
    () => searchAccepted({ cvText: cv, answers, factsConfirmed: true, acceptedIds: [] }),
    /Kabul olmadan arama yapılmaz/,
  );
});

test("LinkedIn kartı okunur, başlık süzgeci alakasız ilanı ayırır", () => {
  const html = readFileSync(new URL("./fixtures/linkedin-card.html", import.meta.url), "utf8");
  const cards = parseJobCards(html, "depo");
  assert.equal(cards.length, 2);
  assert.equal(cards[0]?.title, "Warehouse Operator");
  assert.equal(cards[0]?.location, "Tuzla");
  assert.equal(cards[0]?.url, "https://tr.linkedin.com/jobs/view/warehouse-operator-4499016500");
  assert.equal(titleMatches(cards[0]!.title, ["depo", "warehouse"]), true);
  assert.equal(titleMatches(cards[1]!.title, ["depo", "warehouse"]), false);
  assert.equal(isIstanbulLocation("Tuzla"), true);
  assert.equal(isIstanbulLocation("Ankara"), false);
});

test("ilan kontrolü alıntı yapar ve ücret isteyen ilanda durur", () => {
  const posting = [
    "Depo elemanı, Esenyurt.",
    "Maaş görüşmede.",
    "Forklift belgesi şarttır.",
    "Başvuru için 500 TL kapora yatırın.",
  ].join("\n");
  const analysis = analyzePosting(posting, answers, cv);
  assert.equal(analysis.rows.some((row) => row.status === "dur"), true);
  assert.match(analysis.rows.find((row) => row.topic === "Belge")?.quote ?? "", /Forklift/);
  assert.match(analysis.summary, /durulması/);
});

test("kapora rakamı maaş sayılmaz, ilçedeki iş yeri alıntılanır", () => {
  const fee = analyzePosting("Depo elemanı. Başvuru için 500 TL kapora yatırın.", answers, cv);
  assert.equal(fee.rows.find((row) => row.topic === "Maaş")?.quote, "İlan bu konuda bir cümle yazmıyor.");
  const local = analyzePosting("Depo elemanı aranıyor. Esenyurt. Maaş görüşmede.", answers, cv);
  assert.match(local.rows.find((row) => row.topic === "Yer")?.quote ?? "", /Esenyurt/);
  const english = analyzePosting("Receive incoming goods and check for damage.", answers, cv);
  assert.equal(english.rows.find((row) => row.topic === "Maaş")?.quote, "İlan bu konuda bir cümle yazmıyor.");
});

test("tanıdık mesajı profilde olmayan belge eklemez, Esenyurt yolu ESBİM olur", () => {
  const advice = advise(cv, answers);
  const message = friendMessage(advice.facts, "Depo ve lojistik");
  assert.match(message, /Forklift belgesi/);
  assert.match(message, /gönderilmez/);
  assert.equal(localRoutes("Esenyurt")[0]?.name, "ESBİM Esenyurt");
  assert.match(reviewInterviewAnswer("SRC belgem var.", cv, answers), /SRC/);
  assert.match(followUpMessage("Depo A.Ş.", "Depo ve lojistik"), /gönderilmez/);
  assert.match(interviewQuestions("Gece vardiyası vardır. SRC belgesi zorunludur.", answers).join(" "), /vardiya|SRC/i);
});

test("vardiya cümlesi yaş veya cinsiyet sayılmaz", () => {
  const analysis = analyzePosting("Depo elemanı. Gündüz vardiyası. Maaş net 32000 TL.", answers, cv);
  assert.equal(analysis.rows.find((row) => row.topic === "Yaş veya cinsiyet"), undefined);
  const flagged = analyzePosting("Depo elemanı. 25-35 yaş arası bay personel.", answers, cv);
  assert.match(flagged.rows.find((row) => row.topic === "Yaş veya cinsiyet")?.quote ?? "", /25-35/);
});

test("gündüz ve diploma ilanda yazıyorsa kontrol satırı bunu alıntılar", () => {
  const day = analyzePosting("Depo elemanı. Esenyurt. Gündüz. Maaş net 32000 TL.", answers, cv);
  assert.match(day.rows.find((row) => row.topic === "Vardiya")?.quote ?? "", /Gündüz/);
  const nurseAnswers: Answers = {
    ...answers,
    district: "Ümraniye",
    certificates: "Hemşirelik diploması",
    targetHint: "Hemşirelik işi arıyorum",
  };
  const nurse = analyzePosting(
    "Hemşire aranıyor. Ümraniye. Vardiya. Hemşirelik diploması zorunlu. Maaş net 42000 TL.",
    nurseAnswers,
    "Hastanede hemşire olarak çalıştım. Hemşirelik diplomam var.",
  );
  assert.equal(nurse.rows.find((row) => row.topic === "Belge")?.status, "uygun");
  assert.match(nurse.rows.find((row) => row.topic === "Belge")?.quote ?? "", /diploma/i);
  const missing = analyzePosting("SRC belgesi zorunludur.", answers, cv);
  assert.equal(missing.rows.find((row) => row.topic === "Belge")?.status, "eksik");
});

test("yarı zamanlı saat cümlesi, iş adı cümlesinden önce alıntılanır", () => {
  const part: Answers = { ...answers, constraints: "Tam zamanlı çalışamam", partTime: "Hafta içi 13:00-18:00", shifts: "" };
  const analysis = analyzePosting("Yarı zamanlı kasiyer aranıyor. Bağcılar. Hafta içi öğleden sonra. Maaş görüşmede.", part, "Markette kasada çalıştım.");
  assert.match(analysis.rows.find((row) => row.topic === "Vardiya")?.quote ?? "", /öğleden sonra/);
  const full = analyzePosting("Kasiyer aranıyor. Tam zamanlı. Maaş net 32000 TL.", part, "Markette kasada çalıştım.");
  assert.equal(full.rows.find((row) => row.topic === "Vardiya")?.status, "eksik");
});

test("özel güvenlik süzgeci siber güvenlik ilanını ayırır", () => {
  const words = ["güvenlik", "guvenlik", "security", "koruma"];
  assert.equal(titleFits("Güvenlik Görevlisi", "guvenlik", words), true);
  assert.equal(titleFits("Security Officer", "guvenlik", words), true);
  assert.equal(titleFits("Senior Cyber Security Specialist", "guvenlik", words), false);
  assert.equal(titleFits("IT Security Specialist", "guvenlik", words), false);
});

test("özgeçmişte olmayan belge eksik sayılır", () => {
  const bare: Answers = { ...answers, certificates: "", targetHint: "Depo" };
  const analysis = analyzePosting("SRC belgesi ve psikoteknik zorunludur.", bare, "Market kasasında çalıştım.");
  assert.equal(analysis.rows.find((row) => row.topic === "Belge")?.status, "eksik");
});
