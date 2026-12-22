import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { advise } from "../engine/advise";
import { analyzePosting } from "../engine/analyze";
import {
  followUpMessage,
  friendMessage,
  gapNotes,
  interviewQuestions,
  localRoutes,
  reviewInterviewAnswer,
  TRACK_LABELS,
  type TrackStatus,
} from "../engine/coach";
import { draftCv, draftNote, draftQuestions } from "../engine/draft";
import { searchAccepted } from "../engine/search";
import type { Answers } from "../engine/types";

type Session = {
  cvText: string;
  answers: Answers;
  factsConfirmed: boolean;
  acceptedIds: string[];
};

type TrackItem = {
  id: string;
  title: string;
  company: string;
  status: TrackStatus;
};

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

const ANSWER_FLAGS: Record<string, keyof Answers> = {
  "--district": "district",
  "--side": "side",
  "--reachable": "reachableDistricts",
  "--shifts": "shifts",
  "--part-time": "partTime",
  "--licenses": "licenses",
  "--certificates": "certificates",
  "--languages": "languages",
  "--salary": "salaryFloor",
  "--constraints": "constraints",
  "--target": "targetHint",
};

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function sessionPath(): string {
  return resolve(arg("--session") || "is-arama/session.json");
}

function dataDir(): string {
  return dirname(sessionPath());
}

function protect(dir: string) {
  mkdirSync(dir, { recursive: true });
  const ignore = resolve(dir, ".gitignore");
  if (!existsSync(ignore)) writeFileSync(ignore, "*\n");
}

function readSession(): Session {
  const path = sessionPath();
  if (!existsSync(path)) throw new Error("Önce kurulum yap. Oturum dosyası yok: " + path);
  return JSON.parse(readFileSync(path, "utf8")) as Session;
}

function writeSession(session: Session) {
  protect(dataDir());
  writeFileSync(sessionPath(), JSON.stringify(session, null, 2) + "\n");
}

function trackerPath(): string {
  return resolve(dataDir(), "tracker.json");
}

function readTracker(): TrackItem[] {
  const path = trackerPath();
  if (!existsSync(path)) return [];
  return JSON.parse(readFileSync(path, "utf8")) as TrackItem[];
}

function requireAccepted(session: Session) {
  if (!session.factsConfirmed || !session.acceptedIds.length) {
    throw new Error("Önce bilgiler onaylanır ve en az bir iş kabul edilir.");
  }
}

function roleTitle(session: Session): string {
  const advice = advise(session.cvText, session.answers);
  return advice.suggestions.find((item) => session.acceptedIds.includes(item.id))?.title || "iş";
}

async function main() {
const command = process.argv[2];

if (command === "init") {
  const session: Session = { cvText: "", answers: { ...EMPTY }, factsConfirmed: false, acceptedIds: [] };
  for (const [flag, key] of Object.entries(ANSWER_FLAGS)) {
    const value = arg(flag);
    if (!value) continue;
    if (key === "side") {
      if (value !== "avrupa" && value !== "anadolu" && value !== "farketmez") {
        throw new Error("Yaka avrupa, anadolu veya farketmez olmalı.");
      }
      session.answers.side = value;
    } else {
      session.answers[key] = value;
    }
  }
  const cvFile = arg("--cv");
  if (cvFile) session.cvText = readFileSync(cvFile, "utf8");
  writeSession(session);
  console.log(JSON.stringify({ saved: sessionPath(), factsConfirmed: false }, null, 2));
} else if (command === "advise") {
  const session = readSession();
  console.log(JSON.stringify(advise(session.cvText, session.answers), null, 2));
} else if (command === "confirm") {
  const session = readSession();
  session.factsConfirmed = true;
  session.acceptedIds = [];
  writeSession(session);
  console.log(JSON.stringify({ factsConfirmed: true, next: "Uygun işleri göster ve kabul iste." }, null, 2));
} else if (command === "accept") {
  const session = readSession();
  if (!session.factsConfirmed) throw new Error("Kabulden önce bilgiler onaylanır.");
  const ids = (arg("--ids") || "").split(",").map((item) => item.trim()).filter(Boolean);
  const advice = advise(session.cvText, session.answers);
  const allowed = new Set(advice.suggestions.map((item) => item.id));
  const accepted = ids.filter((id) => allowed.has(id)).slice(0, 3);
  if (!accepted.length) throw new Error("Kabul edilen iş, önerilen işlerden biri olmalı.");
  session.acceptedIds = accepted;
  writeSession(session);
  console.log(JSON.stringify({ acceptedIds: accepted }, null, 2));
} else if (command === "search") {
  const session = readSession();
  const result = await searchAccepted(session);
  protect(dataDir());
  const out = resolve(dataDir(), "son-arama.json");
  writeFileSync(out, JSON.stringify(result, null, 2) + "\n");
  console.log(JSON.stringify({ saved: out, ...result }, null, 2));
} else if (command === "analyze") {
  const session = readSession();
  if (!session.factsConfirmed) throw new Error("İlan kontrolünden önce bilgiler onaylanır.");
  const posting = arg("--posting");
  if (!posting) throw new Error("--posting gerekli");
  console.log(JSON.stringify(analyzePosting(readFileSync(posting, "utf8"), session.answers, session.cvText), null, 2));
} else if (command === "draft") {
  const session = readSession();
  if (!session.factsConfirmed) throw new Error("Taslak için bilgiler onaylanır.");
  const advice = advise(session.cvText, session.answers);
  const title = arg("--role") || roleTitle(session);
  console.log(JSON.stringify({
    cv: draftCv(advice.facts, session.cvText),
    note: draftNote(title, advice.facts, arg("--company") || ""),
    questions: draftQuestions(session.answers),
  }, null, 2));
} else if (command === "coach") {
  const session = readSession();
  requireAccepted(session);
  const advice = advise(session.cvText, session.answers);
  const title = roleTitle(session);
  const postingPath = arg("--posting");
  const posting = postingPath ? readFileSync(postingPath, "utf8") : "";
  const analysis = posting ? analyzePosting(posting, session.answers, session.cvText) : null;
  const answer = arg("--answer");
  console.log(JSON.stringify({
    routes: localRoutes(session.answers.district),
    friendMessage: friendMessage(advice.facts, title),
    followUp: followUpMessage(arg("--company") || "", title),
    interview: interviewQuestions(posting, session.answers),
    gaps: analysis ? gapNotes(analysis) : [],
    answerReview: answer ? reviewInterviewAnswer(answer, session.cvText, session.answers) : null,
  }, null, 2));
} else if (command === "track") {
  const session = readSession();
  requireAccepted(session);
  const id = arg("--id");
  const status = arg("--status") as TrackStatus | undefined;
  if (!id || !status || !(status in TRACK_LABELS)) {
    throw new Error("Takip için --id ve geçerli --status gerekli: " + Object.keys(TRACK_LABELS).join(", "));
  }
  protect(dataDir());
  const items = readTracker().filter((item) => item.id !== id);
  items.push({ id, title: arg("--title") || "İlan", company: arg("--company") || "", status });
  writeFileSync(trackerPath(), JSON.stringify(items, null, 2) + "\n");
  console.log(JSON.stringify({ saved: trackerPath(), items }, null, 2));
} else if (command === "status") {
  const path = sessionPath();
  const session = existsSync(path) ? readSession() : null;
  console.log(JSON.stringify({ session, tracker: readTracker() }, null, 2));
} else {
  console.error("Komutlar: init | advise | confirm | accept | search | analyze | draft | coach | track | status");
  process.exit(1);
}
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Komut çalışmadı.");
  process.exit(1);
});
