const $ = selector => document.querySelector(selector);
const $$ = selector => document.querySelectorAll(selector);
const localAndroid = location.hostname === "appassets.androidplatform.net";
let productSearchFilters = null;

function setView(view) {
  if (view !== "kosher" && typeof barcodeCamera !== "undefined" && barcodeCamera) {
    stopBarcodeCamera();
    $("#barcodeStatus").textContent = "המצלמה נסגרה.";
  }
  for (const button of $$(".nav-link")) {
    const active = button.dataset.view === view;
    $(`#${button.dataset.view}View`).classList.toggle("hidden", !active);
    button.classList.toggle("active", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  }
  window.scrollTo({top: 0});
}

function addText(parent, tag, value) {
  const element = document.createElement(tag);
  element.textContent = value;
  parent.append(element);
  return element;
}

function addListingImage(row, url) {
  if (!url) return;
  const image = document.createElement("img");
  image.alt = "";
  image.className = "listing-image";
  image.loading = "lazy";
  image.decoding = "async";
  image.referrerPolicy = "no-referrer";
  image.addEventListener("error", () => {
    image.remove();
    row.classList.remove("with-image");
  }, {once:true});
  row.classList.add("with-image");
  row.append(image);
  image.src = url;
}

function resultLinks(result, title, description, providers) {
  result.replaceChildren();
  result.classList.remove("hidden");
  addText(result, "h2", title).dir = "auto";
  addText(result, "p", description);
  const panel = addText(result, "div", "");
  panel.className = "hotel-links";
  for (const [label, address, parameters] of providers) {
    const url = new URL(address);
    if (parameters) url.search = new URLSearchParams(parameters);
    const link = addText(panel, "a", label);
    link.href = url.href;
    link.rel = "noopener noreferrer";
    if (!localAndroid) link.target = "_blank";
  }
  return panel;
}

function parseProduct(raw) {
  const value = raw.trim().replace(/\s+/g, " ");
  if (!value) return {query: ""};
  const candidate = /^www\./i.test(value) ? `https://${value}` : value;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(candidate)) return {query: value};
  try {
    const url = new URL(candidate);
    if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) return {query: ""};
    const segments = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);
    for (const autoId of ["dp", "gp", "itm"]) {
      if (segments[0] === autoId) return {query: "", url: url.href};
    }
    const slug = segments.find(part =>
      /^[\p{L}\p{N}][\p{L}\p{N} _.-]{4,180}$/u.test(part) &&
      (part.match(/[\p{L}\p{N}]+/gu) || []).length >= 2 &&
      !/^(?:product[s]?-page|store-page|product-details)$/i.test(part));
    return {query: slug?.replace(/\.(html?|aspx)$/i, "").replace(/[_-]+/g, " ") || "", url: url.href};
  } catch {
    return {query: ""};
  }
}

function orderProductOffers(sources, rates) {
  return sources.flatMap(source => source.offers.map(offer => {
    const rate = offer.currency === "ILS" ? 1 : rates[offer.currency];
    const comparablePrice = Number.isFinite(offer.amount) && Number.isFinite(rate) ? offer.amount * rate : null;
    return {...offer, marketplace:source.name, comparablePrice};
  })).sort((a,b) => (a.comparablePrice ?? Infinity) - (b.comparablePrice ?? Infinity));
}

