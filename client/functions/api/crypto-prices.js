export async function onRequestGet() {
  const headers = {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "access-control-allow-origin": "*"
  };

  try {
    // Nobitex returns RLS (rial) prices for all available rial markets.
    const response = await fetch("https://apiv2.nobitex.ir/market/stats?dstCurrency=rls", {
      headers: { "accept": "application/json" },
      cf: { cacheTtl: 0, cacheEverything: false }
    });
    if (!response.ok) throw new Error("Nobitex unavailable");
    const market = await response.json();
    if (market?.status !== "ok" || !market?.stats) throw new Error("Invalid Nobitex response");

    const stats = market.stats;
    const findPrice = (...keys) => {
      for (const key of keys) {
        const item = stats[key];
        const value = Number(item?.latest || item?.bestSell || item?.bestBuy);
        if (Number.isFinite(value) && value > 0) return value;
      }
      return null;
    };

    const prices = {
      USDT: findPrice("usdt-rls"),
      TRX: findPrice("trx-rls"),
      PEPE: findPrice("pepe-rls"),
      BNB: findPrice("bnb-rls"),
      SOL: findPrice("sol-rls"),
      XRP: findPrice("xrp-rls")
    };

    // CoinGecko is a fallback only for assets not listed in Nobitex's RLS markets.
    const missing = Object.entries(prices).filter(([, value]) => !value).map(([symbol]) => symbol);
    if (missing.length && prices.USDT) {
      try {
        const ids = { TRX:"tron", PEPE:"pepe", BNB:"binancecoin", SOL:"solana", XRP:"ripple" };
        const fallbackSymbols = missing.filter(symbol => ids[symbol] && symbol !== "USDT");
        if (fallbackSymbols.length) {
          const idList = fallbackSymbols.map(symbol => ids[symbol]).join(",");
          const fallbackResponse = await fetch(
            "https://api.coingecko.com/api/v3/simple/price?ids=" + idList + "&vs_currencies=usd",
            { headers: { "accept": "application/json" }, cf: { cacheTtl: 30 } }
          );
          if (fallbackResponse.ok) {
            const fallback = await fallbackResponse.json();
            const symbolToId = { TRX:"tron", PEPE:"pepe", BNB:"binancecoin", SOL:"solana", XRP:"ripple" };
            for (const symbol of fallbackSymbols) {
              const usd = Number(fallback?.[symbolToId[symbol]]?.usd);
              if (Number.isFinite(usd) && usd > 0) prices[symbol] = usd * prices.USDT;
            }
          }
        }
      } catch {
        // Keep valid direct Nobitex prices; missing assets are reported below.
      }
    }

    return new Response(JSON.stringify({
      prices,
      unavailable: Object.entries(prices).filter(([, value]) => !value).map(([symbol]) => symbol),
      currency: "IRR",
      source: "Nobitex rial markets; CoinGecko fallback where needed",
      updatedAt: new Date().toISOString()
    }), { status: 200, headers });
  } catch {
    return new Response(JSON.stringify({ error: "rial_market_price_unavailable" }), { status: 503, headers });
  }
}
