const shoppingPhrases = [
  ["סטרימר לטלוויזיה","Android TV streaming box"],
  ["מזרים מדיה","TV streaming media player"],
  ["קופסת טלוויזיה","Android TV box"],
  ["סטרימרים","Android TV streaming box"],
  ["סטרימר","Android TV streaming box"],
  ["אפל טי וי","Apple TV"],
  ["כרום קאסט","Chromecast"],
  ["נטפליקס","Netflix"],
  ["שיאומי","Xiaomi"],
  ["סמסונג","Samsung"],
  ["אפל","Apple"],
  ["סוני","Sony"],
  ["לנובו","Lenovo"],
  ["פיליפס","Philips"],
  ["לוגיטק","Logitech"],
  ["מחשב נייד","laptop"],
  ["מחשב נייח","desktop computer"],
  ["מסך מחשב","computer monitor"],
  ["אוזניות אלחוטיות","wireless headphones"],
  ["אוזניות","headphones"],
  ["נעלי ריצה","running shoes"],
  ["נעלי ספורט","sneakers"],
  ["שואב אבק רובוטי","robot vacuum cleaner"],
  ["שואב אבק","vacuum cleaner"],
  ["מכונת קפה","coffee machine"],
  ["שעון חכם","smartwatch"],
  ["תיק גב","backpack"],
  ["כבל טעינה","charging cable"],
  ["כבלי HDMI","HDMI cables"],
  ["כבלים","cables"],
  ["כבל","cable"],
  ["מטען נייד","power bank"],
  ["מקלדת","keyboard"],
  ["עכבר אלחוטי","wireless mouse"],
  ["רמקול","speaker"],
  ["טלפון נייד","smartphone"],
  ["מצלמת אבטחה","security camera"],
  ["מצלמה","camera"],
  ["טלוויזיה","television"],
  ["שלט","remote control"],
  ["מיקרוגל","microwave"],
  ["בלנדר","blender"],
  ["מדפסת","printer"],
  ["הארד דיסק","hard drive"],
  ["ראוטר","router"],
  ["נתב","router"],
  ["אלחוטי","wireless"],
  ["אלחוטית","wireless"]
];

function shoppingQuery(query) {
  let value = query.normalize("NFKC").replace(/[\u0591-\u05bd\u05bf-\u05c7]/g, "");
  for (const [hebrew, english] of shoppingPhrases) {
    const term = new RegExp(`(^|[^\\p{L}\\p{N}])(?:ה)?${hebrew}(?=$|[^\\p{L}\\p{N}])`, "gu");
    value = value.replace(term, (_, gap) => gap + english);
  }
  return value.trim();
}

function matchesStreamingDevice(title) {
  return /\b(roku|chromecast|fire tv|apple tv|mi box|tv stick|streaming (?:box|stick|device|player)|media player|tv box)\b|סטרימר|מזרים מדיה/i.test(title) &&
    !/\b(case|cover|bracket|mount|replacement|cable|adapter|protector|only remote)\b|^(?:remote|compatible with|control for)\b|^(?:שלט|כיסוי|מתאם|כבל)/i.test(productName(title));
}

function productName(title) {
  return title.trim().split(/\s+(?:with|includes?|כולל(?:ת)?)\s+/iu,1)[0];
}

function productSearchTerms(query) {
  const clean = query.normalize("NFKC")
    .replace(/^(?:אני (?:מחפש|מחפשת|רוצה)|תמצאו לי|מצא לי|חפשו(?: לי)?)\s+/u,"");
  const [requested, excluded = ""] = clean.split(/\s+(?:בלי|ללא)\s+/u,2);
  const budget = /(?:\s|^)(?:עד|בתקציב של)\s*(₪\s*)?(\d+(?:,\d{3})*(?:\.\d{1,2})?)\s*(שקל(?:ים)?|ש[״"']?ח|₪|ILS)?$/iu;
  const limit = requested.match(budget);
  const maxIls = limit ? Number(limit[2].replaceAll(",","")) : null;
  const original = requested.replace(budget,"").trim();
  const translated = shoppingQuery(original);
  const exclusions = excluded.split(/\s*(?:,|\s+ו(?=\S))\s*/u).map(term => term.trim()).filter(Boolean);
  const excludedTerms = [...new Set(exclusions.flatMap(term => [term,shoppingQuery(term)]))]
    .filter(Boolean).slice(0,12).map(term => new RegExp(
      "(?<![\\p{L}\\p{N}])" + RegExp.escape(term) + "(?![\\p{L}\\p{N}])","iu"
    ));
  const models = [...translated.matchAll(/\b(?:iphone |pixel |galaxy [a-z]?|[a-z]{1,12}-?)?\d[a-z0-9]*\b/gi)]
    .map(([term]) => term.toLowerCase().replace(/[- ]/g,""))
    .filter(term => /^[a-z]+\d|\d[a-z]/.test(term) && !/^(?:[23458]k|\d+(?:gb|tb|hz|mhz|ghz|w|v|mah|mm|cm|mp|g|kg|in))$/.test(term))
    .map(term => new RegExp("\\b" + term.replace(/[a-z](?=\d)|\d(?=[a-z])/g,"$&[- ]?") + "\\b","i"));
  const streaming = /Android TV streaming box|TV streaming (?:media player|device)|סטרימר/i.test(translated) &&
    !/שלט|כיסוי|מתאם|כבל|\b(?:remote|case|cable|cover|adapter)\b/i.test(original);
  const accessory = /\b(?:case|cover|cables?|adapter|remote|charger|protector|mount|replacement)\b|כיסוי|כבל|מטען|מתאם|שלט/i;
  return {original,translated,maxIls,excludedTerms,models,streaming,excludeAccessories:!accessory.test(original)};
}
