export async function geocodeAddress(
  address: string
): Promise<{ lat: number; lng: number } | null> {
  const tryFetch = async (q: string) => {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "SiteRegisterApp/1.0 (real estate development tracker)",
      },
    });
    if (!res.ok) return null;
    const arr = (await res.json()) as Array<{ lat: string; lon: string }>;
    return arr && arr[0] ? { lat: parseFloat(arr[0].lat), lng: parseFloat(arr[0].lon) } : null;
  };

  let result = await tryFetch(address);
  if (!result && !/usa|united states/i.test(address)) {
    result = await tryFetch(`${address}, USA`);
  }
  return result;
}
