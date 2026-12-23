const dayMs = 86400000;
const travessoHome = "https://travesso.co.il/#main";
const today = new Date();
const localToday = new Date(today.getTime() - today.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

function offsetDate(value, days) {
  return new Date(Date.parse(value) + days * dayMs).toISOString().slice(0, 10);
}

function setupDates(first, last, lead, minimumStay) {
  first.min = localToday;
  first.value = offsetDate(localToday, lead);
  function sync() {
    last.min = offsetDate(first.value || localToday, minimumStay);
    if (last.value < last.min) last.value = last.min;
  }
  last.value = offsetDate(first.value, Math.max(minimumStay, 3));
  first.addEventListener("input", sync);
  sync();
}

function hotelProviders(destination, start, end, guests) {
  const nights = (Date.parse(end) - Date.parse(start)) / dayMs;
  const expedia = {destination, startDate:start, endDate:end, adults:guests, rooms:1};
  return [
    ["Booking.com", "https://www.booking.com/searchresults.html", {ss:destination, checkin:start, checkout:end, group_adults:guests, no_rooms:1, group_children:0}],
    ["Expedia", "https://www.expedia.com/Hotel-Search", expedia],
    ["Hotels.com", "https://www.hotels.com/Hotel-Search", expedia],
    ["Agoda", "https://www.agoda.com/", {textToSearch:destination, checkIn:start, checkOut:end, los:nights, adults:guests, rooms:1}],
    ["Travesso", travessoHome]
  ];
}

setupDates($("#checkin"), $("#checkout"), 1, 1);
let hotelRequest;
let hotelView;
$("#hotelMode").addEventListener("change", event => {
  const area = event.target.value === "area";
  $("#hotelCityLabel").classList.toggle("hidden", area);
  $("#hotelQueryLabel").textContent = area ? "עיר או אזור" : "שם המלון";
  $("#destination").placeholder = area ? "למשל אילת או בנגקוק" : "למשל דן אילת";
});
$("#hotelSort").addEventListener("change", () => {
  if (hotelView) sortHotelCards(hotelView);
});

async function hotelData(path, input, signal) {
  const response = await fetch(path, {
    method:"POST", headers:{"Content-Type":"application/json"}, signal,
    body:JSON.stringify(input)
  });
  return {ok:response.ok, data:await response.json()};
}

$("#hotelForm").addEventListener("submit", async event => {
  event.preventDefault();
  hotelRequest?.abort();
  hotelRequest = new AbortController();
  hotelView = null;
  const {signal} = hotelRequest;
  const destination = $("#destination").value.trim();
  if (!destination) return;
  const from = $("#checkin").value;
  const to = $("#checkout").value;
  const adults = Number($("#guests").value);
  const mode = $("#hotelMode").value;
  const city = mode === "name" ? $("#hotelCity").value.trim() : "";
  const result = $("#hotelResults");
  const panel = resultLinks(result, destination, `${from} עד ${to} · ${adults} אורחים · חדר אחד`,
    localAndroid ? hotelProviders(destination, from, to, adults) : []);
  if (window.matchMedia("(max-width: 580px)").matches) {
    document.activeElement?.blur();
    result.scrollIntoView({block:"start"});
  }
  if (localAndroid) return;
  panel.remove();
  const travesso = addText(result, "a", "חפשו ישירות ב־Travesso");
  travesso.className = "agoda-direct";
  travesso.href = travessoHome;
  travesso.target = "_blank";
  travesso.rel = "noopener noreferrer";
  const entries = addText(result, "div", "מחפשים מלונות ומחירים…");
  try {
    const {ok,data} = await hotelData("/api/hotels", {destination, city, mode, from, to, adults}, signal);
    if (signal.aborted) return;
    if (data.error === "query") {
      entries.textContent = "בדקו שהשם כתוב במלואו ושהשהייה אורכת עד 90 לילות.";
      return;
    }
    if (!ok) throw new Error("Hotel search unavailable");
    renderHotelCards(entries, data, {destination,city,mode,from,to,adults}, signal);
  } catch {
    if (!signal.aborted) entries.textContent = "לא הצלחנו לקבל רשימת מלונות כרגע. נסו שוב בעוד רגע.";
  }
});

function hotelRateRows(container, offers, hotel, params, comparison = {}) {
  container.replaceChildren();
  const {agodaURL, rates} = comparison;
  const nights = (Date.parse(params.to) - Date.parse(params.from)) / dayMs;
  if (offers.some(offer => offer.via)) {
    addText(container, "p", `הצעות ל־${nights} לילות ול־${params.adults} אורחים בחדר אחד. המחיר והתנאים הסופיים מופיעים באתר ההזמנה.`);
  }
  const missing = ["Agoda","Booking.com","Travesso"].filter(seller =>
    !offers.some(offer => offer.seller === seller));
  if (missing.length) {
    const note = addText(container,"p",`אין כרגע מחיר להשוואה מ־${missing.join(" · ")} לתאריכים האלה.`);
    note.className = "hotel-rate-note";
  }
  const agodaFallback = hotelProviders(hotel.title, params.from, params.to, params.adults)
    .find(([label]) => label === "Agoda");
  const direct = new URL(agodaURL || agodaFallback[1]);
  if (!agodaURL) direct.search = new URLSearchParams({...agodaFallback[2],currency:"ILS"});
  const agoda = addText(container,"a",agodaURL ? "בדקו מחיר ישירות ב־Agoda" : "פתחו חיפוש ב־Agoda");
  agoda.className = "agoda-direct";
  agoda.href = direct.href;
  agoda.target = "_blank";
  agoda.rel = "noopener noreferrer";
  const agodaQuote = offers.some(offer => /^agoda(?:\.com)?$/i.test(offer.seller));
  if (agodaQuote) {
    const note = addText(container, "p", "המחיר של Agoda ברשימה מגיע מאתר השוואה. מחירי האתר והטבות החשבון מופיעים בעמוד של Agoda.");
    note.className = "hotel-rate-note";
  }
  if (!offers.length) {
    addText(container, "p", "כרגע לא נמצאו הצעות מספקי ההזמנות שנכללים בהשוואה לתאריכים האלה.");
    return;
  }
  for (const offer of offers) {
    const row = addText(container, "div", "");
    row.className = "hotel-offer";
    const company = addText(row, "div", "");
    const seller = /^agoda(?:\.com)?$/i.test(offer.seller) && offer.via
      ? `Agoda דרך ${offer.via}` : offer.seller;
    addText(company, "strong", seller).dir = "auto";
    const info = [offer.official && "אתר המלון", offer.refundable && "ביטול חינם",
      offer.breakfast && "כולל ארוחת בוקר"].filter(Boolean);
    if (info.length) addText(company, "small", info.join(" · "));
    if (offer.room) addText(company, "small", offer.room).dir = "auto";
    if (offer.via && seller === offer.seller) addText(company, "small", `מקור המחיר: ${offer.via}`).dir = "auto";
    if (offer.remarks?.length) addText(company, "small", offer.remarks.join(" · ")).dir = "auto";
    const price = addText(row, "div", "");
    addText(price, "strong", offer.total ? `${offer.total.text} לכל השהייה` : `${offer.nightly.text} ללילה`);
    if (offer.total && offer.nightly) addText(price, "small", `${offer.nightly.text} ללילה`);
    if (offer.taxIncluded) addText(price, "small", "כולל מסים לפי מקור המחיר");
    const exchange = rates?.[offer.currency];
    const amount = (offer.total ?? offer.nightly)?.amount;
    if (offer.currency !== "ILS" && Number.isFinite(exchange) && Number.isFinite(amount)) {
      addText(price, "small", `כ־₪${Math.round(amount * exchange).toLocaleString("he-IL")} ${offer.total ? "לכל השהייה" : "ללילה"}`);
    }
    if (offer.taxNote) addText(price, "small", `מסים ועמלות לפי הספק: ${offer.taxNote}`).dir = "auto";
    if (offer.url) {
      const link = addText(price, "a", "פרטי ההצעה");
      link.href = offer.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    }
  }
}

function hotelCard(hotel, params, signal, exchange) {
  const row = document.createElement("li");
  addListingImage(row, hotel.image);
  const info = addText(row, "div", "");
  addText(info, "strong", hotel.title).dir = "auto";
  if (hotel.location) addText(info, "small", hotel.location).dir = "auto";
  const rating = [hotel.rating !== null && `דירוג אורחים ${hotel.rating}/5`,
    hotel.hotelClass && `${hotel.hotelClass} כוכבים`].filter(Boolean);
  if (rating.length) addText(info, "small", rating.join(" · "));
  const cost = addText(row, "div", "");
  if (hotel.total) addText(cost, "strong", `החל מ־${hotel.total.text}`);
  if (hotel.total) addText(cost, "small", "לכל השהייה");
  if (hotel.nightly) addText(cost, hotel.total ? "small" : "strong", `${hotel.nightly.text} ללילה`);
  if (hotel.priceSeller) addText(cost, "small", hotel.priceSeller).dir = "auto";
  if (!hotel.total && !hotel.nightly) addText(cost, "small", "בדקו הצעות לתאריכים");
  const details = addText(row, "details", "");
  details.className = "hotel-price-details";
  addText(details, "summary", "השוואת מחירים בין אתרים");
  const offers = addText(details, "div", "");
  offers.setAttribute("aria-live", "polite");
  const initialOffers = hotel.rates ?? [];
  let loaded = !hotel.token;
  if (loaded) hotelRateRows(offers,initialOffers,hotel,params,{rates:exchange});
  let pending = false;
  details.addEventListener("toggle", async () => {
    if (!details.open || loaded || pending || signal.aborted) return;
    pending = true;
    offers.textContent = "טוענים מחירים לאותו מלון…";
    try {
      const {ok,data} = await hotelData("/api/hotel-offers", {...params,token:hotel.token,title:hotel.title}, signal);
      if (signal.aborted) return;
      if (!ok) throw new Error("Hotel offers unavailable");
      const comparison = [...data.offers,...initialOffers.filter(initial =>
        !data.offers.some(offer => offer.seller === initial.seller && (!initial.total || offer.total) &&
          (!initial.refundable || offer.refundable)))];
      const rates = {...exchange,...data.rates};
      hotelRateRows(offers,comparison,hotel,params,{...data,rates});
      const best = data.offers.find(offer => offer.total &&
        (offer.currency === "ILS" || Number.isFinite(data.rates?.[offer.currency])));
      if (best) {
        const bestTotal = best.total.amount * (best.currency === "ILS" ? 1 : data.rates[best.currency]);
        const previous = hotel.total && hotel.total.amount * (hotel.currency === "ILS" ? 1 : rates[hotel.currency]);
        if (!Number.isFinite(previous) || bestTotal < previous) {
          const amount = best.currency === "ILS" ? best.total.text : `כ־₪${Math.round(bestTotal).toLocaleString("he-IL")}`;
          cost.replaceChildren();
          addText(cost, "strong", `החל מ־${amount}`);
          addText(cost, "small", "לכל השהייה");
          addText(cost, "small", best.seller).dir = "auto";
          hotel.total = {amount:bestTotal,text:amount};
          hotel.currency = "ILS";
        }
      }
      loaded = true;
    } catch {
      if (!signal.aborted) {
        hotelRateRows(offers,initialOffers,hotel,params,{rates:exchange});
        addText(offers,"p","לא התקבלו הצעות נוספות. אפשר לסגור ולפתוח את ההשוואה כדי לנסות שוב.");
      }
    } finally {
      pending = false;
    }
  });
  return {hotel,row,details};
}

function sortableHotelPrice(hotel, rates, nights) {
  const currency = hotel.currency || "ILS";
  const multiplier = currency === "ILS" ? 1 : rates[currency];
  const amount = hotel.total?.amount ?? (hotel.nightly ? hotel.nightly.amount * nights : null);
  return Number.isFinite(multiplier) && Number.isFinite(amount) ? amount * multiplier : null;
}

function sortHotelCards(view) {
  const order = $("#hotelSort").value;
  const priced = order === "price-low" || order === "price-high";
  const named = view.params.mode === "name";
  const relevance = order === "relevance" && named;
  const matches = view.cards.filter(card => card.hotel.match);
  view.notice.classList.toggle("hidden", !relevance || matches.length > 0);
  const cards = [...view.cards];
  if (order === "rating") cards.sort((a,b) => (b.hotel.rating ?? -1) - (a.hotel.rating ?? -1));
  if (priced) {
    const direction = order === "price-low" ? 1 : -1;
    const nights = (Date.parse(view.params.to) - Date.parse(view.params.from)) / dayMs;
    cards.sort((a,b) => {
      const first = sortableHotelPrice(a.hotel, view.rates, nights);
      const second = sortableHotelPrice(b.hotel, view.rates, nights);
      if (first === null) return second === null ? 0 : 1;
      if (second === null) return -1;
      return direction * (first-second);
    });
  }
  view.matchHeading.classList.toggle("hidden", !relevance || !matches.length);
  view.matchList.classList.toggle("hidden", !relevance || !matches.length);
  view.otherHeading.textContent = relevance ? "מלונות נוספים" : "מלונות שנמצאו";
  const other = relevance ? cards.filter(card => !card.hotel.match) : cards;
  view.otherHeading.classList.toggle("hidden", !other.length);
  view.otherList.classList.toggle("hidden", !other.length);
  if (relevance) view.matchList.append(...matches.map(card => card.row));
  view.otherList.append(...other.map(card => card.row));
  view.sortNote.classList.toggle("hidden", !priced);
  view.count.textContent = `${cards.length} מלונות מוצגים`;
}

function addHotelPage(view, data) {
  Object.assign(view.rates, data.rates || {});
  let additions = 0;
  for (const hotel of data.hotels) {
    const identity = hotel.id || hotel.token || `${hotel.title}|${hotel.location}`;
    if (view.seen.has(identity)) continue;
    view.seen.add(identity);
    view.cards.push(hotelCard(hotel, view.params, view.signal, view.rates));
    additions++;
  }
  view.next = data.next || null;
  view.more.classList.toggle("hidden", !view.next);
  sortHotelCards(view);
  return additions;
}

async function moreHotels(view) {
  if (!view.next || view.signal.aborted) return;
  view.more.disabled = true;
  view.pageStatus.textContent = "טוענים מלונות נוספים…";
  try {
    const {ok,data} = await hotelData("/api/hotels", {...view.params,next:view.next}, view.signal);
    if (view.signal.aborted) return;
    if (!ok) throw new Error("Hotel page unavailable");
    const count = addHotelPage(view, data);
    view.pageStatus.textContent = count ? `נוספו ${count} מלונות.` : "העמוד הזה כבר כלול בתוצאות.";
  } catch {
    if (!view.signal.aborted) view.pageStatus.textContent = "לא ניתן לטעון עוד מלונות כרגע. נסו שוב.";
  } finally {
    view.more.disabled = false;
  }
}

function renderHotelCards(container, data, params, signal) {
  container.replaceChildren();
  if (!data.hotels.length) {
    addText(container, "p", "לא נמצאו מלונות. נסו להוסיף את שם העיר או לשנות את התאריכים.");
    return;
  }
  const notice = addText(container, "p", "לא נמצא מלון שתואם לשם. אפשר להוסיף עיר כדי לדייק.");
  addText(container, "p", "פתחו השוואת מחירים בכרטיס כדי לראות הצעות לאותו מלון. המחיר והתנאים עשויים להשתנות לפי החדר ואתר ההזמנה.");
  const count = addText(container, "p", "");
  const sortNote = addText(container, "p", "מיון לפי המחיר לכל השהייה, בהמרה משוערת לשקלים לפי הצורך. הצעות בלי מחיר להשוואה מופיעות בסוף.");
  sortNote.className = "hotel-sort-note";
  const matchHeading = addText(container, "h3", "מלונות שתואמים לשם");
  const matchList = addText(container, "ul", "");
  matchList.className = "product-offer-list";
  const otherHeading = addText(container, "h3", "");
  const otherList = addText(container, "ul", "");
  otherList.className = "product-offer-list";
  const actions = addText(container, "div", "");
  actions.className = "hotel-page-actions";
  const more = addText(actions, "button", "הציגו עוד מלונות");
  more.className = "offer-action";
  const pageStatus = addText(actions, "p", "");
  pageStatus.setAttribute("role", "status");
  const view = {params,signal,notice,count,sortNote,matchHeading,matchList,otherHeading,otherList,more,pageStatus,
    cards:[],seen:new Set(),rates:{},next:null};
  hotelView = view;
  more.addEventListener("click", () => moreHotels(view));
  addHotelPage(view, data);
  const firstMatch = view.cards.find(card => card.hotel.match);
  if (firstMatch) firstMatch.details.open = true;
}

