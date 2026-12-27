(() => {
  const dateFormatter = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    timeZone: "Asia/Tehran", year: "numeric", month: "long", day: "numeric"
  });
  const timeFormatter = new Intl.DateTimeFormat("fa-IR", {
    timeZone: "Asia/Tehran", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false
  });

  function updateClocks() {
    const now = new Date();
    document.querySelectorAll(".live-date-time").forEach((clock) => {
      const date = clock.querySelector(".live-clock-date");
      const time = clock.querySelector(".live-clock-time");
      if (date) date.textContent = dateFormatter.format(now);
      if (time) time.textContent = timeFormatter.format(now);
    });
  }

  updateClocks();
  window.setInterval(updateClocks, 1000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) updateClocks();
  });
})();