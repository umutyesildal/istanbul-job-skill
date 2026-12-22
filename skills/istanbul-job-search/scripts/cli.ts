import { readFileSync } from "node:fs";
import { advise } from "../../../lib/engine/advise";
import { analyzePosting } from "../../../lib/engine/analyze";
import { followUpMessage, friendMessage, gapNotes, interviewQuestions, localRoutes } from "../../../lib/engine/coach";
import { searchAccepted } from "../../../lib/engine/search";
import type { Answers } from "../../../lib/engine/types";

type Session = {
  cvText: string;
  answers: Answers;
  factsConfirmed: boolean;
  acceptedIds: string[];
};

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function readSession(): Session {
  const path = arg("--session");
  if (!path) throw new Error("--session gerekli");
  return JSON.parse(readFileSync(path, "utf8")) as Session;
}

const command = process.argv[2];

if (command === "advise") {
  const session = readSession();
  console.log(JSON.stringify(advise(session.cvText, session.answers), null, 2));
} else if (command === "search") {
  const session = readSession();
  const result = await searchAccepted(session);
  console.log(JSON.stringify(result, null, 2));
} else if (command === "analyze") {
  const session = readSession();
  const posting = arg("--posting");
  if (!posting) throw new Error("--posting gerekli");
  console.log(JSON.stringify(analyzePosting(readFileSync(posting, "utf8"), session.answers, session.cvText), null, 2));
} else if (command === "coach") {
  const session = readSession();
  if (!session.factsConfirmed || !session.acceptedIds.length) {
    throw new Error("Hazırlık için factsConfirmed ve acceptedIds gerekli.");
  }
  const advice = advise(session.cvText, session.answers);
  const roleTitle = advice.suggestions.find((item) => session.acceptedIds.includes(item.id))?.title || "iş";
  const postingPath = arg("--posting");
  const posting = postingPath ? readFileSync(postingPath, "utf8") : "";
  const analysis = posting ? analyzePosting(posting, session.answers, session.cvText) : null;
  console.log(JSON.stringify({
    routes: localRoutes(session.answers.district),
    friendMessage: friendMessage(advice.facts, roleTitle),
    followUp: followUpMessage("", roleTitle),
    interview: interviewQuestions(posting, session.answers),
    gaps: analysis ? gapNotes(analysis) : [],
  }, null, 2));
} else {
  console.error("Komutlar: advise | search | analyze | coach");
  process.exit(1);
}
