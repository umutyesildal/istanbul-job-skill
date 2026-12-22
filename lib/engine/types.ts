export type Side = "avrupa" | "anadolu" | "farketmez";

export type Answers = {
  district: string;
  side: Side;
  reachableDistricts: string;
  shifts: string;
  partTime: string;
  licenses: string;
  certificates: string;
  languages: string;
  salaryFloor: string;
  constraints: string;
  targetHint: string;
};

export type Fact = {
  label: string;
  value: string;
  evidence: string;
};

export type Suggestion = {
  id: string;
  title: string;
  why: string;
  evidence: string[];
  searchQueries: string[];
  titleWords: string[];
};

export type Advice = {
  facts: Fact[];
  unknowns: string[];
  suggestions: Suggestion[];
  questions: string[];
};

export type JobCard = {
  id: string;
  title: string;
  company: string | null;
  location: string | null;
  date: string | null;
  url: string;
  roleId: string;
  placeNote: string | null;
};

export type CheckRow = {
  topic: string;
  status: "uygun" | "eksik" | "belirsiz" | "dur";
  quote: string;
  note: string;
};

export type Analysis = {
  integrity: string[];
  rows: CheckRow[];
  summary: string;
};
