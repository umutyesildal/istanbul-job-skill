import { acceptedRoles, advise } from "./advise";
import { isIstanbulLocation, searchLinkedIn, titleMatches, LINKEDIN_NOTICE, LinkedInBlockedError } from "./linkedin";
import { searchLinks } from "./links";
import { ANADOLU_DISTRICTS, AVRUPA_DISTRICTS } from "./roles";
import { fold } from "./text";
import type { Answers, JobCard } from "./types";

const SECURITY_MISMATCH = [
  "siber",
  "cyber",
  "it security",
  "veri güvenliği",
  "veri guvenligi",
  "bilgi güvenliği",
  "bilgi guvenligi",
  "security specialist",
  "security engineer",
  "security analyst",
];

export function titleFits(title: string, roleId: string, titleWords: string[]): boolean {
  if (!titleMatches(title, titleWords)) return false;
  if (roleId === "guvenlik" && titleMatches(title, SECURITY_MISMATCH)) return false;
  return true;
}

function namedDistrict(location: string | null): string | null {
  if (!location) return null;
  const folded = fold(location);
  return [...ANADOLU_DISTRICTS, ...AVRUPA_DISTRICTS].find((district) => folded.includes(district)) ?? null;
}

function placeNote(location: string | null, title: string, answers: Answers): string | null {
  const district = namedDistrict(location) ?? namedDistrict(title);
  const reserved = /engelli/i.test(title) ? "İlan başlığında engelli kadro yazıyor." : null;
  if (!district) return reserved;
  const reachable = fold(`${answers.district} ${answers.reachableDistricts}`);
  if (reachable && !reachable.includes(district)) {
    return ["Bu ilçe, söylediğin ilçelerin dışında.", reserved].filter(Boolean).join(" ");
  }
  if (answers.side === "avrupa" && ANADOLU_DISTRICTS.includes(district)) {
    return ["Bu ilan Anadolu yakasında. Sen Avrupa yakasını seçtin.", reserved].filter(Boolean).join(" ");
  }
  if (answers.side === "anadolu" && AVRUPA_DISTRICTS.includes(district)) {
    return ["Bu ilan Avrupa yakasında. Sen Anadolu yakasını seçtin.", reserved].filter(Boolean).join(" ");
  }
  return reserved;
}

export type SearchResult = {
  notice: string;
  jobs: JobCard[];
  dropped: number;
  links: ReturnType<typeof searchLinks>;
  errors: string[];
};

export async function searchAccepted(input: {
  cvText: string;
  answers: Answers;
  factsConfirmed: boolean;
  acceptedIds: string[];
}): Promise<SearchResult> {
  if (!input.factsConfirmed) {
    throw new Error("Önce özgeçmişten okunanlar kişiye gösterilir ve onayı alınır.");
  }
  const advice = advise(input.cvText, input.answers);
  const roles = acceptedRoles(advice, input.acceptedIds);
  if (!roles.length) {
    throw new Error("Önce uygun işler konuşulur ve kişinin kabul ettiği işler seçilir. Kabul olmadan arama yapılmaz.");
  }

  const jobs: JobCard[] = [];
  const errors: string[] = [];
  let dropped = 0;
  const seen = new Set<string>();

  for (const role of roles.slice(0, 3)) {
    try {
      const cards = await searchLinkedIn(role.searchQueries[0], role.id);
      for (const card of cards) {
        if (seen.has(card.id)) continue;
        seen.add(card.id);
        const titleOk = titleFits(card.title, role.id, role.titleWords);
        const placeOk = isIstanbulLocation(card.location);
        if (!titleOk || !placeOk) {
          dropped += 1;
          continue;
        }
        jobs.push({ ...card, placeNote: placeNote(card.location, card.title, input.answers) });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "LinkedIn araması başarısız.";
      errors.push(message);
      if (error instanceof LinkedInBlockedError) break;
    }
  }

  return {
    notice: LINKEDIN_NOTICE,
    jobs,
    dropped,
    links: searchLinks(roles[0].searchQueries[0], input.answers.district),
    errors,
  };
}
