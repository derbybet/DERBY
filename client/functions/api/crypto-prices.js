export async function onRequestGet() {
  const headers = {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "public, max-age=30, s-maxage=30",
    "access-control-allow-origin": "*"
  };

  try {
    const [marketResponse, coinResponse] = await Promise.all([
      fetch("https://apiv2.nobitex.ir/market/stats?srcCurrency=usdt&dstCurrency=rls", {
        headers: { "accept": "application/json" }
      }),
      fetch("https://api.coingecko.com/api/v3/simple/price?ids=tron,pepe,binancecoin,solana,ripple&vs_currencies=usd", {
        headers: { "accept": "application/json" }
      })
    ]);

    if (!marketResponse.ok || !coinResponse.ok) {
      return new Response(JSON.stringify({ error: "price_provider_unavailable" }), { status: 503, headers });
    }

    const market = await marketResponse.json();
    const coins = await coinResponse.json();
    const usdtIrr = Number(market?.stats?.["usdt-rls"]?.latest || market?.stats?.["usdt-rls"]?.bestSell);

    if (market?.status !== "ok" || !Number.isFinite(usdtIrr) || usdtIrr <= 0) {
      return new Response(JSON.stringify({ error: "rial_market_price_unavailable" }), { status: 503, headers });
    }

    const prices = {
      USDT: usdtIrr,
      TRX: Number(coins?.tron?.usd) * usdtIrr,
      PEPE: Number(coins?.pepe?.usd) * usdtIrr,
      BNB: Number(coins?.binancecoin?.usd) * usdtIrr,
      SOL: Number(coins?.solana?.usd) * usdtIrr,
      XRP: Number(coins?.ripple?.usd) * usdtIrr
    };

    if (Object.values(prices).some(value => !Number.isFinite(value) || value <= 0)) {
      return new Response(JSON.stringify({ error: "coin_price_unavailable" }), { status: 503, headers });
    }

    return new Response(JSON.stringify({
      prices,
      usdtIrr,
      currency: "IRR",
      source: "Nobitex USDT/IRR + CoinGecko USD spot prices",
      updatedAt: new Date().toISOString()
    }), { status: 200, headers });
  } catch {
    return new Response(JSON.stringify({ error: "price_fetch_failed" }), { status: 503, headers });
  }
}
