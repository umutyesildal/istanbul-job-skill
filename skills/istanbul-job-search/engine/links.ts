export type SearchLink = {
  name: string;
  url: string;
  note: string;
};

export function searchLinks(query: string, district: string): SearchLink[] {
  const q = encodeURIComponent(query);
  const place = encodeURIComponent(district ? `${district} İstanbul` : "İstanbul");
  return [
    {
      name: "Kariyer.net",
      url: `https://www.kariyer.net/is-ilanlari?kw=${q}`,
      note: "Siteyi kendin aç. Bu araç Kariyer.net sayfasını kopyalamaz.",
    },
    {
      name: "Eleman.net",
      url: `https://www.eleman.net/is-ilanlari/istanbul`,
      note: "İstanbul ilanlarını kendin aç. Beğendiğin ilanı buraya yapıştır.",
    },
    {
      name: "Indeed",
      url: `https://tr.indeed.com/jobs?q=${q}&l=${place}`,
      note: "Siteyi kendin aç. Otomatik kopya yok.",
    },
    {
      name: "İşin Olsun",
      url: "https://isinolsun.com/",
      note: "Siteyi kendin aç. İstanbul ilanına bak, beğendiğini buraya yapıştır.",
    },
    {
      name: "Secretcv",
      url: "https://www.secretcv.com/is-ilanlari/istanbul-is-ilanlari",
      note: "İstanbul ilanlarını kendin aç. Bu araç Secretcv sayfasını kopyalamaz.",
    },
    {
      name: "Yenibiriş",
      url: "https://www.yenibiris.com/",
      note: "Siteyi kendin aç. Bu araç Yenibiriş sayfasını kopyalamaz.",
    },
    {
      name: "İŞKUR",
      url: "https://esube.iskur.gov.tr/",
      note: "Kendi e-Devlet girişinle bak. Bu araç hesap açmaz.",
    },
    {
      name: "LinkedIn'de kendin ara",
      url: `https://www.linkedin.com/jobs/search/?keywords=${q}&location=Istanbul%2C%20T%C3%BCrkiye`,
      note: "Misafir arama kapalıysa ilanlara buradan bak.",
    },
  ];
}
