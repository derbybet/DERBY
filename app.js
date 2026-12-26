(() => {
  const languageButton = document.getElementById("languageToggle");
  const themeButton = document.getElementById("themeToggle");
  let language = "fa";

  function setLanguage(nextLanguage) {
    language = nextLanguage;
    document.documentElement.lang = language;
    document.documentElement.dir = language === "fa" ? "rtl" : "ltr";
    document.querySelectorAll("[data-fa][data-en]").forEach((element) => {
      element.textContent = element.dataset[language];
    });
    languageButton.textContent = language === "fa" ? "EN" : "FA";
  }

  languageButton?.addEventListener("click", () => {
    setLanguage(language === "fa" ? "en" : "fa");
  });

  themeButton?.addEventListener("click", () => {
    const light = document.body.classList.toggle("light");
    themeButton.textContent = light ? "☀" : "☾";
  });
})();