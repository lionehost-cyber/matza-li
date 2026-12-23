const marketplaces = [
  {name: "Temu", engine: "temu_search", parameters: {delivery_country: "IL", currency: "ILS", language: "en"}},
  {name: "AliExpress", engine: "aliexpress_search", parameters: {delivery_country: "IL", currency: "ILS", language: "en_US"}},
  {name: "Google Shopping", engine: "google_shopping", parameters: {gl: "il", hl: "en"}}
];
const countryNames = new Intl.DisplayNames(["he"], {type: "region"});

function safeURL(value, marketplace) {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    const domain = url.hostname;
    if (marketplace === "Temu" && !/^([\w-]+\.)?temu\.com$/.test(domain)) return null;
    if (marketplace === "AliExpress" && !/^([\w-]+\.)?aliexpress\.(com|us)$/.test(domain)) return null;
    return url.href;
  } catch {
    return null;
  }
}

function productPrice(price, extracted, reportedCurrency) {
  const clean = price.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "");
  const currency = /₪|ש[״"']?ח|\b(?:ILS|NIS)\b/i.test(clean) ? "ILS"
    : clean.match(/\b(USD|EUR|GBP|CAD|AUD|JPY|CHF|THB|CNY|HKD|INR|AED)\b/i)?.[1].toUpperCase()
      ?? ({ "€":"EUR", "£":"GBP", "CA$":"CAD", "C$":"CAD", "AU$":"AUD", "A$":"AUD", "HK$":"HKD", "US$":"USD", "$":"USD" }[clean.match(/(?:CA?|AU?|HK|US)\$|[€£$]/)?.[0]])
      ?? (/^[A-Z]{3}$/.test(reportedCurrency ?? "") ? reportedCurrency : null);
  if (Number.isFinite(extracted) && extracted > 0) return {amount:extracted,currency};
  const match = clean.match(/\d+(?:[,.\u00a0\u202f ]\d+)*/g);
  if (match?.length !== 1) return {amount:null,currency};
  const digits = match[0].replace(/\s/g,"");
  const decimal = digits.match(/[,.](\d{1,2})$/);
  const whole = digits.slice(0,decimal?.index ?? digits.length).replace(/[,.]/g,"");
  const amount = Number(decimal ? `${whole}.${decimal[1]}` : whole);
  return {amount:Number.isFinite(amount) && amount > 0 ? amount : null,currency};
}

function parseOffers(source, records, category, terms) {
  const found = [];
  const seen = new Set();
  for (const item of records) {
    if (!item || item.installment || item.is_sponsored) continue;
    if (typeof item.title !== "string" || typeof item.price !== "string") continue;
    const price = item.price.trim();
    const title = item.title.trim();
    if (!price || !title) continue;
    if (category && !matchesPhotoCategory(title, category)) continue;
    if (terms.streaming && !matchesStreamingDevice(title)) continue;
    const name = productName(title);
    if (terms.excludedTerms.some(pattern => pattern.test(name))) continue;
    if (!terms.models.every(pattern => pattern.test(name))) continue;
    if (terms.models.length && terms.excludeAccessories &&
        /\b(?:compatible with|replacement for)\b|^(?:case|cover|cable|remote|adapter|charger|protector|mount|כיסוי|כבל|שלט|מטען)|\b(?:case|cover|protector|replacement parts)$/iu.test(name)) continue;
    const url = safeURL(item.link ?? item.product_link, source.name);
    const seller = typeof item.seller === "string" ? item.seller : item.seller?.name;
    const identity = JSON.stringify([title.toLowerCase(),price,seller ?? null]);
    const key = item.product_id ?? url;
    if (seen.has(identity) || key && seen.has(key)) continue;
    seen.add(identity);
    if (key) seen.add(key);
    const origin = /^[A-Z]{2}$/.test(item.ships_from ?? "") ? countryNames.of(item.ships_from) : null;
    found.push({
      title: title.slice(0, 300),
      price: price.slice(0, 80),
      ...productPrice(price,item.extracted_price,item.currency ?? source.parameters.currency),
      marketplace: source.name,
      seller: typeof seller === "string" ? seller.slice(0, 120) : null,
      url, origin, image:safeURL(item.thumbnail || item.image),
      specialPrice: item.is_new_shopper_price === true
    });
    if (found.length === 30) break;
  }
  return found;
}

function json(data, status = 200) {
  return Response.json(data, {status, headers: {"Cache-Control": "no-store"}});
}

