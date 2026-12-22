"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { TRACK_LABELS, type TrackStatus } from "@/skills/istanbul-job-search/engine/coach";
import type { Advice, Analysis, Answers, JobCard } from "@/skills/istanbul-job-search/engine/types";

const EMPTY: Answers = {
  district: "",
  side: "farketmez",
  reachableDistricts: "",
  shifts: "",
  partTime: "",
  licenses: "",
  certificates: "",
  languages: "",
  salaryFloor: "",
  constraints: "",
  targetHint: "",
};

const SAMPLE_CV = "2021-2024 Esenyurt'ta depoda çalıştım.\nForklift kullandım. Forklift belgem var.\nVardiyalı çalışmaya alışkınım.";

type Step = "konus" | "cv" | "onay" | "isler" | "ara" | "ilan";

type SearchPayload = {
  notice: string;
  jobs: JobCard[];
  dropped: number;
  links: { name: string; url: string; note: string }[];
  errors: string[];
};

const STEPS: { id: Step; label: string }[] = [
  { id: "konus", label: "Konuşma" },
  { id: "cv", label: "Özgeçmiş" },
  { id: "onay", label: "Onay" },
  { id: "isler", label: "Uygun işler" },
  { id: "ara", label: "Arama" },
  { id: "ilan", label: "İlan" },
];

type SavedSession = {
  step?: Step;
  answers?: Answers;
  cvText?: string;
  advice?: Advice;
  factsConfirmed?: boolean;
  acceptedIds?: string[];
  search?: SearchPayload;
  tracker?: { id: string; title: string; company: string; status: TrackStatus }[];
  posting?: string;
  analysis?: Analysis;
  draft?: { cv: string; note: string; questions: string[] };
  coach?: {
    routes: { name: string; url: string; note: string }[];
    friendMessage: string;
    followUp: string;
    interview: string[];
    gaps: string[];
    answerReview: string | null;
  };
  currentJob?: { id: string; title: string; company: string };
};

function readSaved(): SavedSession {
  try {
    const raw = localStorage.getItem("istanbul-job-search");
    return raw ? JSON.parse(raw) as SavedSession : {};
  } catch {
    localStorage.removeItem("istanbul-job-search");
    return {};
  }
}

function restoredStep(saved: SavedSession): Step {
  if (saved.step === "ilan" && saved.analysis && saved.factsConfirmed) return "ilan";
  if (saved.step === "ara" && saved.search) return "ara";
  if (saved.step === "isler" && saved.factsConfirmed && saved.advice) return "isler";
  if (saved.step === "onay" && saved.advice) return "onay";
  if (saved.step === "cv") return "cv";
  return "konus";
}

function subscribe() {
  return () => {};
}

async function post<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await response.json()) as T & { error?: string };
  if (!response.ok) throw new Error(data.error || "İstek tamamlanamadı.");
  return data;
}

export function SearchCoach() {
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  if (!ready) return <p className="px-4 py-8 text-sm text-muted-foreground">Kayıt okunuyor.</p>;
  return <SearchCoachReady saved={readSaved()} />;
}

