import { existsSync, readFileSync, lstatSync, realpathSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const skill = resolve(root, "skills/istanbul-job-search/SKILL.md");
const text = readFileSync(skill, "utf8");
const errors = [];

if (!text.startsWith("---\n")) errors.push("SKILL.md frontmatter ile başlamalı");
if (!/^name: istanbul-job-search$/m.test(text)) errors.push("name klasör adıyla aynı olmalı");
const description = text.match(/^description: "(.*)"$/m)?.[1] ?? "";
if (!description || description.length > 1024) errors.push("description eksik veya 1024 karakterden uzun");
if (text.split("\n").length > 500) errors.push("SKILL.md 500 satırı geçiyor");

for (const match of text.matchAll(/(?:references|assets|scripts)\/[A-Za-z0-9_./-]+/g)) {
  const path = resolve(root, "skills/istanbul-job-search", match[0].replace(/[.,;:!?)]*$/, ""));
  if (!existsSync(path)) errors.push("eksik dosya: " + match[0]);
}

for (const link of [".agents/skills/istanbul-job-search", ".claude/skills/istanbul-job-search"]) {
  const path = resolve(root, link);
  if (!existsSync(path) || !lstatSync(path).isSymbolicLink()) errors.push(link + " sembolik bağ olmalı");
  else if (realpathSync(path) !== realpathSync(resolve(root, "skills/istanbul-job-search"))) {
    errors.push(link + " beceri klasörüne gitmeli");
  }
}

for (const file of [
  ".claude-plugin/plugin.json",
  ".claude-plugin/marketplace.json",
  ".codex-plugin/plugin.json",
  ".agents/plugins/marketplace.json",
]) {
  const json = JSON.parse(readFileSync(resolve(root, file), "utf8"));
  const version = json.version || json.plugins?.[0]?.version;
  if (version !== "0.2.0") errors.push(file + " sürümü 0.2.0 olmalı");
}

if (errors.length) {
  for (const error of errors) console.error(error);
  process.exit(1);
}
console.log("Beceri doğrulaması geçti.");
