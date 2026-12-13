const route = {
  fromCountry: $("#flightFromCountry"), toCountry: $("#flightToCountry"),
  from: $("#flightFrom"), to: $("#flightTo"),
  depart: $("#flightDepart"), back: $("#flightReturn")
};
const flightPrice = new Intl.NumberFormat("he-IL", {style:"currency", currency:"ILS", maximumFractionDigits:2});
const regionNames = new Intl.DisplayNames(["he"], {type:"region"});
const airportLabels = {
  TLV:"נתב״ג", ETM:"רמון – אילת", HFA:"חיפה", BKK:"בנגקוק – סוברנבהומי",
  DMK:"בנגקוק – דון מואנג", HKT:"פוקט", CNX:"צ׳יאנג מאי", USM:"קו סמוי", KBV:"קראבי"
};
let airportsByCountry = {};
let flightRequest;

function updateAirports(country, select, preferred) {
  const airports = airportsByCountry[country.value] || [];
  select.replaceChildren(new Option("בחרו שדה תעופה", ""));
  for (const [code, city, name] of airports) {
    const label = airportLabels[code] || (city && !name.toLowerCase().includes(city.toLowerCase()) ? `${city} – ${name}` : name);
    select.add(new Option(`${label} (${code})`, code));
  }
  select.disabled = !airports.length;
  if (preferred && airports.some(([code]) => code === preferred)) select.value = preferred;
}

async function setupAirports() {
  try {
    const response = await fetch("./airports.json");
    if (!response.ok) throw new Error("Airports unavailable");
    airportsByCountry = await response.json();
    const regions = Object.keys(airportsByCountry)
      .map(code => [code, regionNames.of(code)])
      .sort((a,b) => a[1].localeCompare(b[1], "he"));
    for (const select of [route.fromCountry, route.toCountry]) {
      for (const [code, label] of regions) select.add(new Option(label, code));
    }
    route.fromCountry.value = "IL";
    updateAirports(route.fromCountry, route.from, "TLV");
    $("#findFlights").disabled = false;
    $("#flightToIsrael").disabled = false;
    $("#airportStatus").textContent = "רשימת שדות עם טיסות סדירות לפי OurAirports. הזמינות בפועל תלויה במסלול ובתאריכים.";
  } catch {
    $("#airportStatus").textContent = "לא הצלחנו לטעון את רשימת שדות התעופה. רעננו את הדף ונסו שוב.";
  }
}

setupDates(route.depart, route.back, 7, 0);
route.fromCountry.addEventListener("change", () => updateAirports(route.fromCountry, route.from));
route.toCountry.addEventListener("change", () => updateAirports(route.toCountry, route.to));
$("#flightToIsrael").addEventListener("click", () => {
  route.toCountry.value = "IL";
  updateAirports(route.toCountry, route.to, "TLV");
  if (route.fromCountry.value === "IL") {
    route.fromCountry.value = "";
    updateAirports(route.fromCountry, route.from);
  }
  route.fromCountry.focus();
});
$("#flightType").addEventListener("change", event => {
  const oneWay = event.target.value === "one";
  $("#flightReturnLabel").classList.toggle("hidden", oneWay);
  route.back.disabled = oneWay;
  route.back.required = !oneWay;
});
const airportsReady = setupAirports();

function flightRows(result, offers) {
  if (!offers.length) {
    result.textContent = "לא נמצאו הצעות מהספקים שנבחרו. נסו תאריך אחר, שדה תעופה אחר או חיפוש עם עצירות.";
    return;
  }
  result.replaceChildren();
  addText(result, "p", "המחיר לכל הנוסעים, מהזול ליקר. בדקו כבודה ותנאי שינוי לפני הזמנה.");
  const list = addText(result, "ul", "");
  list.className = "product-offer-list";
  for (const offer of offers) {
    const row = addText(list, "li", "");
    const detail = addText(row, "div", "");
    addText(detail, "strong", offer.airlines.join(" · ")).dir = "auto";
    offer.legs.forEach((leg, index) => {
      const stops = leg.stops === 0 ? "ישירה" : `${leg.stops} עצירות`;
      addText(detail, "small", `${index === 0 ? "הלוך" : "חזור"} · ${leg.from} ${leg.depart} – ${leg.to} ${leg.arrive} · ${stops}`);
    });
    const booking = addText(row, "div", "");
    addText(booking, "strong", flightPrice.format(offer.price));
    addText(booking, "small", offer.isAirline ? `${offer.seller} · הזמנה מחברת תעופה` : offer.seller).dir = "auto";
    if (offer.url) {
      const link = addText(booking, "a", "פרטי ההצעה");
      link.href = offer.url;
      link.rel = "noopener noreferrer";
      if (!localAndroid) link.target = "_blank";
    }
  }
}

$("#flightForm").addEventListener("submit", async event => {
  event.preventDefault();
  flightRequest?.abort();
  flightRequest = new AbortController();
  const {signal} = flightRequest;
  const from = route.from.value;
  const to = route.to.value;
  const depart = route.depart.value;
  const back = route.back.disabled ? "" : route.back.value;
  const adults = Number($("#flightAdults").value);
  const result = $("#flightResults");
  result.replaceChildren();
  result.classList.remove("hidden");
  if (!from || !to || from === to) {
    addText(result, "p", "בחרו שני שדות תעופה שונים.");
    return;
  }
  const title = addText(result, "h2", `${regionNames.of(route.fromCountry.value)} אל ${regionNames.of(route.toCountry.value)}`);
  title.dir = "auto";
  addText(result, "p", `${from} – ${to} · ${depart}${back ? ` עד ${back}` : ""} · ${adults} נוסעים`);
  const offers = addText(result, "div", "");
  if (localAndroid) {
    const link = addText(offers, "a", "פתחו את האתר להצגת הצעות הטיסה");
    link.href = "https://metza-li-bezol-demo.lionehost.chatgpt.site/";
    return;
  }
  offers.textContent = "מחפשים טיסות ומחירים…";
  try {
    const response = await fetch("/api/flights", {
      method:"POST", headers:{"Content-Type":"application/json"}, signal,
      body:JSON.stringify({from, to, depart, back, adults, direct:$("#flightDirect").checked})
    });
    const data = await response.json();
    if (signal.aborted) return;
    if (!response.ok) throw new Error("Flight search unavailable");
    flightRows(offers, data.offers);
  } catch {
    if (!signal.aborted) offers.textContent = "ספק החיפוש לא החזיר מחירים כרגע. נסו שוב בעוד רגע.";
  }
});
