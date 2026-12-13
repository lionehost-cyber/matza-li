const shoppingPhrases = [
  ["סטרימר לטלוויזיה","Android TV streaming box"],
  ["מזרים מדיה","TV streaming media player"],
  ["קופסת טלוויזיה","Android TV box"],
  ["סטרימרים","Android TV streaming box"],
  ["סטרימר","Android TV streaming box"],
  ["אפל טי וי","Apple TV"],
  ["כרום קאסט","Chromecast"],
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
  return /\b(roku|chromecast|fire tv|apple tv|mi box|tv stick|streaming (?:box|stick|device|player)|media player|tv box)\b/i.test(title) &&
    !/\b(case|cover|bracket|mount|replacement|cable|adapter|protector|only remote)\b/i.test(title) &&
    !/^(?:remote|compatible with|control for)\b/i.test(title.trim());
}
