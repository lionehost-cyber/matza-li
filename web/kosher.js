const kosherForm = $("#kosherForm");
const kosherCountry = $("#kosherCountry");
const kosherCity = $("#kosherCity");
const kosherType = $("#kosherType");
const kosherProduct = $("#kosherProduct");
const kosherResults = $("#kosherResults");
const kosherCountries = new Intl.DisplayNames(["he"], {type:"region"});
const kosherEnglishCountries = new Intl.DisplayNames(["en"], {type:"region"});
const thaiFood = "https://www.jewishthailand.com/templates/articlecco_cdo/aid/3202590/jewish/Kosher-Food-in-Thailand.htm/lang/en";
const thaiShops = "https://www.thaikashrut.com/";
const parisDirectory = "https://www.consistoire.org/commerces/";
const tokyoGuide = "https://www.chabad.jp/templates/articlecco_cdo/aid/6147995/jewish/Kosher.htm";
const kosherRestaurants = {
  TH: {
    Phuket:["https://koshertraveling.co/en/phuket","מטיילים כשר",[
      ["Babi’s Grill","בשרי","5/35 Pa Tong, Kathu"],
      ["Setai","בשרי","52/7 Rat-U-Thit 200 Pee Rd, Patong"],
      ["Pistachio House","בשרי","9 Rat Uthit Song Roi Pi Rd, Patong"],
      ["Japaniko Phuket","פרווה לפי המדריך","162/7 Thaweewong Rd, Pa Tong"],
      ["Pizza Shemesh","חלבי","19/2 Soi Bang Ton Khao, Patong"]
    ]],
    Bangkok:["https://www.jewishthailand.com/templates/articlecco_cdo/aid/4376348/jewish/Kosher-Food-in-Bangkok.htm","חב״ד תאילנד",[
      ["JCafe","בית קפה חלבי","66/4 Sukhumvit 20, Mille Malle"]
    ]],
    "Koh Samui":["https://koshertraveling.co/thailand/restaurant","מטיילים כשר",[
      ["Baraca","בשרי","43 Moo 1, Fisherman's Village, Bo Put"],
      ["Arancini","חלבי","194/19, Bo Put"],
      ["Tom Yam","בשרי","194 Chaweng Beach Rd"],
      ["Hummus Shoshana","פרווה","39/14, Bo Put"]
    ]]
  },
  GB:{London:["https://kosher.org.uk/kosher-places/restaurants/","KLBD",[
    ["Beef & Bass Chelsea","בשרי","360 Kings Road, Chelsea SW3 5UZ"],
    ["Beit Café","חלבי","119 Golders Green Road NW11 8HR"],
    ["Kaifeng","בשרי","51 Church Road, Hendon NW4 4DU"],
    ["Novellino","חלבי","103 Golders Green Road NW11 8EN"],
    ["Moss & Maple","בשרי","51 Fairfax Road, West Hampstead NW6 4EL"]
  ]]},
  IT:{Rome:["https://romaebraica.it/en/restaurants/","הקהילה היהודית של רומא",[
    ["Ba’Ghetto","בשרי","Via del Portico d’Ottavia, 57"],
    ["Bellacarne","בשרי","Via del Portico d’Ottavia, 51"],
    ["Casalino Osteria","חלבי, חלב ישראל","Via del Portico d’Ottavia, 1/e"],
    ["Little Tripoli","בשרי גלאט","Via Cremona, 42"],
    ["Yotvata","חלבי, חלב ישראל","Piazza Cenci, 70"]
  ]]},
  HU:{Budapest:["https://chabadhungary.com/en/food-type/92/","מדריך הכשרות של חב״ד בודפשט",[
    ["Carmel","בשרי","31 Kazinczy utca"],
    ["Hanna","בשרי","29 Kazinczy utca"]
  ]]},
  US:{"New York":["https://oukosher.org/restaurants/","OU Kosher",[
    ["Eshel","בשרי","507 Columbus Ave, Manhattan, NY 10024"],
    ["Reserve Cut – Park","בשרי","109 East 56th Street, Manhattan, NY 10022"],
    ["Greenwich & Delancey – West St.","בשרי","50 West St, Manhattan, NY 10006"]
  ]]}
};
const kosherDestinations = {
  TH: {
    Phuket:["פוקט", [
      ["food","מסעדות חב״ד בפוקט","מסעדה בשרית ומסעדה חלבית לפי מדריך חב״ד תאילנד.","https://www.jewishthailand.com/templates/articlecco_cdo/aid/913648/jewish/Phuket.htm","חב״ד תאילנד"],
      ["shop","חנות מזון של חב״ד פוקט","החנות מופיעה במדריך האוכל של הקהילה.",thaiFood,"חב״ד תאילנד"]
    ]],
    Bangkok:["בנגקוק",[
      ["food","מסעדות חב״ד בבנגקוק","מסעדות בשריות וחלביות לפי המדריך המקומי.",thaiFood,"חב״ד תאילנד"],
      ["shop","JDeli ו־JCafe Kosher Shoppe","מוצרי מזון מיובאים באזור סוקומוויט, במרכז Mille Malle.",thaiFood,"חב״ד תאילנד"]
    ]],
    "Koh Samui":["קו סמוי",[["food","מסעדות חב״ד בקו סמוי","מסעדה בשרית ומסעדה חלבית לפי המדריך המקומי.",thaiFood,"חב״ד תאילנד"]]],
    "Chiang Mai":["צ׳יאנג מאי",[["food","מסעדת חב״ד בצ׳יאנג מאי","מסעדה בשרית לפי המדריך המקומי.",thaiFood,"חב״ד תאילנד"]]],
    "Koh Phangan":["קו פנגן",[["food","מסעדת חב״ד בקו פנגן","מסעדה בשרית לפי המדריך המקומי.",thaiFood,"חב״ד תאילנד"]]],
    Pai:["פאי",[["food","מסעדת חב״ד בפאי","מסעדה בשרית לפי המדריך המקומי.",thaiFood,"חב״ד תאילנד"]]]
  },
  GB: {London:["לונדון",[
    ["food","מסעדות וטייק אוויי בלונדון","רשימת בתי אוכל בפיקוח, כולל סינון לבשרי וחלבי.","https://kosher.org.uk/kosher-places/restaurants/","KLBD"],
    ["shop","חנויות מזון ומעדניות בלונדון","רשימת מקומות וקישורים לבדיקת היקף ההשגחה.","https://kosher.org.uk/kosher-places/delis-shops-pop-ups/","KLBD"]
  ]]},
  FR: {Paris:["פריז",[
    ["food","מסעדות בפיקוח בית הדין של פריז","בספרייה הרשמית אפשר לסנן לפי מסעדות.",parisDirectory,"Consistoire de Paris"],
    ["shop","חנויות מזון בפיקוח בפריז","בספרייה הרשמית אפשר לחפש מאפיות, קצביות וחנויות.",parisDirectory,"Consistoire de Paris"]
  ]]},
  JP: {Tokyo:["טוקיו",[
    ["food","אוכל כשר בטוקיו","שירותי אוכל והזמנות מהקהילה המקומית.",tokyoGuide,"חב״ד יפן"],
    ["shop","מוצרים מיובאים בטוקיו","מדריך הקהילה לקניית אוכל כשר.",tokyoGuide,"חב״ד יפן"]
  ]]},
  IT:{Rome:["רומא",[]]},
  HU:{Budapest:["בודפשט",[]]},
  SG: {Singapore:["סינגפור",[
    ["food","Awafi Restaurant","מסעדה ב־24 Waterloo Street לפי אתר הקהילה.","https://shop.singaporejews.com/restaurant/","הקהילה היהודית של סינגפור"],
    ["shop","Elite Kosher Mart","חנות מזון ב־24 Waterloo Street עם קטלוג מקוון.","https://shop.singaporejews.com/product-category/groceries/","הקהילה היהודית של סינגפור"]
  ]]},
  US: Object.fromEntries([["New York","ניו יורק"],["Miami","מיאמי"],["Los Angeles","לוס אנג׳לס"]].map(([city,label]) => [city,[label,[
    ["food","מסעדות בפיקוח OU","במדריך אפשר לסנן לפי עיר ואופי ההשגחה.","https://oukosher.org/restaurants/","OU Kosher"]
  ]]])),
  IL: {Jerusalem:["ירושלים",[["food","מסעדות בפיקוח OU בירושלים","רשימת בתי אוכל של גוף הכשרות.","https://oukosher.org/restaurants/","OU Kosher"]]], "Tel Aviv":["תל אביב",[]]}
};

