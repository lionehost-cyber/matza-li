const assistantExamples = {
  search: "סטרימר לנטפליקס עד 300 שקל, בלי שלטים וכבלים",
  hotels: "מלונות בפוקט מ־18.1 עד 25.1 ל־2 אורחים, מהזול ליקר",
  flights: "טיסה ישירה מישראל לתאילנד ב־18.1 לשני נוסעים",
  kosher: "מסעדות כשרות בפוקט",
  saved: "מצאו את החיפוש השמור שלי על אוזניות"
};

function applyAssistantField(selector, value, event) {
  if (value === undefined || value === "") return false;
  const field = $(selector);
  if (field instanceof HTMLSelectElement && !Array.from(field.options).some(option => option.value === String(value))) {
    return false;
  }
  if (field.type === "date" && field.min && value < field.min) return false;
  field.value = String(value);
  if (event) field.dispatchEvent(new Event(event,{bubbles:true}));
  return true;
}

function applyAssistantFlightLeg(countryField, airportField, country, airport, city) {
  if (!country && !airport && !city) return false;
  const normalize = value => value.toLowerCase().normalize("NFKD").replace(/\p{M}/gu,"").trim();
  const requestedCity = city ? normalize(city) : "";
  const regions = Object.entries(airportsByCountry);
  const region = regions.find(([code]) => code === country) ||
    (airport && regions.find(([,airports]) => airports.some(([code]) => code === airport)));
  if (!region) return false;
  const [regionCode, airfields] = region;
  const matchingCities = requestedCity ? airfields.filter(([,name]) => normalize(name) === requestedCity) : [];
  const exact = airport || (matchingCities.length === 1 ? matchingCities[0][0] : "");
  countryField.value = regionCode;
  updateAirports(countryField,airportField,exact);
  return true;
}

async function applyAssistantFields(section, fields) {
  if (section === "search") {
    if (!applyAssistantField("#query",fields.query)) return "";
    const exclude = fields.exclude || [];
    productSearchFilters = {query:fields.query,maxIls:fields.maxIls,exclude};
    return [
      "מילאנו את שם המוצר.",
      fields.maxIls && `תקציב מוצר עד ₪${fields.maxIls.toLocaleString("he-IL")}.`,
      exclude.length && `ללא ${exclude.join(", ")}.`,
      "בדקו את הפרטים ולחצו על חפשו מוצר."
    ].filter(Boolean).join(" ");
  }
  if (section === "saved") {
    if (!fields.query) return "";
    savedFilter = fields.query;
    renderSaved();
    return `סיננו את החיפושים השמורים לפי ״${fields.query}״.`;
  }
  if (section === "hotels") {
    const found = [
      applyAssistantField("#hotelMode",fields.mode,"change"),
      applyAssistantField("#destination",fields.destination),
      applyAssistantField("#hotelCity",fields.city),
      applyAssistantField("#checkin",fields.from,"input"),
      applyAssistantField("#checkout",fields.to),
      applyAssistantField("#guests",fields.adults),
      fields.cheapest && applyAssistantField("#hotelSort","price-low","change")
    ].some(Boolean);
    return found ? "מילאנו את הפרטים שזוהו. בדקו את היעד, התאריכים והאורחים לפני החיפוש." : "";
  }
  if (section === "flights") {
    await airportsReady;
    const found = [
      applyAssistantFlightLeg(route.fromCountry,route.from,fields.fromCountry,fields.fromAirport,fields.fromCity),
      applyAssistantFlightLeg(route.toCountry,route.to,fields.toCountry,fields.toAirport,fields.toCity),
      applyAssistantField("#flightType",fields.flightType,"change"),
      applyAssistantField("#flightDepart",fields.depart,"input"),
      fields.flightType !== "one" && applyAssistantField("#flightReturn",fields.back),
      applyAssistantField("#flightAdults",fields.adults),
      typeof fields.direct === "boolean"
    ].some(Boolean);
    if (typeof fields.direct === "boolean") $("#flightDirect").checked = fields.direct;
    const hasAirports = route.from.value && route.to.value;
    return found ? (hasAirports ? "מילאנו את פרטי הטיסה. בדקו את התאריכים והנוסעים לפני החיפוש."
      : "מילאנו את הפרטים שזוהו. בחרו את שדות התעופה החסרים ובדקו את התאריכים.") : "";
  }
  if (fields.barcode) {
    applyAssistantField("#kosherBarcode",fields.barcode);
    $("#jumpToBarcode").click();
    return "מילאנו את הברקוד. לחצו על בדקו את המוצר כדי לבדוק במאגר.";
  }
  const found = [
    applyAssistantField("#kosherCountry",fields.country,"input"),
    applyAssistantField("#kosherCity",fields.city),
    applyAssistantField("#kosherType",fields.type,"change"),
    applyAssistantField("#kosherProduct",fields.product)
  ].some(Boolean);
  return found ? "מילאנו את הפרטים. לחצו על חפשו אוכל כשר כדי לבדוק במקורות הזמינים." : "";
}

