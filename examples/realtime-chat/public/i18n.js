const languages = [
  ["zh", "中文"], ["en", "English"], ["fr", "Français"], ["de", "Deutsch"],
  ["ru", "Русский"], ["es", "Español"], ["it", "Italiano"], ["ar", "العربية"],
  ["ja", "日本語"], ["ko", "한국어"], ["th", "ไทย"], ["ms", "Bahasa Melayu"],
  ["vi", "Tiếng Việt"], ["hi", "हिन्दी"], ["id", "Bahasa Indonesia"],
];

// Keep the standalone example independent of the account and workspace UI.
const catalogs = {
  "zh": {
    "nav.useCases": "应用场景",
    "nav.avatars": "实时数字人",
    "nav.developers": "开发者中心",
    "language.label": "语言"
  },
  "en": {
    "nav.useCases": "Use cases",
    "nav.avatars": "real-time Avatars",
    "nav.developers": "Developer Center",
    "language.label": "Language"
  },
  "fr": {
    "nav.useCases": "Cas d’usage",
    "nav.avatars": "Avatars en temps réel",
    "nav.developers": "Espace développeur",
    "language.label": "Langue"
  },
  "de": {
    "nav.useCases": "Anwendungsfälle",
    "nav.avatars": "Echtzeit-Avatare",
    "nav.developers": "Entwicklerzentrum",
    "language.label": "Sprache"
  },
  "ru": {
    "nav.useCases": "Сценарии",
    "nav.avatars": "Аватары реального времени",
    "nav.developers": "Центр разработчика",
    "language.label": "Язык"
  },
  "es": {
    "nav.useCases": "Casos de uso",
    "nav.avatars": "Avatares en tiempo real",
    "nav.developers": "Centro de desarrolladores",
    "language.label": "Idioma"
  },
  "it": {
    "nav.useCases": "Casi d’uso",
    "nav.avatars": "Avatar in tempo reale",
    "nav.developers": "Centro sviluppatori",
    "language.label": "Lingua"
  },
  "ar": {
    "nav.useCases": "حالات الاستخدام",
    "nav.avatars": "الشخصيات الرقمية في الوقت الحقيقي",
    "nav.developers": "مركز المطورين",
    "language.label": "اللغة"
  },
  "ja": {
    "nav.useCases": "利用シーン",
    "nav.avatars": "アバター",
    "nav.developers": "開発者センター",
    "language.label": "言語"
  },
  "ko": {
    "nav.useCases": "사용 사례",
    "nav.avatars": "실시간 아바타",
    "nav.developers": "개발자 센터",
    "language.label": "언어"
  },
  "th": {
    "nav.useCases": "กรณีใช้งาน",
    "nav.avatars": "อวตาร",
    "nav.developers": "ศูนย์นักพัฒนา",
    "language.label": "ภาษา"
  },
  "ms": {
    "nav.useCases": "Kes penggunaan",
    "nav.avatars": "Avatar masa nyata",
    "nav.developers": "Pusat pembangun",
    "language.label": "Bahasa"
  },
  "vi": {
    "nav.useCases": "Trường hợp sử dụng",
    "nav.avatars": "Nhân vật số thời gian thực",
    "nav.developers": "Trung tâm nhà phát triển",
    "language.label": "Ngôn ngữ"
  },
  "hi": {
    "nav.useCases": "उपयोग",
    "nav.avatars": "डिजिटल रीयल-टाइम अवतार",
    "nav.developers": "डेवलपर केंद्र",
    "language.label": "भाषा"
  },
  "id": {
    "nav.useCases": "Kasus penggunaan",
    "nav.avatars": "Avatar real-time",
    "nav.developers": "Pusat pengembang",
    "language.label": "Bahasa"
  }
};

function detectLanguage() {
  const requested = new URLSearchParams(globalThis.location?.search || "").get("lang");
  if (requested && Object.hasOwn(catalogs, requested)) return requested;
  let saved;
  try { saved = localStorage.getItem("kasamila_portal_language"); } catch {}
  if (saved && Object.hasOwn(catalogs, saved)) return saved;
  for (const raw of navigator.languages || [navigator.language]) {
    const code = raw.toLowerCase().split("-")[0];
    if (Object.hasOwn(catalogs, code)) return code;
  }
  return "en";
}

let currentLanguage = detectLanguage();
export function t(key) { return catalogs[currentLanguage]?.[key] || catalogs.en[key] || catalogs.zh[key] || key; }
export function language() { return currentLanguage; }

export function localizedPortalUrl(href, base, locale = currentLanguage) {
  const url = new URL(href, base);
  if (url.origin !== new URL(base).origin || !/^\/(?:portal|experience|developers|partners|pricing|workspace)(?:\/|$)/.test(url.pathname)) return href;
  if (!Object.hasOwn(catalogs, locale)) return href;
  url.searchParams.set("lang", locale);
  return url.pathname + url.search + url.hash;
}
function applyTranslations() {
  document.documentElement.lang = currentLanguage === "zh" ? "zh-CN" : currentLanguage;
  document.documentElement.dir = currentLanguage === "ar" ? "rtl" : "ltr";
  document.querySelectorAll("[data-i18n]").forEach(node => {
    node.textContent = t(node.dataset.i18n);
  });
  document.querySelectorAll(".language-control select").forEach(node => { node.value = currentLanguage; });
}

export function initI18n() {
  document.querySelectorAll(".language-control select").forEach(select => {
    select.replaceChildren(...languages.map(([code, label]) => new Option(label, code)));
    select.addEventListener("change", () => {
      currentLanguage = select.value;
      try { localStorage.setItem("kasamila_portal_language", currentLanguage); } catch {}
      applyTranslations();
      window.dispatchEvent(new Event("kasamila:language-changed"));
    });
  });
  applyTranslations();
}