function renderProductOffers(container, sources, rates = {}, filters) {
  container.replaceChildren();
  const offers = orderProductOffers(sources, rates).filter(offer => {
    if (!filters) return true;
    const title = offer.title.toLowerCase().split(/\bwith\b|[\s,](?:כולל|כוללת)\s/u,1)[0];
    return (!filters.maxIls || offer.comparablePrice !== null && offer.comparablePrice <= filters.maxIls) &&
      !filters.exclude?.some(word => title.includes(word.toLowerCase()));
  });
  const unavailable = sources.filter(source => source.status === "unavailable");
  if (unavailable.length) {
    addText(container, "p", `לא התקבלו נתונים מ־${unavailable.map(source => source.name).join(", ")}.`);
  }
  if (!offers.length) {
    addText(container, "p", filters?.maxIls || filters?.exclude?.length
      ? "לא נמצאו הצעות שמתאימות לתקציב ולסינון שביקשתם."
      : "לא נמצאו הצעות מתאימות עם מחיר. אפשר לנסות תמונה ברורה יותר או לציין שם ודגם.");
    return;
  }
  addText(container, "h3", "מוצרים מהזול ליקר");
  addText(container, "p", "מחיר המוצר כפי שהופיע בחיפוש לישראל. משלוח, מסים ותנאי מבצע עשויים לשנות את המחיר בקופה.");
  const list = addText(container, "ul", "");
  list.className = "product-offer-list";
  const ils = new Intl.NumberFormat("he-IL",{style:"currency",currency:"ILS"});
  for (const offer of offers) {
    const row = addText(list, "li", "");
    addListingImage(row, offer.image);
    const details = addText(row, "div", "");
    addText(details, "strong", offer.title).dir = "auto";
    const info = [offer.marketplace, offer.seller !== offer.marketplace && offer.seller,
      offer.origin && `נשלח מ־${offer.origin}`, offer.specialPrice && "מחיר ללקוחות חדשים"].filter(Boolean);
    addText(details, "small", info.join(" · ")).dir = "auto";
    const cost = addText(row, "div", "");
    addText(cost, "strong", offer.price).dir = "auto";
    if (offer.comparablePrice === null) {
      addText(cost, "small", "מחיר ללא השוואה");
    } else if (offer.currency !== "ILS") {
      addText(cost, "small", `כ־${ils.format(offer.comparablePrice)}`);
    }
    if (offer.url) {
      const link = addText(cost, "a", "פרטי המוצר");
      link.href = offer.url;
      link.rel = "noopener noreferrer";
      link.target = "_blank";
    }
  }
}

let activeSearch;

async function loadProductOffers(container, query, signal, visualMatch) {
  if (localAndroid) {
    addText(container, "p", "רשימת מחירים חיה זמינה דרך גרסת האתר.");
    const link = addText(container, "a", "פתיחת גרסת האתר");
    link.href = "https://metza-li-bezol-demo.lionehost.chatgpt.site/";
    return;
  }
  const filters = !visualMatch && productSearchFilters?.query === query ? productSearchFilters : null;
  try {
    const response = await fetch("/api/products", {
      method: "POST", headers: {"Content-Type": "application/json"},
      body: JSON.stringify({query, category:visualMatch?.category}), signal
    });
    const data = await response.json();
    if (signal.aborted) return;
    container.replaceChildren();
    if (data.error === "not_configured") {
      addText(container, "p", "חיבור המחירים ל־Temu, AliExpress וחנויות נוספות ממתין להפעלה.");
    } else if (data.error === "query") {
      addText(container, "p", "הזינו שם קצר או מספר דגם ברור.");
    } else if (response.ok && Array.isArray(data.sources)) {
      if (visualMatch?.features) {
        container.textContent = "משווים את תמונות המוצרים…";
        const ranked = await rankPhotoOffers(data.sources, visualMatch.features, signal).catch(() => data.sources);
        if (!signal.aborted) renderProductOffers(container, ranked, data.rates, filters);
      } else {
        renderProductOffers(container, data.sources, data.rates, filters);
        if (data.normalizedQuery) {
          const normalized = document.createElement("p");
          normalized.textContent = `חיפשנו גם לפי המונח ${data.normalizedQuery}`;
          container.prepend(normalized);
        }
      }
    } else {
      addText(container, "p", "לא הצלחנו לקבל מחירים כרגע. נסו שוב בעוד רגע.");
    }
  } catch {
    if (!signal.aborted) container.textContent = "לא הצלחנו לקבל מחירים כרגע. בדקו את החיבור ונסו שוב.";
  }
}