function SearchCoachReady({ saved }: { saved: SavedSession }) {
  const [step, setStep] = useState<Step>(restoredStep(saved));
  const [answers, setAnswers] = useState<Answers>(saved.answers ?? EMPTY);
  const [cvText, setCvText] = useState(saved.cvText ?? "");
  const [advice, setAdvice] = useState<Advice | null>(saved.advice ?? null);
  const [factsConfirmed, setFactsConfirmed] = useState(saved.factsConfirmed === true);
  const [acceptedIds, setAcceptedIds] = useState<string[]>(saved.acceptedIds ?? []);
  const [search, setSearch] = useState<SearchPayload | null>(saved.search ?? null);
  const [posting, setPosting] = useState(saved.posting ?? "");
  const [analysis, setAnalysis] = useState<Analysis | null>(saved.analysis ?? null);
  const [draft, setDraft] = useState<{ cv: string; note: string; questions: string[] } | null>(saved.draft ?? null);
  const [coach, setCoach] = useState<SavedSession["coach"] | null>(saved.coach ?? null);
  const [interviewAnswer, setInterviewAnswer] = useState("");
  const [tracker, setTracker] = useState<{ id: string; title: string; company: string; status: TrackStatus }[]>(saved.tracker ?? []);
  const [currentJob, setCurrentJob] = useState<{ id: string; title: string; company: string } | null>(saved.currentJob ?? null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    localStorage.setItem(
      "istanbul-job-search",
      JSON.stringify({ step, answers, cvText, advice, factsConfirmed, acceptedIds, search, tracker, posting, analysis, draft, coach, currentJob }),
    );
  }, [step, answers, cvText, advice, factsConfirmed, acceptedIds, search, tracker, posting, analysis, draft, coach, currentJob]);

  const stepIndex = STEPS.findIndex((item) => item.id === step);

  function update<K extends keyof Answers>(key: K, value: Answers[K]) {
    setAnswers((current) => ({ ...current, [key]: value }));
    setFactsConfirmed(false);
    setAcceptedIds([]);
    setSearch(null);
    setCoach(null);
  }

  async function prepareAdvice() {
    setBusy(true);
    setError("");
    try {
      const next = await post<Advice>("/api/advise", { cvText, answers });
      setAdvice(next);
      setStep("onay");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Öneri alınamadı.");
    } finally {
      setBusy(false);
    }
  }

  async function runSearch() {
    setBusy(true);
    setError("");
    try {
      const next = await post<SearchPayload>("/api/search", {
        cvText,
        answers,
        factsConfirmed,
        acceptedIds,
      });
      setSearch(next);
      setStep("ara");
      const roleTitle = advice?.suggestions.filter((item) => acceptedIds.includes(item.id)).map((item) => item.title).join(", ") || "iş";
      const prepared = await post<NonNullable<typeof coach>>("/api/coach", {
        cvText,
        answers,
        factsConfirmed,
        acceptedIds,
        roleTitle,
      });
      setCoach(prepared);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Arama yapılamadı.");
    } finally {
      setBusy(false);
    }
  }

  async function checkPosting(jobId?: string) {
    setBusy(true);
    setError("");
    setDraft(null);
    setAnalysis(null);
    setCoach(null);
    setInterviewAnswer("");
    try {
      const next = await post<{ posting: string; analysis: Analysis; detail?: { title?: string; company?: string | null } | null }>("/api/job", {
        jobId,
        posting: jobId ? "" : posting,
        cvText,
        answers,
        factsConfirmed,
      });
      setPosting(next.posting);
      setAnalysis(next.analysis);
      setStep("ilan");
      const checked = {
        id: jobId || next.posting.slice(0, 40),
        title: next.detail?.title || shortTitle(next.posting) || acceptedTitles[0] || "İlan",
        company: next.detail?.company || "",
      };
      setCurrentJob(checked);
      remember(checked, "bakildi");
      if (!next.analysis.rows.some((row) => row.status === "dur")) {
        const prepared = await post<NonNullable<typeof coach>>("/api/coach", {
          cvText,
          answers,
          factsConfirmed,
          acceptedIds,
          roleTitle: next.detail?.title || roleFromPosting(next.posting) || acceptedTitles.join(", ") || "iş",
          company: next.detail?.company || "",
          posting: next.posting,
          analysis: next.analysis,
        });
        setCoach(prepared);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "İlan kontrol edilemedi.");
    } finally {
      setBusy(false);
    }
  }

  async function loadCoach(roleTitle: string, company: string, answer?: string) {
    setBusy(true);
    setError("");
    try {
      const next = await post<NonNullable<typeof coach>>("/api/coach", {
        cvText,
        answers,
        factsConfirmed,
        acceptedIds,
        roleTitle,
        company,
        posting,
        analysis,
        answer,
      });
      setCoach(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Hazırlık yapılamadı.");
    } finally {
      setBusy(false);
    }
  }

  function remember(job: { id: string; title: string; company: string | null }, status: TrackStatus) {
    setTracker((current) => {
      const rest = current.filter((item) => item.id !== job.id);
      return [...rest, { id: job.id, title: job.title, company: job.company || "", status }];
    });
  }

  async function makeDraft(roleTitle: string, company: string) {
    setBusy(true);
    setError("");
    try {
      const next = await post<{ cv: string; note: string; questions: string[] }>("/api/draft", {
        cvText,
        answers,
        factsConfirmed,
        roleTitle,
        company,
      });
      setDraft(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Taslak yazılamadı.");
    } finally {
      setBusy(false);
    }
  }

  const acceptedTitles = useMemo(
    () => advice?.suggestions.filter((item) => acceptedIds.includes(item.id)).map((item) => item.title) ?? [],
    [advice, acceptedIds],
  );

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-4 py-8">
      <header className="flex flex-col gap-2">
        <p className="text-sm text-muted-foreground">İstanbul iş arama</p>
        <h1 className="text-3xl font-semibold tracking-tight">Önce konuşuruz, sonra ilan bakarız.</h1>
        <p className="text-muted-foreground">
          Özgeçmiş okunur, uygun işler konuşulur, kabulünden sonra LinkedIn ve diğer kaynaklara bakılır. Başvuru gönderilmez.
        </p>
      </header>

      <ol className="flex flex-wrap gap-2">
        {STEPS.map((item, index) => (
          <li key={item.id}>
            <Badge variant={index === stepIndex ? "default" : "secondary"}>{item.label}</Badge>
          </li>
        ))}
      </ol>

      {error ? <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm">{error}</p> : null}

      {step === "konus" ? (
        <Card>
          <CardHeader>
            <CardTitle>Senin durumun</CardTitle>
            <CardDescription>Arama yok. Önce seni tanıyoruz.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <Field label="Hangi ilçede oturuyorsun?" value={answers.district} onChange={(value) => update("district", value)} />
            <div className="grid gap-2">
              <Label htmlFor="side">Yaka</Label>
              <select
                id="side"
                className="h-8 rounded-lg border border-input bg-background px-2 text-sm"
                value={answers.side}
                onChange={(event) => update("side", event.target.value as Answers["side"])}
              >
                <option value="farketmez">Fark etmez</option>
                <option value="avrupa">Avrupa</option>
                <option value="anadolu">Anadolu</option>
              </select>
            </div>
            <Field label="Hangi ilçelere gidebilirsin?" value={answers.reachableDistricts} onChange={(value) => update("reachableDistricts", value)} />
            <Field label="Hangi vardiyada çalışabilirsin?" value={answers.shifts} onChange={(value) => update("shifts", value)} />
            <Field label="Yarı zamanlıysan hangi saatler?" value={answers.partTime} onChange={(value) => update("partTime", value)} />
            <Field label="Ehliyetin var mı?" value={answers.licenses} onChange={(value) => update("licenses", value)} />
            <Field label="Belgelerin neler?" value={answers.certificates} onChange={(value) => update("certificates", value)} />
            <Field label="Hangi dilleri konuşuyorsun?" value={answers.languages} onChange={(value) => update("languages", value)} />
            <Field label="Aylık en az ne kadar olmalı?" value={answers.salaryFloor} onChange={(value) => update("salaryFloor", value)} />
            <Field label="Çalışmanı kısıtlayan bir şey var mı?" value={answers.constraints} onChange={(value) => update("constraints", value)} />
            <Field label="Aklındaki iş ne?" value={answers.targetHint} onChange={(value) => update("targetHint", value)} />
            <Button onClick={() => setStep("cv")}>Özgeçmişe geç</Button>
          </CardContent>
        </Card>
      ) : null}

      {step === "cv" ? (
        <Card>
          <CardHeader>
            <CardTitle>Özgeçmiş</CardTitle>
            <CardDescription>Yapıştır. Yoksa boş bırak, konuşmada söylediklerinle devam ederiz.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <Textarea value={cvText} onChange={(event) => setCvText(event.target.value)} rows={10} placeholder="Özgeçmişini buraya yapıştır." />
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setCvText(SAMPLE_CV)}>Örnek özgeçmişi doldur</Button>
              <Button variant="outline" onClick={() => setStep("konus")}>Geri</Button>
              <Button disabled={busy} onClick={prepareAdvice}>{busy ? "Okunuyor" : "Okuduklarımı göster"}</Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {step === "onay" && advice ? (
        <Card>
          <CardHeader>
            <CardTitle>Senden anladıklarım</CardTitle>
            <CardDescription>Yanlış varsa düzelt. Onaylamadan iş önermem.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            {advice.facts.length === 0 ? <p>Henüz kayda değer bir bilgi yok.</p> : null}
            <ul className="grid gap-2">
              {advice.facts.map((fact) => (
                <li key={fact.label} className="rounded-lg border px-3 py-2">
                  <p className="font-medium">{fact.label}: {fact.value}</p>
                  <p className="text-sm text-muted-foreground">{fact.evidence}</p>
                </li>
              ))}
            </ul>
            {advice.unknowns.map((item) => <p key={item} className="text-sm text-muted-foreground">{item}</p>)}
            {advice.questions.map((item) => <p key={item} className="text-sm">{item}</p>)}
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={factsConfirmed} onCheckedChange={(value) => setFactsConfirmed(value === true)} />
              Bu bilgiler doğru
            </label>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setStep("cv")}>Düzelt</Button>
              <Button disabled={!factsConfirmed} onClick={() => setStep("isler")}>Uygun işlere geç</Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {step === "isler" && advice ? (
        <Card>
          <CardHeader>
            <CardTitle>Sana uyabilecek işler</CardTitle>
            <CardDescription>Kabul ettiklerin dışında arama yapılmaz.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            {advice.suggestions.length === 0 ? (
              <p>Özgeçmişte veya cevaplarında bir iş adı göremedim. Geri dönüp aradığın işi yaz.</p>
            ) : null}
            {advice.suggestions.map((suggestion) => (
              <label key={suggestion.id} className="grid gap-2 rounded-lg border px-3 py-3">
                <span className="flex items-center gap-2 font-medium">
                  <Checkbox
                    checked={acceptedIds.includes(suggestion.id)}
                    onCheckedChange={(value) => {
                      setAcceptedIds((current) =>
                        value === true ? [...current, suggestion.id] : current.filter((id) => id !== suggestion.id),
                      );
                    }}
                  />
                  {suggestion.title}
                </span>
                <span className="text-sm text-muted-foreground">{suggestion.why}</span>
                {suggestion.evidence.map((line) => (
                  <span key={line} className="text-sm">“{line}”</span>
                ))}
              </label>
            ))}
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setStep("onay")}>Geri</Button>
              <Button disabled={busy || acceptedIds.length === 0} onClick={runSearch}>
                {busy ? "Aranıyor" : "Kabul ettiklerimi ara"}
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {step === "ara" && search ? (
        <Card>
          <CardHeader>
            <CardTitle>Bulunan ilanlar</CardTitle>
            <CardDescription>{acceptedTitles.join(", ")} için bakıldı. {search.dropped} ilan başlık veya şehir uymadığı için ayrıldı.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            <p className="text-sm text-muted-foreground">{search.notice}</p>
            {search.errors.map((item) => <p key={item} className="text-sm">{item}</p>)}
            {search.jobs.length === 0 && search.errors.length === 0 ? <p>Bu kabul için uygun başlıklı İstanbul ilanı çıkmadı. Aşağıdaki siteleri kendin açabilirsin.</p> : null}
            {search.jobs.length === 0 && search.errors.length > 0 ? <p>LinkedIn bu turda ilan listesi vermedi. Aşağıdaki siteleri kendin açabilirsin.</p> : null}
            <ul className="grid gap-3">
              {search.jobs.map((job) => (
                <li key={job.id} className="rounded-lg border px-3 py-3">
                  <p className="font-medium">{job.title}</p>
                  <p className="text-sm text-muted-foreground">{[job.company, job.location, job.date].filter(Boolean).join(" · ")}</p>
                  {job.placeNote ? <p className="text-sm">{job.placeNote}</p> : null}
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Button size="sm" onClick={() => checkPosting(job.id)}>İlanı kontrol et</Button>
                    <a className="text-sm underline" href={job.url} target="_blank" rel="noreferrer">LinkedIn sayfasını aç</a>
                  </div>
                </li>
              ))}
            </ul>
            <div className="grid gap-2">
              <p className="font-medium">Diğer kaynaklar</p>
              {search.links.map((link) => (
                <p key={link.name} className="text-sm">
                  <a className="underline" href={link.url} target="_blank" rel="noreferrer">{link.name}</a>
                  {" · "}
                  {link.note}
                </p>
              ))}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="paste">Başka siteden ilan yapıştır</Label>
              <Textarea id="paste" value={posting} onChange={(event) => setPosting(event.target.value)} rows={6} />
              <Button variant="outline" disabled={!posting.trim() || busy} onClick={() => checkPosting()}>Yapıştırılan ilanı kontrol et</Button>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" disabled={busy} onClick={() => loadCoach(acceptedTitles.join(", ") || "iş", "")}>Yolları ve tanıdık mesajını göster</Button>
              <Button variant="outline" onClick={() => setStep("isler")}>İş seçimine dön</Button>
            </div>
            {coach ? (
              <div className="grid gap-3">
                {coach.routes.map((route) => (
                  <p key={route.name} className="text-sm">
                    <a className="underline" href={route.url} target="_blank" rel="noreferrer">{route.name}</a>
                    {" · "}
                    {route.note}
                  </p>
                ))}
                <pre className="whitespace-pre-wrap rounded-lg bg-muted p-3 text-sm">{coach.friendMessage}</pre>
              </div>
            ) : null}
            <TrackerList tracker={tracker} onChange={remember} />
          </CardContent>
        </Card>
      ) : null}

      {step === "ilan" && analysis ? (
        <Card>
          <CardHeader>
            <CardTitle>İlan kontrolü</CardTitle>
            <CardDescription>{analysis.summary}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4">
            {analysis.integrity.map((item) => <p key={item} className="text-sm">{item}</p>)}
            <ul className="grid gap-2">
              {analysis.rows.map((row) => (
                <li key={row.topic} className="rounded-lg border px-3 py-2">
                  <p className="font-medium">{row.topic} · {row.status}</p>
                  <p className="text-sm">“{row.quote}”</p>
                  <p className="text-sm text-muted-foreground">{row.note}</p>
                </li>
              ))}
            </ul>
            {analysis.rows.some((row) => row.status === "dur") ? null : (
              <div className="flex flex-wrap gap-2">
                <Button disabled={busy} onClick={() => makeDraft(currentJob?.company ? currentJob.title : roleFromPosting(posting) || acceptedTitles.join(", ") || "iş", currentJob?.company || "")}>Taslak hazırla</Button>
                {coach?.interview.length ? null : (
                  <Button variant="outline" disabled={busy} onClick={() => loadCoach(currentJob?.title || acceptedTitles.join(" ve ") || "iş", currentJob?.company || "")}>Görüşme sorularını göster</Button>
                )}
                <Button variant="outline" onClick={() => currentJob && remember(currentJob, "kisi-basvurdu")}>Kendim başvurdum diye işaretle</Button>
              </div>
            )}
            {coach ? (
              <div className="grid gap-3">
                {coach.gaps.map((gap) => <p key={gap} className="text-sm">{gap}</p>)}
                <ul className="list-disc pl-5 text-sm">
                  {coach.interview.map((question) => <li key={question}>{question}</li>)}
                </ul>
                <Textarea value={interviewAnswer} onChange={(event) => setInterviewAnswer(event.target.value)} rows={4} placeholder="Görüşme cevabını yaz. Özgeçmişinde olmayan bir şey ekleme." />
                <Button variant="outline" disabled={busy} onClick={() => loadCoach(acceptedTitles[0] || "iş", "", interviewAnswer)}>Cevabı kontrol et</Button>
                {coach.answerReview ? <p className="text-sm">{coach.answerReview}</p> : null}
                <pre className="whitespace-pre-wrap rounded-lg bg-muted p-3 text-sm">{coach.followUp}</pre>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" onClick={() => currentJob && remember(currentJob, "donus")}>Dönüş geldi</Button>
                  <Button variant="outline" onClick={() => currentJob && remember(currentJob, "gorusme")}>Görüşme var</Button>
                  <Button variant="outline" onClick={() => currentJob && remember(currentJob, "sessiz")}>Dönüş yok</Button>
                </div>
              </div>
            ) : null}
            <TrackerList tracker={tracker} onChange={remember} />
            {draft ? (
              <div className="grid gap-3">
                <pre className="whitespace-pre-wrap rounded-lg bg-muted p-3 text-sm">{draft.cv}</pre>
                <pre className="whitespace-pre-wrap rounded-lg bg-muted p-3 text-sm">{draft.note}</pre>
                <ul className="list-disc pl-5 text-sm">
                  {draft.questions.map((question) => <li key={question}>{question}</li>)}
                </ul>
                <p className="text-sm text-muted-foreground">Bu taslak gönderilmez. Göndermek sana kalır.</p>
              </div>
            ) : null}
            <Button variant="outline" onClick={() => setStep("ara")}>İlan listesine dön</Button>
          </CardContent>
        </Card>
      ) : null}

      <Button variant="outline" onClick={() => {
        localStorage.removeItem("istanbul-job-search");
        setStep("konus");
        setAnswers(EMPTY);
        setCvText("");
        setAdvice(null);
        setFactsConfirmed(false);
        setAcceptedIds([]);
        setSearch(null);
        setPosting("");
        setAnalysis(null);
        setDraft(null);
        setCoach(null);
        setInterviewAnswer("");
        setTracker([]);
        setCurrentJob(null);
        setError("");
      }}>Bu tarayıcıdaki kaydı sil</Button>

      <section className="rounded-xl border px-4 py-4 text-sm">
        <p className="font-medium">Asla yapılmayanlar</p>
        <ul className="mt-2 list-disc pl-5 text-muted-foreground">
          <li>Başvuru gönderilmez.</li>
          <li>Mesaj gönderilmez.</li>
          <li>Hesap açılmaz.</li>
          <li>Şifre yazılmaz.</li>
          <li>CAPTCHA aşılmaz.</li>
          <li>Özgeçmişe profilde olmayan iş, belge veya yıl eklenmez.</li>
          <li>LinkedIn engellenince yöntem değiştirilip tekrar denenmez.</li>
        </ul>
      </section>
    </div>
  );
}

function roleFromPosting(posting: string): string {
  return shortTitle(posting).replace(/\s+aranıyor\.?$/i, "").replace(/[.]+$/, "").trim();
}

function shortTitle(posting: string): string {
  const line = posting.split("\n").map((item) => item.trim()).find(Boolean) ?? "";
  const sentence = line.split(/(?<=[.!?])\s+/)[0]?.trim() || line;
  if (sentence.length <= 80) return sentence;
  const cut = sentence.slice(0, 80);
  const space = cut.lastIndexOf(" ");
  return `${(space > 40 ? cut.slice(0, space) : cut).trim()}…`;
}

function TrackerList({
  tracker,
  onChange,
}: {
  tracker: { id: string; title: string; company: string; status: TrackStatus }[];
  onChange: (job: { id: string; title: string; company: string | null }, status: TrackStatus) => void;
}) {
  if (!tracker.length) return <p className="text-sm text-muted-foreground">Henüz takip edilen ilan yok. Bakılan ilan burada kalır. Başvuruyu sen yaparsın.</p>;
  return (
    <ul className="grid gap-2">
      {tracker.map((item) => (
        <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm">
          <span>{item.title}{item.company ? ` · ${item.company}` : ""}</span>
          <select
            className="h-8 rounded-lg border border-input bg-background px-2 text-sm"
            value={item.status}
            onChange={(event) => onChange(item, event.target.value as TrackStatus)}
            aria-label={`${item.title} durumu`}
          >
            {(Object.keys(TRACK_LABELS) as TrackStatus[]).map((status) => (
              <option key={status} value={status}>{TRACK_LABELS[status]}</option>
            ))}
          </select>
        </li>
      ))}
    </ul>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const id = label;
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}
