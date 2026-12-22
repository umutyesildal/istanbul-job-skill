import { cleanHtml, decodeEntities, fold } from "./text";
import { ISTANBUL_DISTRICTS } from "./roles";
import type { JobCard } from "./types";

const SEARCH_URL = "https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search";
const DETAIL_URL = "https://www.linkedin.com/jobs-guest/jobs/api/jobPosting";
const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36";

export const LINKEDIN_NOTICE =
  "LinkedIn ilanları girişsiz misafir sayfalarından, düşük hacimle okunur. Bu otomatik erişim LinkedIn Kullanıcı Sözleşmesi'ne aykırıdır. robots.txt /jobs-guest/ yolunu yasaklar. Giriş, çerez ve iç API kullanılmaz.";

export class LinkedInBlockedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LinkedInBlockedError";
  }
}

let lastRequestAt = 0;

async function pace(): Promise<void> {
  const wait = 2000 + Math.floor(Math.random() * 2000) - (Date.now() - lastRequestAt);
  if (lastRequestAt && wait > 0) {
    await new Promise((resolve) => setTimeout(resolve, wait));
  }
  lastRequestAt = Date.now();
}

async function fetchHtml(url: string): Promise<string> {
  await pace();
  const response = await fetch(url, {
    headers: {
      "User-Agent": USER_AGENT,
      Accept: "text/html,application/xhtml+xml",
      "Accept-Language": "tr-TR,tr;q=0.9,en;q=0.8",
    },
    redirect: "manual",
  });
  if (response.status === 999 || response.status === 403 || response.status === 429) {
    throw new LinkedInBlockedError(
      response.status === 429
        ? "LinkedIn kısa sürede çok istek gördü (HTTP 429). Bu turda kaynak durduruldu. Başka bir yöntem denenmez."
        : `LinkedIn misafir erişimini kapattı (HTTP ${response.status}). Bu kaynak durduruldu. Başka bir yöntem denenmez.`,
    );
  }
  if (response.status === 404) return "";
  if (!response.ok) {
    throw new Error(`LinkedIn isteği başarısız: HTTP ${response.status}`);
  }
  return response.text();
}

export function parseJobCards(markup: string, roleId: string): JobCard[] {
  const cards: JobCard[] = [];
  const chunks = markup.split('data-entity-urn="urn:li:jobPosting:').slice(1);
  for (const chunk of chunks) {
    const id = chunk.match(/^(\d+)/)?.[1];
    if (!id) continue;
    const titleMatch =
      chunk.match(/class="base-search-card__title"[^>]*>([\s\S]*?)<\/h3>/i) ??
      chunk.match(/class="sr-only"[^>]*>([\s\S]*?)<\/span>/i);
    const title = titleMatch ? cleanHtml(titleMatch[1]) : "";
    if (!title) continue;
    const companyMatch = chunk.match(/class="base-search-card__subtitle"[^>]*>([\s\S]*?)<\/h4>/i);
    const locationMatch = chunk.match(/class="job-search-card__location"[^>]*>([\s\S]*?)<\/span>/i);
    const dateMatch = chunk.match(/class="job-search-card__listdate[^"]*"[^>]*datetime="([^"]+)"/i);
    const linkMatch = chunk.match(/class="base-card__full-link[^"]*"[^>]*href="([^"]+)"/i);
    const rawUrl = linkMatch ? decodeEntities(linkMatch[1]).split("?")[0] : "";
    cards.push({
      id,
      title,
      company: companyMatch ? cleanHtml(companyMatch[1]) : null,
      location: locationMatch ? cleanHtml(locationMatch[1]) : null,
      date: dateMatch?.[1] ?? null,
      url: rawUrl || `https://www.linkedin.com/jobs/view/${id}`,
      roleId,
      placeNote: null,
    });
  }
  return cards;
}

export function isIstanbulLocation(location: string | null): boolean {
  if (!location) return false;
  const folded = fold(location);
  if (folded.includes("istanbul") || folded.includes("greater istanbul")) return true;
  return ISTANBUL_DISTRICTS.some((district) => folded.includes(district));
}

export function titleMatches(title: string, titleWords: string[]): boolean {
  const folded = fold(title);
  return titleWords.some((word) => folded.includes(fold(word)));
}

export function buildSearchUrl(query: string, start = 0): string {
  const params = new URLSearchParams({
    keywords: query,
    location: "Istanbul, Türkiye",
    start: String(start),
    f_TPR: "r1209600",
  });
  return `${SEARCH_URL}?${params.toString()}`;
}

export async function searchLinkedIn(query: string, roleId: string): Promise<JobCard[]> {
  const markup = await fetchHtml(buildSearchUrl(query, 0));
  return parseJobCards(markup, roleId);
}

function extractDiv(markup: string, className: string): string | null {
  const opening = new RegExp(`<div[^>]*class="[^"]*${className}[^"]*"[^>]*>`, "i").exec(markup);
  if (!opening || opening.index === undefined) return null;
  let cursor = opening.index + opening[0].length;
  let depth = 1;
  while (depth > 0 && cursor < markup.length) {
    const nextOpen = markup.indexOf("<div", cursor);
    const nextClose = markup.indexOf("</div>", cursor);
    if (nextClose < 0) return null;
    if (nextOpen >= 0 && nextOpen < nextClose) {
      depth += 1;
      cursor = nextOpen + 4;
    } else {
      depth -= 1;
      cursor = nextClose + 6;
    }
  }
  return markup.slice(opening.index + opening[0].length, cursor - 6);
}

export type JobDetail = {
  id: string;
  title: string;
  company: string | null;
  location: string | null;
  description: string;
  url: string;
  active: boolean;
};

export function parseJobDetail(markup: string, jobId: string): JobDetail {
  const titleMatch = markup.match(
    /class="(?:top-card-layout__title|topcard__title)[^"]*"[^>]*>([\s\S]*?)<\/h[12]>/i,
  );
  const companyMatch = markup.match(/class="topcard__org-name-link[^"]*"[^>]*>([\s\S]*?)<\/a>/i);
  const locationMatch = markup.match(
    /class="topcard__flavor topcard__flavor--bullet"[^>]*>([\s\S]*?)<\/span>/i,
  );
  const descriptionHtml =
    extractDiv(markup, "show-more-less-html__markup") ?? extractDiv(markup, "description__text") ?? "";
  const description = cleanHtml(
    descriptionHtml.replace(/<\s*br\s*\/?>/gi, "\n").replace(/<\/(p|li|div|h\d)>/gi, "\n"),
  );
  const closed = /closed-job__flavor|no longer accepting applications|artık başvuru/i.test(markup);
  return {
    id: jobId,
    title: titleMatch ? cleanHtml(titleMatch[1]) : "Başlıksız ilan",
    company: companyMatch ? cleanHtml(companyMatch[1]) : null,
    location: locationMatch ? cleanHtml(locationMatch[1]) : null,
    description,
    url: `https://www.linkedin.com/jobs/view/${jobId}`,
    active: !closed,
  };
}

export async function fetchJobDetail(jobId: string): Promise<JobDetail> {
  if (!/^\d{6,}$/.test(jobId)) throw new Error("İlan numarası geçersiz.");
  const markup = await fetchHtml(`${DETAIL_URL}/${jobId}`);
  if (!markup) throw new Error("Bu LinkedIn ilanı bulunamadı.");
  return parseJobDetail(markup, jobId);
}
