export type RoleRule = {
  id: string;
  title: string;
  keywords: string[];
  searchQueries: string[];
  titleWords: string[];
};

export const ROLE_RULES: RoleRule[] = [
  {
    id: "depo",
    title: "Depo ve lojistik",
    keywords: ["depo", "forklift", "sevkiyat", "lojistik", "warehouse", "ambalaj", "paketleme"],
    searchQueries: ["depo elemanı", "warehouse"],
    titleWords: ["depo", "warehouse", "forklift", "lojistik", "sevkiyat", "ambar", "stok", "receiving", "stock"],
  },
  {
    id: "guvenlik",
    title: "Özel güvenlik",
    keywords: ["güvenlik", "guvenlik", "özel güvenlik", "security"],
    searchQueries: ["özel güvenlik", "security guard"],
    titleWords: ["güvenlik", "guvenlik", "security", "koruma"],
  },
  {
    id: "sofor",
    title: "Şoför ve kurye",
    keywords: ["şoför", "sofor", "kurye", "sürücü", "surucu", "ehliyet", "src", "driver", "courier"],
    searchQueries: ["şoför", "kurye"],
    titleWords: ["şoför", "sofor", "kurye", "sürücü", "surucu", "driver", "courier", "dağıtım", "dagitim"],
  },
  {
    id: "hemsire",
    title: "Hemşirelik",
    keywords: ["hemşire", "hemsire", "nurse", "hemşirelik"],
    searchQueries: ["hemşire", "nurse"],
    titleWords: ["hemşire", "hemsire", "nurse"],
  },
  {
    id: "kasa",
    title: "Kasa ve market",
    keywords: ["kasa", "kasiyer", "market", "cashier"],
    searchQueries: ["kasiyer", "market kasa"],
    titleWords: ["kasa", "kasiyer", "cashier", "market"],
  },
  {
    id: "garson",
    title: "Garson ve kafe",
    keywords: ["garson", "barista", "kafe", "cafe", "restoran", "waiter"],
    searchQueries: ["garson", "barista"],
    titleWords: ["garson", "barista", "waiter", "komi", "servis elemanı"],
  },
  {
    id: "temizlik",
    title: "Temizlik",
    keywords: ["temizlik", "cleaning", "kat görevlisi"],
    searchQueries: ["temizlik görevlisi", "cleaning"],
    titleWords: ["temizlik", "cleaning", "kat görevlisi", "housekeeping"],
  },
  {
    id: "ofis",
    title: "Ofis ve sekreterlik",
    keywords: ["sekreter", "ofis", "resepsiyon", "ön büro", "on buro", "idari", "assistant"],
    searchQueries: ["sekreter", "ofis asistanı"],
    titleWords: ["sekreter", "ofis", "resepsiyon", "asistan", "assistant", "idari"],
  },
  {
    id: "cagri",
    title: "Çağrı merkezi",
    keywords: ["çağrı", "cagri", "müşteri temsilcisi", "call center", "çağrı merkezi"],
    searchQueries: ["çağrı merkezi", "müşteri temsilcisi"],
    titleWords: ["çağrı", "cagri", "müşteri temsilci", "call center", "customer"],
  },
  {
    id: "satis",
    title: "Satış",
    keywords: ["satış", "satis", "satış danışmanı", "sales"],
    searchQueries: ["satış danışmanı", "sales associate"],
    titleWords: ["satış", "satis", "sales", "mağaza"],
  },
  {
    id: "uretim",
    title: "Üretim",
    keywords: ["üretim", "uretim", "operatör", "operator", "makine", "fabrika"],
    searchQueries: ["üretim elemanı", "makine operatörü"],
    titleWords: ["üretim", "uretim", "operatör", "operator", "makine", "imalat"],
  },
];

export const ANADOLU_DISTRICTS = [
  "adalar", "atasehir", "beykoz", "cekmekoy", "kadikoy", "kartal", "maltepe", "pendik",
  "sancaktepe", "sultanbeyli", "sile", "tuzla", "umraniye", "uskudar",
];

export const AVRUPA_DISTRICTS = [
  "arnavutkoy", "avcilar", "bagcilar", "bahcelievler", "bakirkoy", "basaksehir", "bayrampasa",
  "besiktas", "beylikduzu", "beyoglu", "buyukcekmece", "catalca", "esenler", "esenyurt",
  "eyupsultan", "fatih", "gaziosmanpasa", "gungoren", "kagithane", "kucukcekmece", "sariyer",
  "silivri", "sultangazi", "sisli", "zeytinburnu",
];

export const ISTANBUL_DISTRICTS = [
  "adalar", "arnavutkoy", "atasehir", "avcilar", "bagcilar", "bahcelievler", "bakirkoy",
  "basaksehir", "bayrampasa", "besiktas", "beykoz", "beylikduzu", "beyoglu", "buyukcekmece",
  "catalca", "cekmekoy", "esenler", "esenyurt", "eyupsultan", "fatih", "gaziosmanpasa",
  "gungoren", "kadikoy", "kagithane", "kartal", "kucukcekmece", "maltepe", "pendik",
  "sancaktepe", "sariyer", "silivri", "sultanbeyli", "sultangazi", "sile", "sisli",
  "tuzla", "umraniye", "uskudar", "zeytinburnu",
];