const kosherProductGuides = {
  TH:["מדריך מוצרים בסופרמרקטים בתאילנד","חב״ד תאילנד מפנה לרשימה המקומית עם תמונות מוצרים.",thaiShops,"Thai Kashrut"],
  GB:["חיפוש מוצרים בבריטניה","אפשר לחפש לפי מוצר או מותג ולסנן לפי סוג ההכשר.","https://kosher.org.uk/kosher-products/kosher-product-search/","KLBD"],
  FR:["מדריך המוצרים בצרפת","רשימת מוצרים נבחרים והנחיות לפי בית הדין של פריז.","https://www.consistoire.org/pdf/Produits2026-2027.pdf","Consistoire de Paris"],
  JP:["מדריך מוצרים ביפן","מקורות למוצרים מיובאים ולבדיקת כשרות מקומית.",tokyoGuide,"חב״ד יפן"],
  SG:["קטלוג מצרכים בסינגפור","קטלוג המזון של Elite Kosher Mart.","https://shop.singaporejews.com/product-category/groceries/","הקהילה היהודית של סינגפור"]
};
const kosherRegionCodes = new Set(Object.keys(kosherDestinations));
const kosherCategoryLabels = {food:"מסעדות ואוכל מוכן",shop:"חנויות ומכולות",products:"מוצרי מזון ובדיקת הכשר"};
const kosherNormalize = value => value.toLowerCase().replace(/[׳״'’"\s./-]+/g,"");

function kosherCountryCode(value) {
  const term = kosherNormalize(value);
  const aliases = {"ארהב":"US","אמריקה":"US","אנגליה":"GB","בריטניה":"GB","הממלכההמאוחדת":"GB","uk":"GB","usa":"US"};
  return Object.hasOwn(aliases,term) ? aliases[term] : [...kosherRegionCodes].find(code => [code,kosherCountries.of(code),kosherEnglishCountries.of(code)]
    .some(name => kosherNormalize(name) === term));
}

function kosherCityChoices() {
  const cities = kosherDestinations[kosherCountryCode(kosherCountry.value)] || {};
  $("#kosherCities").replaceChildren(...Object.values(cities).map(([city]) => new Option(city)));
}

function kosherLink(parent, label, url) {
  const link = addText(parent,"a",label);
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
}

function kosherSearchURL(query, maps = false) {
  const url = new URL(maps ? "https://www.google.com/maps/search/" : "https://www.google.com/search");
  url.search = new URLSearchParams(maps ? {api:"1",query} : {q:query});
  return url.href;
}

function kosherCard(parent, title, detail, url, source) {
  const card = addText(parent,"article","");
  card.className = "hotel-card";
  addText(card,"h3",title).dir = "auto";
  addText(card,"p",detail);
  const actions = addText(card,"div","");
  actions.className = "hotel-links kosher-links";
  kosherLink(actions,source,url);
}

async function showKosherProducts(parent, query) {
  const matches = addText(parent,"div","");
  addText(matches,"p","מחפשים במאגר המוצרים…");
  try {
    const params = new URLSearchParams({q:query});
    const response = await fetch(`/api/kosher-products?${params}`);
    if (!response.ok) throw new Error("Kosher catalog unavailable");
    const {products} = await response.json();
    matches.replaceChildren();
    if (!products.length) {
      addText(matches,"p","לא נמצאו התאמות במאגר המוצרים שלנו. אפשר לבדוק ברקוד או לחפש במאגר הכשרות של OU.");
      return;
    }
    addText(matches,"p","התאמות מהמאגר. בדקו את סימון הכשרות על האריזה. הזמינות ביעד לא נבדקה.");
    for (const product of products) {
      kosherCard(matches,product.name,`${product.brand} · סימון במקור: ${product.symbol}`,
        product.sourceURL,product.source);
    }
  } catch {
    matches.replaceChildren();
    addText(matches,"p","לא הצלחנו לטעון את מאגר המוצרים. אפשר לנסות שוב או לבדוק ברקוד.");
  }
}

function showNamedRestaurants(parent, guides, cities, country) {
  for (const [city,[label]] of cities) {
    const guide = guides?.[city];
    if (!guide) continue;
    const [url,source,restaurants] = guide;
    const list = addText(parent,"ul","");
    list.className = "kosher-restaurant-list";
    list.setAttribute("aria-label",`מסעדות ב${label}`);
    for (const [name,meal,address] of restaurants) {
      const item = addText(list,"li","");
      item.className = "hotel-card";
      addText(item,"h4",name).dir = "auto";
      addText(item,"p",`${meal} · ${label}`);
      addText(item,"p",address).dir = "ltr";
      const actions = addText(item,"div","");
      actions.className = "hotel-links kosher-links";
      kosherLink(actions,"ניווט למסעדה",kosherSearchURL(`${name}, ${address}, ${city}, ${country}`,true));
      kosherLink(actions,source,url);
    }
  }
}

function showKosherResults() {
  const country = kosherCountry.value.trim();
  if (!country) return;
  const code = kosherCountryCode(country);
  const city = kosherCity.value.trim();
  const product = kosherType.value === "products" ? kosherProduct.value.trim() : "";
  const cities = Object.entries(kosherDestinations[code] || {});
  const selectedCities = cities.filter(([english,[hebrew]]) => !city ||
    [english,hebrew].some(name => kosherNormalize(name) === kosherNormalize(city)));
  const area = [selectedCities.length === 1 && city ? selectedCities[0][0] : city,
    code ? kosherEnglishCountries.of(code) : country].filter(Boolean).join(", ");
  kosherResults.replaceChildren();
  kosherResults.classList.remove("hidden");
  addText(kosherResults,"h2",[city,country].filter(Boolean).join(", ")).dir = "auto";
  addText(kosherResults,"p","בדקו תעודת כשרות בתוקף והתקשרו לפני ההגעה. למוצר ארוז בדקו את היצרן, האריזה וההכשר במדינה שבה הוא נמכר.");
  const types = kosherType.value === "all" ? Object.keys(kosherCategoryLabels) : [kosherType.value];
  for (const type of types) {
    addText(kosherResults,"h3",kosherCategoryLabels[type]);
    if (type === "food") showNamedRestaurants(kosherResults,kosherRestaurants[code],selectedCities,
      code ? kosherEnglishCountries.of(code) : country);
    for (const [, [label, cards]] of selectedCities) {
      for (const [kind,title,detail,url,source] of cards) {
        if (kind === type) kosherCard(kosherResults,title,city ? detail : `${label} · ${detail}`,url,source);
      }
    }
    if (type === "products") {
      if (kosherType.value === "products") void showKosherProducts(kosherResults,product);
      if (kosherProductGuides[code]) kosherCard(kosherResults,...kosherProductGuides[code]);
      kosherCard(kosherResults,"מאגר המוצרים של OU","חיפוש לפי שם מוצר, מותג וסוג הכשר.","https://oukosher.org/product-search/","OU Kosher");
    }
    const query = type === "food" ? "kosher restaurants" : type === "shop" ? "kosher grocery stores" : `kosher food ${product || "products"}`;
    const actions = addText(kosherResults,"div","");
    actions.className = "hotel-links kosher-links";
    kosherLink(actions,type === "products" ? (product ? `חפשו „${product}” ביעד` : "חפשו מוצרים ביעד") : "חפשו ב־Google Maps",
      kosherSearchURL(`${query} ${area}`,type !== "products"));
    if (type === "products" && product) {
      kosherLink(actions,"חפשו את המוצר באתר OU",kosherSearchURL(`site:oukosher.org ${product}`));
    }
  }
  const support = addText(kosherResults,"div","");
  support.className = "hotel-links kosher-links";
  kosherLink(support,"חפשו בית חב״ד ביעד",kosherSearchURL(`Chabad Jewish Center ${area}`,true));
  kosherLink(support,"המדריך הרשמי של חב״ד","https://www.chabad.org/jewish-centers");
  kosherResults.scrollIntoView({block:"start",behavior:"smooth"});
}

function kosherCountryOptions() {
  return [...kosherRegionCodes].map(code => kosherCountries.of(code)).sort((a,b) => a.localeCompare(b,"he"))
    .map(name => new Option(name));
}

$("#kosherCountries").replaceChildren(...kosherCountryOptions());
fetch("./airports.json").then(response => response.ok ? response.json() : {}).then(data => {
  for (const code of Object.keys(data)) if (/^[A-Z]{2}$/.test(code)) kosherRegionCodes.add(code);
  $("#kosherCountries").replaceChildren(...kosherCountryOptions());
}).catch(() => {});
kosherCountry.addEventListener("input",kosherCityChoices);
kosherType.addEventListener("change",() => $("#kosherProductLabel").classList.toggle("hidden",kosherType.value !== "products"));
kosherForm.addEventListener("submit",event => {
  event.preventDefault();
  showKosherResults();
});
for (const shortcut of $$("#kosherForm [data-place]")) {
  shortcut.addEventListener("click",() => {
    const [code, city] = shortcut.dataset.place.split("|");
    kosherCountry.value = kosherCountries.of(code);
    kosherCity.value = kosherDestinations[code][city][0];
    kosherCityChoices();
    kosherForm.requestSubmit();
  });
}
