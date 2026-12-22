export function refuseCrossSite(request: Request): Response | null {
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") {
    return Response.json({ error: "Bu istek yalnızca uygulamanın kendi sayfasından kabul edilir." }, { status: 403 });
  }
  return null;
}

export async function readJson(request: Request): Promise<unknown> {
  const text = await request.text();
  if (text.length > 40_000) throw new Error("Gönderilen metin çok uzun.");
  return JSON.parse(text) as unknown;
}
