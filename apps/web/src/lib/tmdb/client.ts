import { unstable_cache } from "next/cache";

const TMDB_BASE = "https://api.themoviedb.org/3";

async function fetchTmdb(path: string, query: URLSearchParams) {
  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) throw new Error("Missing TMDB_API_KEY");
  const url = `${TMDB_BASE}${path}?${query.toString()}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${apiKey}` },
    next: { revalidate: 60 * 60 },
  });
  if (!res.ok) throw new Error("TMDB request failed");
  return res.json();
}

export const cachedTmdb = unstable_cache(fetchTmdb, ["tmdb"], {
  revalidate: 60 * 60,
});
