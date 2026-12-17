export async function onRequestGet({ request, env }) {
  const params = new URL(request.url).searchParams;
  const term = (params.get("q") || "").trim();
  const genre = params.get("genre") || "";
  const id = params.get("id") || "";
  if (
    term.length > 150 ||
    (id && !/^\d+$/.test(id)) ||
    !["", "hiphop", "house", "pop", "electronic"].includes(genre)
  )
    return Response.json({ error: "Invalid music search." }, { status: 400 });
  const url = new URL("https://api.jamendo.com/v3.0/tracks/");
  url.search = new URLSearchParams({
    client_id: env?.JAMENDO_CLIENT_ID || "7c5b5841",
    format: "json",
    limit: "24",
    audioformat: "mp32",
    ccnd: "false",
    ccnc: "false",
    ccsa: "false",
  });
  if (id) url.searchParams.set("id", id);
  else if (term) url.searchParams.set("search", term);
  if (genre) url.searchParams.set("tags", genre);
  if (term || genre) url.searchParams.set("boost", "popularity_month");
  else url.searchParams.set("order", "popularity_month");
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw Error(`Jamendo returned HTTP ${response.status}.`);
    const data = await response.json();
    if (data.headers?.status !== "success")
      throw Error("Jamendo could not complete the request.");
    const tracks = (data.results || [])
      .filter(
        (t) =>
          t.id &&
          t.name &&
          /^https:\/\//.test(t.audio || "") &&
          /^https?:\/\/creativecommons\.org\/licenses\/by\/[\d.]+\/?$/i.test(
            t.license_ccurl || "",
          ),
      )
      .map((t) => ({
        provider: "jamendo",
        id: String(t.id),
        title: t.name,
        artist: t.artist_name,
        duration: Number(t.duration),
        audioUrl: t.audio,
        artwork: t.image,
        license: t.license_ccurl.replace(/^http:/, "https:"),
        url: t.shareurl,
      }));
    return Response.json(
      { tracks },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return Response.json(
      { error: error.message || "Music library unavailable." },
      { status: 502 },
    );
  }
}
