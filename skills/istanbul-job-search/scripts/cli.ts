import { readFileSync } from "node:fs";
import { advise } from "../../../lib/engine/advise";
import { analyzePosting } from "../../../lib/engine/analyze";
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
} else {
  console.error("Komutlar: advise | search | analyze");
  process.exit(1);
}
