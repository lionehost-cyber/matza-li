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
  const previous = countryField.value === regionCode && !requestedCity ? airportField.value : "";
  const exact = airport || (matchingCities.length === 1 ? matchingCities[0][0] : previous);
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
      `מוצר: ${fields.query}.`,
      fields.maxIls && `תקציב מוצר עד ₪${fields.maxIls.toLocaleString("he-IL")}.`,
      exclude.length && `ללא ${exclude.join(", ")}.`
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
    return found ? "זיהינו את פרטי המלון או היעד." : "";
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
    return found ? "זיהינו את פרטי הטיסה." : "";
  }
  if (fields.barcode) {
    applyAssistantField("#kosherBarcode",fields.barcode);
    $("#jumpToBarcode").click();
    return "זיהינו את הברקוד.";
  }
  const found = [
    applyAssistantField("#kosherCountry",fields.country,"input"),
    applyAssistantField("#kosherCity",fields.city),
    applyAssistantField("#kosherType",fields.type,"change"),
    applyAssistantField("#kosherProduct",fields.product)
  ].some(Boolean);
  return found ? "זיהינו את פרטי החיפוש הכשר." : "";
}

const assistantInputSelectors = {search:"#query",hotels:"#destination",kosher:"#kosherProduct"};

function benefitsFromSearchAssistant(query) {
  if (query.length < 2 || query.length > 320 || /(?:https?:\/\/|^www\.)/i.test(query)) return false;
  return query.split(/\s+/).length >= 5 ||
    /(?:^|\s)(?:עד|בלי|ללא|תקציב|בתקציב|אורחים|לילות|under|without|budget)(?=\s|$)|\d{1,2}[./]\d{1,2}|₪/iu.test(query);
}

function mountSearchAssistant(toggle) {
  const section = toggle.dataset.assistant;
  const normalForm = toggle.closest("form");
  const view = toggle.closest("section");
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
  const submit = addText(actions,"button",section === "saved" ? "סננו שמורים" : "חפשו עם AI");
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
  let activeInterpretation;
  let submittingPreparedSearch = false;

  function setOpen(open, focus = true) {
    toggle.setAttribute("aria-expanded",String(open));
    group.classList.toggle("hidden",!open);
    if (!open) return;
    const current = currentSearchText();
    if (current && current !== lastSearchText) input.value = current.slice(0,input.maxLength);
    lastSearchText = current;
    if (focus) input.focus();
  }
  toggle.addEventListener("click",() => setOpen(group.classList.contains("hidden")));
  group.addEventListener("keydown",event => {
    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
      toggle.focus();
    }
  });
  function submitPreparedSearch(form) {
    if (!form.reportValidity()) return false;
    submittingPreparedSearch = true;
    try { form.requestSubmit(); }
    finally { submittingPreparedSearch = false; }
    return true;
  }

  function cancelInterpretation() {
    if (!activeInterpretation) return;
    activeInterpretation.abort();
    activeInterpretation = undefined;
    submit.disabled = false;
    status.textContent = "";
  }

  async function searchWithAssistant(query, fromNormalSearch = false) {
    if (query.length < 2) {
      status.textContent = "כתבו מה תרצו לחפש.";
      input.focus();
      return;
    }
    activeInterpretation?.abort();
    const request = new AbortController();
    activeInterpretation = request;
    const timeout = setTimeout(() => request.abort(),15000);
    const previousText = currentSearchText();
    submit.disabled = true;
    status.textContent = "מפרשים את הבקשה…";
    try {
      const response = await fetch("/api/interpret-search",{
        method:"POST", headers:{"Content-Type":"application/json"},
        body:JSON.stringify({section,query}), signal:request.signal
      });
      if (!response.ok) throw new Error("Search assistant unavailable");
      const {source,fields} = await response.json();
      if (activeInterpretation !== request || view.classList.contains("hidden") ||
          currentSearchText() !== previousText) {
        if (activeInterpretation === request) status.textContent = "";
        return;
      }
      const message = await applyAssistantFields(section,fields);
      lastSearchText = currentSearchText();
      if (!message) {
        status.textContent = "לא הצלחנו לזהות מספיק פרטים. אפשר לנסח מחדש או למלא את השדות ידנית.";
        if (fromNormalSearch) submitPreparedSearch(normalForm);
        return;
      }
      const prefix = source === "basic" ? "זיהוי בסיסי. " : "";
      if (!normalForm) {
        status.textContent = prefix + message;
        return;
      }
      const form = section === "kosher" && fields.barcode ? $("#kosherBarcodeForm") : normalForm;
      status.textContent = `${prefix}${message} ${submitPreparedSearch(form)
        ? "החיפוש הופעל לפי הפרטים האלה." : "השלימו את השדות המסומנים ולחצו על חיפוש."}`;
    } catch {
      if (activeInterpretation !== request) return;
      const resume = fromNormalSearch && currentSearchText() === previousText && !view.classList.contains("hidden");
      status.textContent = resume ? "העוזר לא זמין כרגע. ממשיכים בחיפוש רגיל."
        : "העוזר לא זמין כרגע. אפשר להמשיך בחיפוש הרגיל.";
      if (resume) submitPreparedSearch(normalForm);
    } finally {
      clearTimeout(timeout);
      if (activeInterpretation === request) {
        activeInterpretation = undefined;
        submit.disabled = false;
      }
    }
  }

  submit.addEventListener("click",() => searchWithAssistant(input.value.trim()));
  if (normalForm) normalForm.addEventListener("submit",event => {
    if (submittingPreparedSearch) return;
    const searchText = currentSearchText();
    if (!benefitsFromSearchAssistant(searchText)) {
      cancelInterpretation();
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    setOpen(true,false);
    input.value = searchText;
    void searchWithAssistant(searchText,true);
  },true);
}

for (const toggle of $$("[data-assistant]")) mountSearchAssistant(toggle);
