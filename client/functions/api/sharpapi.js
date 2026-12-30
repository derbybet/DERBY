function json(body, status = 503) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store"
    }
  });
}

// External sports-data providers are intentionally disconnected.
// This endpoint makes no outbound requests and reads no API credentials.
export async function onRequestGet() {
  return json({
    connected: false,
    error: "اتصال سرویس‌های API مسابقات غیرفعال شده است.",
    code: "sports_api_disconnected"
  });
}