const assistantInputSelectors = {search:"#query",hotels:"#destination",kosher:"#kosherProduct"};

function mountSearchAssistant(toggle) {
  const section = toggle.dataset.assistant;
  const target = toggle.closest(".search-row, .hotel-controls") || toggle.closest(".search-actions");
  const group = document.createElement("div");
  group.className = "search-assistant hidden";
  const id = `assistant-${section}`;
  group.id = `${id}-panel`;
  toggle.setAttribute("aria-controls",group.id);
  toggle.setAttribute("aria-expanded","false");
  target.after(group);
  const label = addText(group,"label","מה תרצו למצוא בעזרת AI?");
  label.htmlFor = id;
  const input = addText(group,"textarea","");
  input.id = id;
  input.dir = "auto";
  input.rows = 2;
  input.maxLength = 320;
  input.placeholder = assistantExamples[section];
  const actions = addText(group,"div","");
  actions.className = "search-assistant-actions";
  const submit = addText(actions,"button",section === "saved" ? "סננו שמורים" : "מלאו את החיפוש");
  submit.type = "button";
  submit.className = "primary";
  const status = addText(group,"p","");
  status.setAttribute("role","status");
  if (section === "saved") {
    const reset = addText(actions,"button","הציגו הכול");
    reset.type = "button";
    reset.className = "offer-action";
    reset.addEventListener("click",() => {
      savedFilter = "";
      input.value = "";
      renderSaved();
      status.textContent = "";
    });
  }
  const selector = assistantInputSelectors[section];
  const currentSearchText = () => selector ? $(selector).value.trim() : "";
  let lastSearchText;
  function setOpen(open) {
    toggle.setAttribute("aria-expanded",String(open));
    group.classList.toggle("hidden",!open);
    if (!open) return;
    const current = currentSearchText();
    if (current && current !== lastSearchText) input.value = current.slice(0,input.maxLength);
    lastSearchText = current;
    input.focus();
  }
  toggle.addEventListener("click",() => setOpen(group.classList.contains("hidden")));
  group.addEventListener("keydown",event => {
    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      toggle.focus();
    }
  });
  submit.addEventListener("click",async () => {
    const query = input.value.trim();
    if (query.length < 2) {
      status.textContent = "כתבו מה תרצו לחפש.";
      input.focus();
      return;
    }
    submit.disabled = true;
    status.textContent = "מפרשים את הבקשה…";
    try {
      const response = await fetch("/api/interpret-search",{
        method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify({section,query}), signal:AbortSignal.timeout(15000)
      });
      if (!response.ok) throw new Error("Search assistant unavailable");
      const {source,fields} = await response.json();
      const message = await applyAssistantFields(section,fields);
      lastSearchText = currentSearchText();
      status.textContent = message ? (source === "basic" ? `זיהוי בסיסי. ${message}` : message)
        : "לא הצלחנו לזהות מספיק פרטים. אפשר לנסח מחדש או למלא את השדות ידנית.";
    } catch {
      status.textContent = "העוזר לא זמין כרגע. אפשר להמשיך בחיפוש הרגיל.";
    } finally {
      submit.disabled = false;
    }
  });
}

for (const toggle of $$("[data-assistant]")) mountSearchAssistant(toggle);