function searchProducts(visualMatch) {
  activeSearch?.abort();
  activeSearch = new AbortController();
  const {query, url} = visualMatch ? {query: visualMatch.query} : parseProduct($("#query").value);
  const providers = url ? [["פתחו את הקישור המקורי", url]] : [];
  const description = visualMatch ? (visualMatch.fromText ? "חיפוש לפי הכיתוב שזוהה בתמונה."
    : `חיפוש לפי התמונה · סוג מוצר שזוהה: ${visualMatch.label}`)
    : query ? "תוצאות מ־Temu, AliExpress וחנויות נוספות."
    : "הזינו שם מוצר או מספר דגם כדי לחפש הצעות.";
  const result = $("#results");
  const panel = resultLinks(result, visualMatch?.label || query || "צריך שם מוצר או דגם", description, providers);
  if (!providers.length) panel.remove();
  if (query) {
    const offers = addText(result, "div", "מחפשים מחירים…");
    offers.setAttribute("role", "status");
    offers.className = "product-results";
    if (localAndroid) offers.textContent = "";
    loadProductOffers(offers, query, activeSearch.signal, visualMatch);
    const save = addText(result, "button", savedQueries.includes(query) ? "החיפוש שמור" : "שמירת החיפוש");
    save.className = "offer-action";
    save.disabled = savedQueries.includes(query);
    save.addEventListener("click", () => {
      savedQueries = [query, ...savedQueries].slice(0, 50);
      storeSaved();
      save.textContent = "החיפוש שמור";
      save.disabled = true;
    });
  }
}

function readSaved() {
  try {
    const parsed = JSON.parse(localStorage.getItem("metza-saved-queries") || "[]");
    return Array.isArray(parsed) ? parsed.filter(item => typeof item === "string").slice(0, 50) : [];
  } catch {
    return [];
  }
}

let savedQueries = readSaved();
let savedFilter = "";

function storeSaved() {
  try { localStorage.setItem("metza-saved-queries", JSON.stringify(savedQueries)); } catch {}
  renderSaved();
}

function renderSaved() {
  $("#savedCount").textContent = savedQueries.length;
  const grid = $("#savedGrid");
  grid.replaceChildren();
  const words = savedFilter.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
  const shown = savedQueries.filter(query => words.every(word => query.toLowerCase().includes(word)));
  if (!savedQueries.length) addText(grid, "p", "אין עדיין חיפושים שמורים.");
  else if (!shown.length) addText(grid, "p", "לא נמצאו חיפושים שמורים שמתאימים לבקשה.");
  for (const query of shown) {
    const card = addText(grid, "article", "");
    card.className = "hotel-card";
    addText(card, "h2", query).dir = "auto";
    const actions = addText(card, "div", "");
    actions.className = "photo-actions";
    const open = addText(actions, "button", "פתחו חיפוש");
    open.className = "offer-action";
    open.addEventListener("click", () => {
      $("#query").value = query;
      setView("search");
      searchProducts();
      $("#results").scrollIntoView();
    });
    const remove = addText(actions, "button", "הסרה");
    remove.className = "offer-action";
    remove.addEventListener("click", () => {
      savedQueries = savedQueries.filter(item => item !== query);
      storeSaved();
      if (!$("#results").classList.contains("hidden")) searchProducts();
    });
  }
}

$("#query").addEventListener("input", () => { productSearchFilters = null; });
$("#searchForm").addEventListener("submit", event => {
  event.preventDefault();
  searchProducts();
  $("#results").scrollIntoView({behavior:"smooth"});
});
for (const suggestion of $$(".quick-searches button")) {
  suggestion.addEventListener("click", () => {
    $("#query").value = suggestion.dataset.query;
    $("#searchForm").requestSubmit();
  });
}
for (const button of $$(".nav-link")) {
  button.addEventListener("click", () => setView(button.dataset.view));
}
$(".topbar .brand").addEventListener("click", event => {
  event.preventDefault();
  setView("search");
});
renderSaved();

if ("serviceWorker" in navigator && location.protocol === "https:" && !localAndroid) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}
