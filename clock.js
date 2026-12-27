(() => {
  const formatDate = new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "medium"
  });
  const formatTime = new Intl.DateTimeFormat("fa-IR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  });

  function mountClock() {
    document.querySelectorAll(".topbar .top-actions").forEach((actions) => {
      if (actions.querySelector(".live-date-time")) return;
      const clock = document.createElement("div");
      clock.className = "live-date-time";
      clock.setAttribute("aria-label", "تاریخ و ساعت محلی");
      clock.innerHTML = '<span class="live-clock-date"></span><span class="live-clock-time"></span>';
      const firstControl = actions.firstElementChild;
      actions.insertBefore(clock, firstControl);
      const dateNode = clock.querySelector(".live-clock-date");
      const timeNode = clock.querySelector(".live-clock-time");
      const update = () => {
        const now = new Date();
        dateNode.textContent = formatDate.format(now);
        timeNode.textContent = formatTime.format(now);
      };
      update();
      window.setInterval(update, 1000);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountClock, { once: true });
  } else {
    mountClock();
  }
})();