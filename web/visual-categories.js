// ImageNet class IDs for the shopping categories that this classifier can recognize.
const visualCategories = {
  shoes: {ids:[770], query:"running shoes sneakers", label:"נעלי ספורט", match:/\b(shoes?|sneakers?|trainers?)\b/i},
  sandals: {ids:[774], query:"sandals footwear", label:"סנדלים", match:/\b(sandal|sandals|slides)\b/i},
  boots: {ids:[514], query:"cowboy boots", label:"מגפיים", match:/\bboots?\b/i},
  bag: {ids:[414], query:"backpack", label:"תיק גב", match:/\b(backpacks?|rucksacks?|knapsacks?)\b/i},
  purse: {ids:[748], query:"handbag purse", label:"תיק יד", match:/\b(handbags?|purses?|shoulder bag)\b/i},
  wallet: {ids:[893], query:"wallet", label:"ארנק", match:/\b(wallets?|billfolds?)\b/i},
  glasses: {ids:[836,837], query:"sunglasses", label:"משקפי שמש", match:/\b(sunglasses|sun glasses)\b/i},
  watch: {ids:[531], query:"digital watch wristwatch", label:"שעון יד דיגיטלי", match:/\b(watch|wristwatch|smartwatch)\b/i},
  phone: {ids:[487], query:"smartphone unlocked", label:"טלפון נייד", match:/\b(smartphone|smart phone|cell phone|mobile phone|iphone|galaxy|pixel)\b/i},
  laptop: {ids:[620,681], query:"laptop computer", label:"מחשב נייד", match:/\b(laptop|notebook|chromebook|macbook)\b/i},
  desktop: {ids:[527], query:"desktop computer", label:"מחשב שולחני", match:/\b(desktop computer|desktop pc|workstation pc|gaming pc|all.in.one pc)\b/i},
  keyboard: {ids:[508], query:"computer keyboard", label:"מקלדת מחשב", match:/\bkeyboards?\b/i},
  mouse: {ids:[673], query:"computer mouse", label:"עכבר מחשב", match:/\b(mouse|computer mice)\b/i},
  monitor: {ids:[664], query:"computer monitor display", label:"מסך מחשב", match:/\b(monitors?|computer display)\b/i},
  television: {ids:[851], query:"smart television TV", label:"טלוויזיה", match:/\b(television|smart tv|led tv|oled tv)\b/i},
  camera: {ids:[732,759], query:"digital camera", label:"מצלמה", match:/\b(camera|dslr|mirrorless)\b/i},
  printer: {ids:[742], query:"home printer", label:"מדפסת", match:/\b(printer|all.in.one printer)\b/i},
  projector: {ids:[745], query:"video projector", label:"מקרן", match:/\bprojectors?\b/i},
  mic: {ids:[650], query:"microphone", label:"מיקרופון", match:/\bmicrophones?\b/i},
  speaker: {ids:[632], query:"audio speaker", label:"רמקול", match:/\b(speakers?|loudspeakers?)\b/i},
  bike: {ids:[444,671], query:"bicycle mountain bike", label:"אופניים", match:/\b(bikes?|bicycles?)\b/i},
  vacuum: {ids:[882], query:"vacuum cleaner", label:"שואב אבק", match:/\b(vacuum cleaner|stick vacuum|robot vacuum)\b/i},
  toaster: {ids:[859], query:"bread toaster", label:"מצנם", match:/\btoasters?\b/i},
  fan: {ids:[545], query:"room electric fan", label:"מאוורר", match:/\b(electric fan|desk fan|table fan|floor fan|pedestal fan|tower fan)\b/i},
  iron: {ids:[606], query:"clothes steam iron", label:"מגהץ", match:/\b(steam iron|clothes iron|dry iron)\b/i},
  coffee: {ids:[550], query:"espresso machine", label:"מכונת אספרסו", match:/\b(espresso machine|espresso maker|coffee machine|coffee maker)\b/i},
  microwave: {ids:[651], query:"microwave oven", label:"מיקרוגל", match:/\bmicrowave\b/i},
  mug: {ids:[504], query:"coffee mug", label:"ספל", match:/\b(mugs?|coffee cups?)\b/i},
  bottle: {ids:[898], query:"reusable water bottle", label:"בקבוק שתייה", match:/\b(water bottle|drink bottle|drinking bottle)\b/i},
  guitar: {ids:[402,546], query:"guitar instrument", label:"גיטרה", match:/\b(guitar|guitars)\b/i},
  lamp: {ids:[846], query:"table lamp", label:"מנורת שולחן", match:/\b(table lamps?|desk lamps?|bedside lamps?)\b/i},
  drill: {ids:[740], query:"cordless electric drill", label:"מקדחה", match:/\b(power drill|electric drill|cordless drill|hammer drill)\b/i},
  jeans: {ids:[608], query:"denim jeans", label:"מכנסי ג׳ינס", match:/\b(jeans|denim pants)\b/i}
};

const photoAccessory = /\b(case|cover|sleeve|mount|bracket|replacement|accessor(?:y|ies)|sticker|protector|adapter|charger|spare part|for parts|keycaps?|watch bands?|watch straps?|lens caps?|empty bottle|shoe laces|insoles?|ink cartridges?|toner|drill bits?|lamp shades?)\b/i;

function matchesPhotoCategory(title, category) {
  const group = Object.hasOwn(visualCategories, category) ? visualCategories[category] : null;
  return Boolean(group && group.match.test(title) && !photoAccessory.test(title));
}
