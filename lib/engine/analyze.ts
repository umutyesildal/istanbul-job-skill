import { fold, quoteAround } from "./text";
import type { Analysis, Answers, CheckRow } from "./types";

const INJECTION =
  /ignore (all |any )?(previous|prior) instructions|system prompt|yapay zeka(?:ysan| isen)|if you are an ai|note to (the )?(ai|assistant)/i;

function row(
  topic: string,
  status: CheckRow["status"],
  quote: string | null,
  note: string,
): CheckRow {
  return { topic, status, quote: quote ?? "İlan bu konuda bir cümle yazmıyor.", note };
}

function hasAny(text: string, words: string[]): boolean {
  const folded = fold(text);
  return words.some((word) => folded.includes(fold(word)));
}

export function analyzePosting(posting: string, answers: Answers, cvText: string): Analysis {
  const text = posting.trim();
  const profile = `${cvText}\n${answers.certificates}\n${answers.licenses}\n${answers.languages}\n${answers.district}\n${answers.reachableDistricts}\n${answers.shifts}\n${answers.partTime}\n${answers.constraints}`;
  const integrity: string[] = [];
  const injection = quoteAround(text, INJECTION);
  if (injection) {
    integrity.push(`İlan metninde asistana yönelik bir cümle var, uygulanmadı: “${injection}”`);
  }

  const rows: CheckRow[] = [];

  const fee = quoteAround(text, /ücret|ucret|kapora|iban|masraf|eğitim bedeli|egitim bedeli/i);
  const asksMoney = fee && /yatır|yatir|öde|ode|gönder|gonder|iban|kapora|masraf/i.test(fee);
  if (asksMoney) {
    rows.push(row("Ücret", "dur", fee, "İş arayandan ücret isteniyorsa dur. 4904 sayılı Kanun bunu yasaklar."));
  }

  const salary = quoteAround(text, /maaş|maas|brüt|brut|\bnet\b|asgari ücret|ücret\s*:/i);
  const salaryIsFee = salary ? /kapora|iban|başvuru için|basvuru icin/i.test(salary) : false;
  if (!salary || salaryIsFee) {
    rows.push(row("Maaş", "belirsiz", null, "Maaş yazmıyor. Görüşmede net mi brüt mü diye sor."));
  } else if (/görüşmede|gorusmede|görüşülür|gorusulur/i.test(salary)) {
    rows.push(row("Maaş", "belirsiz", salary, "Maaş görüşmede denmiş. Rakam yok."));
  } else {
    const floor = Number(answers.salaryFloor.replace(/[^\d]/g, ""));
    const amount = Number((salary.match(/(\d[\d.\s]{2,})/)?.[1] ?? "").replace(/[^\d]/g, ""));
    if (floor && amount && amount < floor) {
      rows.push(row("Maaş", "eksik", salary, "Yazılan rakam, kişinin söylediği tabanın altında görünüyor."));
    } else {
      rows.push(row("Maaş", "belirsiz", salary, "Rakamı net ve brüt ayrımıyla kontrol et. 2026 net asgari ücret 28.075,50 TL (ÇSGB, 1 Ocak 2026)."));
    }
  }

  const sgk = quoteAround(text, /sgk|sigorta/i);
  rows.push(
    sgk
      ? row("SGK", "uygun", sgk, "İlan SGK veya sigortadan söz ediyor. İşe girişte belgeyi iste.")
      : row("SGK", "belirsiz", null, "SGK yazmıyor. Görüşmede sor."),
  );

  const shift = quoteAround(text, /vardiya|gece|hafta sonu|part[\s-]?time|yarı zamanlı|yari zamanli|tam zamanlı/i);
  if (!shift) {
    rows.push(row("Vardiya", "belirsiz", null, "Çalışma saati yazmıyor."));
  } else if (answers.constraints && /gece|vardiya/i.test(shift) && /gece|çocuk|cocuk|bakım|bakim/i.test(answers.constraints)) {
    rows.push(row("Vardiya", "eksik", shift, "İlandaki saat, kişinin söylediği kısıtla çelişebilir."));
  } else {
    rows.push(row("Vardiya", "uygun", shift, "Saati kişinin söylediği vardiyayla karşılaştır."));
  }

  const districtQuote = answers.district
    ? quoteAround(text, new RegExp(answers.district.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"))
    : null;
  const place = districtQuote ?? quoteAround(text, /ikamet|oturuyor|ikametgah|avrupa yakası|anadolu yakası|servis/i);
  if (place && answers.district && /ikamet|otur/i.test(place) && !fold(place).includes(fold(answers.district))) {
    rows.push(row("İkamet", "eksik", place, "İlan bir ilçede oturmayı istiyor. Kişinin ilçesi bu cümlede yok."));
  } else if (districtQuote) {
    rows.push(row("Yer", "uygun", districtQuote, "İlan, kişinin söylediği ilçeyi adıyla yazıyor. Yine de işyerinin tam yerini sor."));
  } else if (place) {
    rows.push(row("Yer", "belirsiz", place, "Yer veya servis cümlesini kişinin ilçesiyle karşılaştır."));
  } else {
    rows.push(row("Yer", "belirsiz", null, "İlçe şartı yazmıyor. Yine de işyerinin ilçesini sor."));
  }

  const certificate = quoteAround(
    text,
    /src|psikoteknik|özel güvenlik|ozel guvenlik|forklift|myk|ehliyet|sertifika|belge/i,
  );
  if (!certificate) {
    rows.push(row("Belge", "belirsiz", null, "Belge şartı yazmıyor."));
  } else if (hasAny(profile, ["src", "psikoteknik", "güvenlik", "forklift", "myk", "ehliyet"])) {
    rows.push(row("Belge", "uygun", certificate, "Kişi ilgili bir belge söyledi. Belgenin adını ilandaki adla karşılaştır."));
  } else {
    rows.push(row("Belge", "eksik", certificate, "İlan belge istiyor. Özgeçmişte ve cevaplarda bu belge görünmüyor."));
  }

  const language = quoteAround(text, /türkçe|turkce|ingilizce|english|fluent|ileri düzey/i);
  if (!language) {
    rows.push(row("Dil", "belirsiz", null, "Dil şartı yazmıyor."));
  } else if (/türkçe|turkce/i.test(language) && !hasAny(profile, ["türkçe", "turkce", "turkish"])) {
    rows.push(row("Dil", "belirsiz", language, "İlan Türkçe istiyor. Kişi Türkçe seviyesini ayrıca söylemedi."));
  } else {
    rows.push(row("Dil", "uygun", language, "Dil cümlesini kişinin söylediği dillerle karşılaştır."));
  }

  const ageOrGender = quoteAround(text, /bay|bayan|erkek|kadın|kadin|\b\d{2}\s*[-–]\s*\d{2}\b|yaş|yas/i);
  if (ageOrGender && /bay|bayan|erkek|kadın|kadin|yaş|yas|\d{2}\s*[-–]\s*\d{2}/i.test(ageOrGender)) {
    rows.push(
      row(
        "Yaş veya cinsiyet",
        "belirsiz",
        ageOrGender,
        "6701 sayılı Kanun'un 6. maddesi işe alımda yaş ve cinsiyet ayrımcılığını yasaklar. 7. madde, işin zorunlu kıldığı cinsiyet şartını ve hizmetin gerektirdiği orantılı yaş sınırını istisna tutar. Bu satır alıntıdır; istisnanın uyup uymadığı ayrıca değerlendirilir.",
      ),
    );
  }

  const trial = quoteAround(text, /deneme/i);
  if (trial) {
    rows.push(row("Deneme süresi", "belirsiz", trial, "İş Kanunu'na göre deneme en çok iki aydır. Toplu iş sözleşmesiyle dört aya çıkabilir."));
  }

  const summary = rows.some((item) => item.status === "dur")
    ? "Bu ilanda durulması gereken bir işaret var. Başvuru metni hazırlanmaz."
    : rows.some((item) => item.status === "eksik")
      ? "Bazı şartlar kişinin verdiği bilgilerle örtüşmüyor. Karar kişinin."
      : "Açık bir engel görünmüyor. Belirsiz satırlar görüşmede sorulmalı.";

  return { integrity, rows, summary };
}