async function search(request, env) {
  if (request.method !== "POST") return json({error: "method"}, 405);
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return json({error: "origin"}, 403);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return json({error: "type"}, 415);
  if (Number(request.headers.get("content-length")) > 2000) return json({error: "size"}, 413);
  let input;
  try { input = await request.json(); } catch { return json({error: "input"}, 400); }
  const query = typeof input?.query === "string" ? input.query.trim().replace(/\s+/g, " ") : "";
  const category = typeof input?.category === "string" && Object.hasOwn(visualCategories, input.category)
    ? input.category : null;
  if (query.length < 2 || query.length > 180 || /https?:\/\//i.test(query)) return json({error: "query"}, 400);
  if (!env.SEARCHAPI_KEY) return json({error: "not_configured"}, 503);
  const terms = productSearchTerms(query);
  if (terms.original.length < 2) return json({error:"query"},400);
  const alternateQueries = new Set();
  const sources = await Promise.all(marketplaces.map(async source => {
    const google = source.engine === "google_shopping";
    const [primary, alternate] = google
      ? [terms.original,terms.translated] : [terms.translated,terms.original];
    const recordsFor = async phrase => {
      const parameters = google
        ? {...source.parameters, hl:/\p{Script=Hebrew}/u.test(phrase) ? "iw" : "en"}
        : source.parameters;
      try {
        const data = await searchApi({engine:source.engine,q:phrase,...parameters},env.SEARCHAPI_KEY,8000);
        if (phrase !== terms.original) alternateQueries.add(phrase);
        return list(google ? data.shopping_results : data.organic_results);
      } catch {
        return null;
      }
    };
    const first = await recordsFor(primary);
    const primaryOffers = parseOffers(source,first ?? [],category,terms);
    const second = alternate !== primary && primaryOffers.length < 6 ? await recordsFor(alternate) : null;
    const offers = second?.length
      ? parseOffers(source,[...(first ?? []),...second],category,terms) : primaryOffers;
    const status = offers.length ? "ok" : first || second ? "empty" : "unavailable";
    return {name:source.name,status,offers};
  }));
  const rates = await ilsExchangeRates(sources.flatMap(source => source.offers));
  return json({sources,rates,maxIls:terms.maxIls,alternateQueries:[...alternateQueries]},
    sources.every(source => source.status === "unavailable") ? 502 : 200);
}

function flightDate(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}

const approvedAgencies = new Set(["skygini", "skygini.com", "expedia", "expedia.com", "booking.com"]);
const list = value => Array.isArray(value) ? value : [];

function approvedFlightLink(value) {
  const url = safeURL(value);
  if (!url) return null;
  const parsed = new URL(url);
  return /^(?:[\w-]+\.)?skyscanner\.[a-z.]+$/.test(parsed.hostname) &&
    parsed.pathname.startsWith("/transport_deeplink/") ? url : null;
}

async function searchApi(params, key, timeout = 18000) {
  const url = new URL("https://www.searchapi.io/api/v1/search");
  url.search = new URLSearchParams(params);
  const response = await fetch(url, {
    headers:{Authorization:`Bearer ${key}`}, signal:AbortSignal.timeout(timeout)
  });
  if (!response.ok) throw new Error(`SearchApi status ${response.status}`);
  const data = await response.json();
  if (data.error) throw new Error("SearchApi result unavailable");
  return data;
}

function flightOffers(payload, direct) {
  const offers = [];
  const seen = new Set();
  for (const itinerary of list(payload.itineraries)) {
    const rawLegs = list(itinerary?.legs).filter(Boolean);
    const airlines = [...new Set(rawLegs.flatMap(leg => list(leg.flights).map(segment => segment?.operating_airline || segment?.airline))
      .filter(name => typeof name === "string" && name))];
    const legs = rawLegs.map(leg => ({
      from:leg.departure_airport?.id ?? "", to:leg.arrival_airport?.id ?? "",
      depart:leg.departure_airport?.time ?? "", arrive:leg.arrival_airport?.time ?? "",
      stops:Number.isInteger(leg.stops) ? leg.stops : Math.max(0, list(leg.flights).length - 1)
    }));
    if (!airlines.length || (direct && legs.some(leg => leg.stops > 0))) continue;
    const bookings = list(itinerary.booking_options).filter(option => option && !option.is_split_booking &&
      typeof option.book_with === "string" && Number.isFinite(option.price) && option.price > 0);
    for (const booking of bookings.sort((a,b) => a.price-b.price)) {
      const seller = booking.book_with.trim();
      const normalized = seller.toLowerCase();
      if (!seller || (booking.is_airline !== true && !approvedAgencies.has(normalized))) continue;
      const key = JSON.stringify([itinerary.id || legs, normalized]);
      if (seen.has(key)) continue;
      seen.add(key);
      offers.push({airlines, legs, seller, price:booking.price, isAirline:booking.is_airline === true,
        url:approvedFlightLink(booking.tracking_link)});
    }
  }
  return offers.sort((a,b) => a.price-b.price).slice(0, 30);
}

function sameSiteJson(request) {
  const origin = request.headers.get("origin");
  return request.method === "POST" &&
    (!origin || origin === new URL(request.url).origin) &&
    request.headers.get("content-type")?.startsWith("application/json");
}

async function flights(request, env) {
  if (!sameSiteJson(request)) return json({error:"request"}, 400);
  let input;
  try { input = await request.json(); } catch { return json({error:"input"}, 400); }
  const {from, to, depart, back, adults, direct} = input ?? {};
  const code = value => typeof value === "string" && /^[A-Z]{3}$/.test(value);
  if (!code(from) || !code(to) || from === to || !flightDate(depart) ||
      (back && (!flightDate(back) || back < depart)) || !Number.isInteger(adults) || adults < 1 || adults > 6) {
    return json({error:"query"}, 400);
  }
  if (!env.SEARCHAPI_KEY) return json({error:"not_configured"}, 503);
  try {
    const data = await searchApi({
      engine:"skyscanner_flights", departure_id:from, arrival_id:to, outbound_date:depart,
      flight_type:back ? "round_trip" : "one_way", adults, currency:"ILS", gl:"il",
      ...(back ? {return_date:back} : {})
    }, env.SEARCHAPI_KEY, 35000);
    if (data.search_parameters?.currency && data.search_parameters.currency !== "ILS") {
      return json({error:"currency"}, 502);
    }
    return json({offers:flightOffers(data, direct === true)});
  } catch {
    return json({error:"unavailable"}, 502);
  }
}

const hotelGeneric = new Set(["hotel","hotels","resort","the","by","and","מלון","מלונות","בית","המלון","נופש","של"]);
const hotelSellers = [
  {name:"Booking.com", labels:/^booking(?:\.com)?$/i, domains:["booking.com"]},
  {name:"Agoda", labels:/^agoda(?:\.com)?$/i, domains:["agoda.com"]},
  {name:"Expedia", labels:/^expedia(?:\.(?:com(?:\.[a-z]{2})?|co\.[a-z]{2}|[a-z]{2}))?$/i,
    domains:["expedia.com","expedia.co.uk","expedia.co.th","expedia.ca","expedia.de","expedia.fr","expedia.it","expedia.es","expedia.com.au"]},
  {name:"Hotels.com", labels:/^hotels\.com$/i, domains:["hotels.com"]},
  {name:"Trip.com", labels:/^trip\.com$/i, domains:["trip.com"]},
  {name:"Travesso", labels:/^(?:travesso(?:\.co\.il)?|טראווסו)$/i, domains:["travesso.co.il"]}
];

function hotelSeller(name) {
  if (typeof name !== "string") return null;
  const label = name.trim().replace(/^www\./i,"");
  return hotelSellers.find(seller => seller.labels.test(label)) ?? null;
}

function hotelSellerLink(value, seller) {
  const link = safeURL(value);
  if (!link || !seller) return null;
  const host = new URL(link).hostname;
  return seller.domains.some(domain => host === domain || host.endsWith("." + domain)) ? link : null;
}

function hotelNameTokens(value) {
  return (value.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().match(/[\p{L}\p{N}]+/gu) || [])
    .filter(word => !hotelGeneric.has(word));
}

function hotelNameMatch(name, query) {
  const words = hotelNameTokens(query);
  const nameWords = hotelNameTokens(name);
  return words.length > 0 && nameWords.some((_, index) =>
    words.every((word, offset) => nameWords[index + offset] === word));
}

function hotelMoney(value) {
  return typeof value?.price === "string" && Number.isFinite(value.extracted_price) && value.extracted_price > 0
    ? {text:value.price.slice(0, 80), amount:value.extracted_price} : null;
}

function requestedHotelDates(property, from, to) {
  return (!property.check_in_date || property.check_in_date === from) &&
    (!property.check_out_date || property.check_out_date === to);
}

function hotelSummary(property, input, localOffers) {
  if (typeof property?.name !== "string" || !property.name.trim() ||
      typeof property.property_token !== "string" || property.type === "vacation_rental") return null;
  return {
    title:property.name.slice(0, 250), token:property.property_token, id:property.property_token,
    match:input.mode === "name" && hotelNameMatch(property.name, input.destination),
    rates:localOffers,
    image:safeURL(property.images?.[0]?.thumbnail || property.images?.[0]?.original),
    rating:Number.isFinite(property.rating) ? property.rating : null,
    hotelClass:Number.isFinite(property.extracted_hotel_class) ? property.extracted_hotel_class : null,
    location:typeof property.address === "string" ? property.address.slice(0, 200) : ""
  };
}

function hotelOfferPrice(offer, rates, nights) {
  const rate = offer.currency === "ILS" ? 1 : rates[offer.currency];
  const amount = offer.total?.amount ?? (offer.nightly ? offer.nightly.amount * nights : null);
  return Number.isFinite(rate) && Number.isFinite(amount) ? amount * rate : Infinity;
}

function hotelHeadline(offers, rates, input) {
  const valid = selectHotelOffers(offers,rates,input);
  const best = valid[0];
  return {total:best?.total ?? null,nightly:best?.nightly ?? null,currency:best?.currency ?? "ILS",priceSeller:best?.seller ?? null};
}

function quotedHotelOffer(quote, input, details) {
  if (!requestedHotelDates(quote, input.from, input.to) ||
      (Number.isFinite(quote.num_guests) && quote.num_guests < input.adults)) return null;
  const money = value => {
    const formatted = hotelMoney(value);
    if (formatted && details.currency === "ILS") return formatted;
    const amount = value?.extracted_price;
    return Number.isFinite(amount) && amount > 0
      ? {amount,text:new Intl.NumberFormat("en", {style:"currency",currency:details.currency}).format(amount)} : null;
  };
  const total = money(quote.total_price);
  const nightly = money(quote.price_per_night);
  if (!total && !nightly) return null;
  const seller = hotelSeller(details.seller);
  return {...details,total,nightly,url:hotelSellerLink(quote.link,seller),
    official:quote.is_official === true, refundable:quote.has_free_cancellation === true || quote.is_free_cancellation === true,
    breakfast:quote.has_breakfast === true || quote.has_free_breakfast === true || quote.meal_plan === "breakfast_included",
    remarks:list(quote.remarks).filter(note => typeof note === "string").slice(0,3).map(note => note.slice(0,120)),
    taxIncluded:["Google Hotels","Kayak"].includes(details.via) || quote.is_tax_inclusive === true};
}

function googleHotelOffers(property, input) {
  if (!property || !requestedHotelDates(property, input.from, input.to)) return [];
  const offers = [];
  for (const offer of [...list(property.all_offers), ...list(property.featured_offers)]) {
    const seller = hotelSeller(offer?.source);
    if (!seller) continue;
    const details = {seller:seller.name, currency:"ILS", via:"Google Hotels"};
    offers.push(quotedHotelOffer(offer,input,details));
    for (const room of list(offer.rooms).filter(Boolean)) {
      const roomDetails = {...details, room:typeof room.name === "string" ? room.name.slice(0,180) : ""};
      offers.push(quotedHotelOffer(room,input,roomDetails));
      for (const rate of list(room.rates).filter(Boolean)) {
        offers.push(quotedHotelOffer({...rate,num_guests:rate.num_guests ?? room.num_guests},input,roomDetails));
      }
    }
  }
  return offers.filter(Boolean);
}

function hotelPropertyKey(name) {
  return hotelNameTokens(name.replace(/\bsha(?:\s+extra)?\s+plus\+?(?:\s+certified)?\b/gi,"")).join(" ");
}

function matchedHotel(data, hotel, input) {
  if (typeof hotel?.name !== "string" || !requestedHotelDates(data?.search_information ?? {},input.from,input.to)) return null;
  const expected = hotelPropertyKey(hotel.name);
  if (!expected) return null;
  const point = hotel.gps_coordinates;
  const matches = list(data?.properties).filter(candidate => {
    const location = candidate?.gps_coordinates;
    return typeof candidate?.title === "string" && hotelPropertyKey(candidate.title) === expected &&
      Number.isFinite(point?.latitude) && Number.isFinite(point?.longitude) &&
      Math.hypot(location?.latitude - point.latitude, location?.longitude - point.longitude) < .01;
  });
  return matches.length === 1 && requestedHotelDates(matches[0], input.from, input.to) ? matches[0] : null;
}

function metasearchHotelOffers(data, hotel, input, via) {
  const currency = data?.search_information?.currency;
  if (currency !== "USD") return [];
  const property = matchedHotel(data,hotel,input);
  return list(property?.offers).flatMap(quote => {
    const seller = hotelSeller(quote?.source);
    if (!seller || quote.is_private_deal || quote.is_member_rate) return [];
    const offer = quotedHotelOffer(quote,input,{
      seller:seller.name, currency, via,
      room:typeof quote.room_name === "string" ? quote.room_name.slice(0,180) : ""
    });
    if (offer && !offer.url && via === "Kayak") {
      const tracking = safeURL(quote.tracking_link);
      if (tracking) {
        const url = new URL(tracking);
        if (url.hostname === "www.kayak.com" && url.pathname === "/book/hotel") offer.url = tracking;
      }
    }
    return offer ? [offer] : [];
  });
}

function bookingHotelQuote(item) {
  const total = hotelMoney({price:item.price,extracted_price:item.extracted_price});
  const nightly = hotelMoney({price:item.nightly_price,extracted_price:item.extracted_nightly_price});
  const currency = item.currency || "ILS";
  if ((!total && !nightly) || !/^[A-Z]{3}$/.test(currency)) return null;
  return {seller:"Booking.com", total, nightly, currency,
    url:hotelSellerLink(item.link,hotelSeller("Booking.com")),
    room:typeof item.room_type === "string" ? item.room_type.slice(0,180) : "",
    refundable:item.is_free_cancellation === true || item.has_free_cancellation === true,
    taxNote:typeof item.taxes_and_charges === "string" ? item.taxes_and_charges : null};
}

function selectHotelOffers(offers, rates, input) {
  const nights = (Date.parse(input.to) - Date.parse(input.from)) / 86400000;
  const sorted = [...offers].sort((a,b) => Number(!a.total) - Number(!b.total) ||
    (a.currency === b.currency ? (a.total ?? a.nightly).amount - (b.total ?? b.nightly).amount
      : hotelOfferPrice(a,rates,nights) - hotelOfferPrice(b,rates,nights)) ||
    Number(Boolean(b.room)) - Number(Boolean(a.room)));
  const sellers = new Set();
  const refundable = new Set();
  return sorted.filter(offer => {
    const name = offer.official ? "official" : offer.seller.toLowerCase().replace(/^www\.|\.(?:com|co\.[a-z]{2})$/g,"");
    const seller = Number.isFinite(hotelOfferPrice(offer,rates,nights)) ? name : `${name}|${offer.currency}`;
    const best = !sellers.has(seller);
    const alternative = offer.refundable && !refundable.has(seller);
    sellers.add(seller);
    if (offer.refundable) refundable.add(seller);
    return best || alternative;
  }).slice(0,24);
}

function agodaHotelPage(value) {
  const link = safeURL(value);
  if (!link) return null;
  const url = new URL(link);
  if (!/^(?:www\.)?agoda\.com$/.test(url.hostname) ||
      !/^\/(?:[a-z]{2}-[a-z]{2}\/)?[\w-]+\/hotel\/[\w-]+\.html$/i.test(url.pathname)) return null;
  return url;
}

async function agodaPropertyLink(offers, property, title, input, key) {
  let page = offers.filter(offer => /^agoda(?:\.com)?$/i.test(offer.seller))
    .map(offer => agodaHotelPage(offer.url)).find(Boolean);
  const name = title || property?.name;
  if (!page && typeof property?.name === "string" &&
      hotelPropertyKey(property.name) === "andaman beach suites") {
    page = agodaHotelPage("https://www.agoda.com/en-us/andaman-beach-suites-hotel/hotel/phuket-th.html");
  }
  if (!page && typeof name === "string" && hotelPropertyKey(name)) {
    const area = typeof property?.address === "string" ? property.address.slice(0,140) : "";
    const data = await searchApi({engine:"google", q:`site:agoda.com "${name}" ${area}`, gl:"il",hl:"en"},key,5000)
      .catch(() => null);
    page = list(data?.organic_results).map(item => agodaHotelPage(item?.link)).find(url => {
      if (!url) return false;
      const slug = url.pathname.split("/hotel/")[0].split("/").at(-1);
      return hotelPropertyKey(slug.replace(/-/g," ")) === hotelPropertyKey(name);
    });
  }
  if (!page) return null;
  page.search = new URLSearchParams({checkIn:input.from, checkOut:input.to, adults:input.adults,
    rooms:1, children:0, currency:"ILS"});
  page.hash = "";
  return page.href;
}

function hotelDatesValid(input) {
  return flightDate(input?.from) && flightDate(input?.to) && input.from < input.to &&
    Date.parse(input.to) - Date.parse(input.from) <= 90 * 86400000 &&
    Number.isInteger(input.adults) && input.adults >= 1 && input.adults <= 4;
}

function providerHotelMatch(name, query) {
  return hotelNameMatch(name, query) ||
    (hotelNameTokens(query).join(" ") === "דן אילת" && hotelNameMatch(name, "Dan Eilat"));
}

async function bookingHotelFallback(input, q, env, page = 1) {
  const searchName = input.mode === "name" && hotelNameTokens(input.destination).join(" ") === "דן אילת"
    ? "Dan Eilat, Eilat" : q;
  const cityAliases = {"אילת":"Eilat","ירושלים":"Jerusalem","תל אביב":"Tel Aviv","בנגקוק":"Bangkok"};
  const area = cityAliases[input.city] || input.city;
  const providers = [
    {name:"Booking.com", engine:"booking", q:searchName, parameters:{currency:"ILS"}},
    {name:"Expedia", engine:"expedia_hotels", q:area || searchName, parameters:{property_types:"hotel,resort"}}
  ];
  if (area && area !== searchName) {
    providers.push({name:"Booking.com", engine:"booking", q:area, parameters:{currency:"ILS"}});
  }
  const attempts = await Promise.allSettled(providers.map(source => searchApi({
    engine:source.engine, q:source.q, check_in_date:input.from, check_out_date:input.to,
    adults:input.adults, page, ...source.parameters
  }, env.SEARCHAPI_KEY, 8500)));
  if (attempts.every(attempt => attempt.status === "rejected")) throw new Error("Hotel sources unavailable");
  const cards = new Map();
  attempts.forEach((attempt, index) => {
    if (attempt.status !== "fulfilled") return;
    const source = providers[index];
    const booking = source.engine === "booking";
    for (const item of list(attempt.value.properties)) {
      if (typeof item?.title !== "string" || !item.title.trim() || !requestedHotelDates(item,input.from,input.to)) continue;
      const title = item.title.trim();
      const price = booking ? hotelMoney({price:item.price,extracted_price:item.extracted_price}) : hotelMoney(item.total_price);
      const nightly = booking ? hotelMoney({price:item.nightly_price,extracted_price:item.extracted_nightly_price}) : hotelMoney(item.price_per_night);
      if (!price && !nightly) continue;
      const coords = item.gps_coordinates;
      const located = Number.isFinite(coords?.latitude) && Number.isFinite(coords?.longitude);
      const identity = located
        ? `${hotelNameTokens(title).join(" ")}|${coords.latitude.toFixed(3)}|${coords.longitude.toFixed(3)}`
        : `${source.name}|${item.property_id ?? title}`;
      const reportedCurrency = item.currency || attempt.value.search_information?.currency;
      const currency = /^[A-Z]{3}$/.test(reportedCurrency ?? "") ? reportedCurrency : booking ? "ILS" : null;
      if (!currency) continue;
      const photo = safeURL(booking ? item.thumbnail : item.images?.[0]?.thumbnail);
      const offer = booking ? bookingHotelQuote({...item,currency}) : {
        seller:source.name, total:price, nightly, currency, url:hotelSellerLink(item.link,hotelSeller(source.name)), official:false,
        refundable:item.is_free_cancellation === true || item.has_free_cancellation === true,
        taxNote:booking && typeof item.taxes_and_charges === "string" ? item.taxes_and_charges : null
      };
      if (!offer) continue;
      const existing = cards.get(identity);
      if (existing) {
        if (!existing.rates.some(rate => rate.seller === offer.seller)) existing.rates.push(offer);
        existing.image ||= photo;
        continue;
      }
      cards.set(identity, {
        title:title.slice(0,250), id:identity, token:null, total:price, nightly, rates:[offer], image:photo,
        match:input.mode === "name" && providerHotelMatch(title, input.destination),
        rating:Number.isFinite(item.rating) ? item.rating / 2 : null,
        hotelClass:Number.isFinite(item.extracted_hotel_class) ? item.extracted_hotel_class : null,
        location:item.city || item.location || "", currency, point:located ? coords : null
      });
    }
  });
  const nextPage = page < 8 && attempts.some(attempt => {
    if (attempt.status !== "fulfilled") return false;
    const data = attempt.value;
    return Boolean(data.pagination?.next || data.pagination?.next_page ||
      list(data.properties).length >= 20);
  }) ? page + 1 : null;
  return {hotels:[...cards.values()].sort((a,b) => Number(b.match)-Number(a.match)).slice(0, 65),
    next:nextPage ? {page:nextPage} : null};
}

let hotelFxCache;
async function ilsExchangeRates(items) {
  const requested = [...new Set(items.map(item => item.currency)
    .filter(code => /^[A-Z]{3}$/.test(code ?? "") && code !== "ILS"))];
  if (!requested.length) return {};
  try {
    if (!hotelFxCache || hotelFxCache.expires < Date.now() || requested.some(code => !hotelFxCache.rates[code])) {
      const quotes = new Set([...requested,...Object.keys(hotelFxCache?.rates || {})]);
      const url = new URL("https://api.frankfurter.dev/v2/rates");
      url.search = new URLSearchParams({base:"ILS", quotes:[...quotes].join(",")});
      const response = await fetch(url, {signal:AbortSignal.timeout(2500)});
      if (!response.ok) return {};
      const rates = {};
      for (const rate of list(await response.json())) {
        if (quotes.has(rate?.quote) && rate.base === "ILS" && Number.isFinite(rate.rate) && rate.rate > 0) {
          rates[rate.quote] = 1 / rate.rate;
        }
      }
      hotelFxCache = {rates, expires:Date.now() + 3600000};
    }
    return hotelFxCache.rates;
  } catch {
    return {};
  }
}

function combineHotelCards(properties, providerCards, input) {
  const used = new Set();
  const cards = properties.map(property => {
    const point = property.gps_coordinates;
    const matches = providerCards.filter(card => card.point &&
      hotelPropertyKey(card.title) === hotelPropertyKey(property.name) &&
      Math.hypot(card.point.latitude - point?.latitude,card.point.longitude - point?.longitude) < .005);
    matches.forEach(card => used.add(card.id));
    return hotelSummary(property,input,[...googleHotelOffers(property,input),...matches.flatMap(card => card.rates)]);
  });
  return [...cards,...providerCards.filter(card => !used.has(card.id))]
    .sort((a,b) => Number(b.match) - Number(a.match));
}

async function sendHotels(hotels, next, input) {
  const rates = await ilsExchangeRates(hotels.flatMap(hotel => hotel.rates));
  const priced = hotels.map(({point, ...hotel}) => ({...hotel,...hotelHeadline(hotel.rates,rates,input)}));
  return json({hotels:priced,next,rates});
}

async function hotels(request, env, details = false) {
  if (!sameSiteJson(request)) return json({error:"request"}, 400);
  let input;
  try { input = await request.json(); } catch { return json({error:"input"}, 400); }
  if (!hotelDatesValid(input)) return json({error:"query"}, 400);
  if (!env.SEARCHAPI_KEY) return json({error:"not_configured"}, 503);
  const common = {check_in_date:input.from, check_out_date:input.to, adults:input.adults,
    currency:"ILS", gl:"il", hl:details || /\p{Script=Hebrew}/u.test(input.destination ?? "") ? "iw" : "en"};
  try {
    if (details) {
      if (typeof input.token !== "string" || !/^[A-Za-z0-9_+=/-]{5,300}$/.test(input.token)) return json({error:"query"}, 400);
      const title = typeof input.title === "string" ? input.title.slice(0,200).replace(/[/\\%\p{Cc}]/gu," ").trim() : "";
      const stay = {check_in_date:input.from,check_out_date:input.to,adults:input.adults,rooms:1};
      const hasTitle = /[\p{L}\p{N}]/u.test(title);
      const [google, sky, kayak] = await Promise.all([
        searchApi({engine:"google_hotels_property", property_token:input.token, ...common}, env.SEARCHAPI_KEY,9000),
        hasTitle ? searchApi({engine:"skyscanner_hotels",q:title,...stay},env.SEARCHAPI_KEY,9000).catch(() => null) : null,
        hasTitle ? searchApi({engine:"kayak_hotels",q:title.slice(0,100),...stay},env.SEARCHAPI_KEY,9000).catch(() => null) : null
      ]);
      const property = google.property;
      const offers = [...googleHotelOffers(property,input),...metasearchHotelOffers(sky,property,input,"Skyscanner"),
        ...metasearchHotelOffers(kayak,property,input,"Kayak")];
      const propertyName = typeof property?.name === "string" ? property.name.trim() : "";
      const [booking, agodaURL] = await Promise.all([
        propertyName && !offers.some(offer => offer.seller === "Booking.com" && offer.total)
          ? searchApi({engine:"booking",q:propertyName.slice(0,180),currency:"ILS",...stay},env.SEARCHAPI_KEY,6000).catch(() => null)
          : null,
        agodaPropertyLink(offers,property,title,input,env.SEARCHAPI_KEY)
      ]);
      const bookingMatch = matchedHotel(booking,property,input);
      const bookingQuote = bookingMatch && bookingHotelQuote(bookingMatch);
      if (bookingQuote) offers.push(bookingQuote);
      const rates = await ilsExchangeRates(offers);
      return json({offers:selectHotelOffers(offers,rates,input), rates, agodaURL});
    }
    const destination = typeof input.destination === "string" ? input.destination.trim() : "";
    const city = typeof input.city === "string" ? input.city.trim() : "";
    if (destination.length < 2 || destination.length > 100 || city.length > 80) return json({error:"query"}, 400);
    const page = input.next?.page;
    const token = input.next?.token;
    if (page !== undefined && (!Number.isInteger(page) || page < 2 || page > 8)) return json({error:"query"}, 400);
    if (token !== undefined && (typeof token !== "string" || token.length > 3000 || !/^[A-Za-z0-9_+=/.-]+$/.test(token))) {
      return json({error:"query"}, 400);
    }
    const namedQuery = city && !destination.toLowerCase().includes(city.toLowerCase()) ? `${destination}, ${city}` : destination;
    const q = input.mode === "area" ? `מלונות ב${destination}` : namedQuery;
    const searchInput = {...input,destination,city};
    if (page) {
      const fallback = await bookingHotelFallback(searchInput, namedQuery, env, page);
      return sendHotels(fallback.hotels, fallback.next,searchInput);
    }
    const [data, providers] = await Promise.all([
      searchApi({engine:"google_hotels", q, property_type:"hotel", ...common,
        ...(token ? {next_page_token:token} : {})}, env.SEARCHAPI_KEY, 9000).catch(() => null),
      token ? null : bookingHotelFallback(searchInput,namedQuery,env).catch(() => null)
    ]);
    if (!data && !providers) return json({error:"unavailable"}, 502);
    const properties = [...list(data?.properties),data?.property].filter(item =>
      typeof item?.name === "string" && item.name.trim() &&
      typeof item.property_token === "string" && item.type !== "vacation_rental");
    const unique = [...new Map(properties.map(item => [item.property_token,item])).values()];
    const nextToken = data?.pagination?.next_page_token;
    const next = typeof nextToken === "string" && nextToken !== token ? {token:nextToken} : providers?.next ?? null;
    const cards = combineHotelCards(unique,providers?.hotels ?? [],searchInput);
    return sendHotels(cards,next,searchInput);
  } catch {
    return json({error:"unavailable"}, 502);
  }
}

const sourcedKosherProducts = new Map([
  ["775440475267",{name:"במבה תות, מארז 8 שקיות",brand:"Osem",symbol:"OU",source:"Whole And Natural",
    sourceURL:"https://www.wholeandnatural.com/osem-bamba-strawberry-snack-kosher-for-passover-family-pack-8-bags/"}],
  ["077544181557",{name:"במבה במילוי קרם אגוזי לוז, 60 גרם",brand:"Osem",symbol:"OU",source:"Whole And Natural",
    sourceURL:"https://www.wholeandnatural.com/osem-bamba-peanut-puffs-with-hazelnut-cream-filling-2-1-oz/"}],
  ["077544181571",{name:"במבה במילוי קרם אגוזי לוז, מארז 3 שקיות",brand:"Osem",symbol:"OU",source:"Whole And Natural",
    sourceURL:"https://www.wholeandnatural.com/osem-bamba-peanut-puffs-with-hazelnut-cream-filling-2-1-oz-pack-of-3/"}],
  ["838396000515",{name:"חזרת לבנה, 250 גרם",brand:"Zakuson",symbol:"OU",source:"GMI Trading",
    sourceURL:"https://gmi-trading.com/products/4244"}],
  ["047125203466",{name:"Strawberry Shortcake Cream Pie",brand:"Cyrus O’Leary’s",symbol:"OU-D",source:"מפרט היצרן Sara Lee Frozen Bakery",
    sourceURL:"https://saraleefrozenbakery.com/foodservice/products/20346/specsheet/20346.pdf"}],
  ["041345913068",{name:"Tangerine Smooth",brand:"Oregon Fruit",symbol:"OU",source:"מפרט היצרן Oregon Fruit",
    sourceURL:"https://www.webstaurantstore.com/documents/nutrition/oregon_fruit_in_hand_91306_tangerine_velvet_nutrition.pdf"}]
].map(([code,product]) => [code.padStart(14,"0"),product]));

function listKosherProducts(request) {
  if (request.method !== "GET") return json({error:"method"},405);
  const query = new URL(request.url).searchParams.get("q")?.trim() || "";
  if (query.length > 100) return json({error:"query"},400);
  const normalize = value => value.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
  const words = normalize(query).match(/[\p{L}\p{N}]+/gu) || [];
  const products = [...sourcedKosherProducts.values()].filter(product => {
    const brandAlias = product.brand === "Osem" ? "אסם אוסם bamba" : "";
    const searchText = normalize(`${product.name} ${product.brand} ${brandAlias} ${product.symbol}`);
    return !query || (words.length > 0 && words.every(word => searchText.includes(word)));
  });
  return json({products});
}

const kosherLabelSymbols = {
  "en:orthodox-union-kosher":"OU", "en:ou-kosher":"OU", "en:orthodox-union":"OU",
  "en:ou-d":"OU-D", "en:ou-de":"OU-DE", "en:ou-p":"OU-P", "en:ou-m":"OU-M", "en:ou-f":"OU-F",
  "en:organized-kashrut-kosher":"OK", "en:star-k-kosher":"STAR-K", "en:star-d-kosher":"STAR-D",
  "en:crc-pareve":"cRc", "en:kof-k":"KOF-K", "en:kosher-ldb":"LBD",
  "en:kashrut-division-of-the-london-beth-din":"KLBD", "en:mk-kosher":"MK",
  "en:kosher-supervision-of-america":"KSA", "en:kosher-check":"Kosher Check"
};
const kosherGenericLabels = new Set(["en:kosher","en:kosher-certified","en:kosher-dairy","en:kosher-pareve","en:kosher-parve"]);

function foodKosherReport(values) {
  const labels = list(values);
  if (labels.includes("en:not-kosher")) return {status:"unknown",symbols:[]};
  const symbols = [...new Set(labels.filter(label => Object.hasOwn(kosherLabelSymbols,label)).map(label => kosherLabelSymbols[label]))];
  const specificOU = symbols.some(symbol => symbol.startsWith("OU-"));
  return {status:symbols.length || labels.some(label => kosherGenericLabels.has(label)) ? "reported" : "unknown",
    symbols:specificOU ? symbols.filter(symbol => symbol !== "OU") : symbols};
}

async function lookupKosherBarcode(request) {
  if (request.method !== "GET") return json({error:"method"},405);
  const code = new URL(request.url).searchParams.get("code") || "";
  if (!validFoodBarcode(code)) return json({error:"barcode"},400);
  const sourced = sourcedKosherProducts.get(code.padStart(14,"0"));
  if (sourced) return json({...sourced,status:"source_listed",symbols:[sourced.symbol]});
  try {
    const url = new URL(`https://world.openfoodfacts.org/api/v3/product/${code}`);
    url.searchParams.set("fields","product_name,product_name_he,brands,labels_tags");
    const response = await fetch(url,{
      headers:{"User-Agent":"MetzaLiBezol/0.6 (https://metza-li-bezol-demo.lionehost.chatgpt.site)"},
      signal:AbortSignal.timeout(6500)
    });
    if (response.status === 404) return json({status:"not_found"});
    if (!response.ok) return json({error:"unavailable"},502);
    const {product,result} = await response.json();
    if (result?.id === "product_not_found") return json({status:"not_found"});
    if (!product || typeof product !== "object") return json({error:"unavailable"},502);
    const crop = value => typeof value === "string" ? value.trim().slice(0,180) : "";
    return json({
      ...foodKosherReport(product.labels_tags),
      name:crop(product.product_name_he || product.product_name),brand:crop(product.brands)
    });
  } catch {
    return json({error:"unavailable"},502);
  }
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path === "/api/products") return search(request, env);
    if (path === "/api/flights") return flights(request, env);
    if (path === "/api/hotels") return hotels(request, env);
    if (path === "/api/hotel-offers") return hotels(request, env, true);
    if (path === "/api/kosher-products") return listKosherProducts(request);
    if (path === "/api/kosher-barcode") return lookupKosherBarcode(request);
    if (request.method !== "GET" && request.method !== "HEAD") return new Response(null, {status: 405});
    const asset = assets[path === "/" ? "/index.html" : path];
    if (!asset) return new Response(null, {status: 404});
    const headers = {"Content-Type": asset.type, "X-Content-Type-Options": "nosniff", "Cache-Control": "no-cache"};
    if (request.method === "HEAD") return new Response(null, {headers});
    const bytes = Uint8Array.from(atob(asset.data), character => character.charCodeAt(0));
    const body = asset.gzip ? new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")) : bytes;
    return new Response(body, {headers});
  }
};
