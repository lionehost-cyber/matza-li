const barcodeForm = $("#kosherBarcodeForm");
const barcodeField = $("#kosherBarcode");
const barcodeStatus = $("#barcodeStatus");
const barcodeResult = $("#barcodeResult");
const barcodeVideo = $("#barcodePreview");
$("#jumpToBarcode").addEventListener("click",() => {
  $("#barcodeTitle").scrollIntoView({block:"start"});
  $("#startBarcodeCamera").focus({preventScroll:true});
});
let barcodeLibrary;
let barcodeCamera;
let barcodeLookup;

function loadBarcodeReader() {
  barcodeLibrary ||= new Promise((resolve,reject) => {
    const script = document.createElement("script");
    script.src = "./zxing-browser.min.js";
    script.onload = () => resolve(window.ZXingBrowser);
    script.onerror = () => {
      script.remove();
      barcodeLibrary = undefined;
      reject(new Error("Barcode reader unavailable"));
    };
    document.head.append(script);
  });
  return barcodeLibrary.then(library => new library.BrowserMultiFormatOneDReader());
}

function stopBarcodeCamera() {
  const camera = barcodeCamera;
  barcodeCamera = null;
  if (!camera) return;
  clearTimeout(camera.timer);
  camera.controls?.stop();
  camera.stream?.getTracks().forEach(track => track.stop());
  barcodeVideo.srcObject = null;
  barcodeVideo.classList.add("hidden");
  $("#startBarcodeCamera").disabled = false;
  $("#stopBarcodeCamera").classList.add("hidden");
}

function useScannedBarcode(value) {
  if (!validFoodBarcode(value)) return false;
  stopBarcodeCamera();
  barcodeField.value = value;
  barcodeForm.requestSubmit();
  return true;
}

async function startBarcodeCamera() {
  stopBarcodeCamera();
  barcodeLookup?.abort();
  const camera = {};
  barcodeCamera = camera;
  $("#startBarcodeCamera").disabled = true;
  $("#stopBarcodeCamera").classList.remove("hidden");
  barcodeResult.replaceChildren();
  barcodeStatus.textContent = "פותחים מצלמה…";
  try {
    const reader = await loadBarcodeReader();
    if (barcodeCamera !== camera) return;
    const stream = await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:"environment"}}});
    if (barcodeCamera !== camera) {
      stream.getTracks().forEach(track => track.stop());
      return;
    }
    camera.stream = stream;
    barcodeVideo.classList.remove("hidden");
    barcodeStatus.textContent = "כוונו את המצלמה לברקוד שעל האריזה.";
    camera.timer = setTimeout(() => {
      stopBarcodeCamera();
      barcodeStatus.textContent = "לא נקרא ברקוד. נסו שוב עם תאורה טובה, בחרו תמונה או הקלידו את המספר.";
    },45000);
    camera.controls = await reader.decodeFromStream(stream,barcodeVideo,result => {
      if (result && barcodeCamera === camera) useScannedBarcode(result.getText());
    });
    if (barcodeCamera !== camera) camera.controls.stop();
  } catch {
    if (barcodeCamera !== camera) return;
    stopBarcodeCamera();
    barcodeStatus.textContent = "לא הצלחנו לפתוח מצלמה. אפשר להעלות תמונה או להקליד את הברקוד.";
  }
}

function renderBarcodeLookup(code, data) {
  const found = data.status !== "not_found";
  addText(barcodeResult,"h3",found && data.name ? data.name : `ברקוד ${code}`).dir = "auto";
  if (data.brand) addText(barcodeResult,"p",data.brand).dir = "auto";
  if (data.status === "source_listed") {
    addText(barcodeResult,"strong","נמצא סימון כשרות במפרט של המוצר עם הברקוד הזה.");
  } else if (data.status === "reported") {
    addText(barcodeResult,"strong","במאגר מופיע סימון כשרות שדיווחה הקהילה.");
  } else if (found) {
    addText(barcodeResult,"strong","המוצר נמצא. מצב הכשרות לא ידוע.");
  } else {
    addText(barcodeResult,"strong","המוצר לא נמצא במאגר. מצב הכשרות לא ידוע.");
  }
  if (data.symbols?.length) {
    const symbols = addText(barcodeResult,"ul","");
    symbols.className = "barcode-kosher-symbols";
    symbols.setAttribute("aria-label","סימוני כשרות שדווחו");
    for (const symbol of data.symbols) addText(symbols,"li",symbol).dir = "ltr";
  }
  addText(barcodeResult,"p","בדקו שעל האריזה יש הכשר שאתם סומכים עליו, או אמתו את המוצר מול גוף הכשרות.");
  const links = addText(barcodeResult,"div","");
  links.className = "hotel-links kosher-links";
  if (data.sourceURL) kosherLink(links,data.source,data.sourceURL);
  else if (found) kosherLink(links,"Open Food Facts",`https://world.openfoodfacts.org/product/${code}`);
  kosherLink(links,"חיפוש במאגר הרשמי של OU","https://oukosher.org/product-search/");
  if (data.symbols?.some(symbol => symbol === "OU" || symbol.startsWith("OU-"))) {
    kosherLink(links,"משמעות סימוני OU","https://oukosher.org/blog/industrial-kosher/all-ou-symbols-explained/");
  }
  const guide = kosherProductGuides[kosherCountryCode(kosherCountry.value)];
  if (guide) kosherLink(links,guide[0],guide[2]);
}

barcodeForm.addEventListener("submit",async event => {
  event.preventDefault();
  stopBarcodeCamera();
  barcodeLookup?.abort();
  barcodeResult.replaceChildren();
  const code = barcodeField.value.replace(/[\s-]/g,"");
  if (!validFoodBarcode(code)) {
    barcodeStatus.textContent = "מספר הברקוד לא תקין. בדקו את הספרות שעל האריזה.";
    return;
  }
  barcodeField.value = code;
  const request = new AbortController();
  barcodeLookup = request;
  barcodeStatus.textContent = "מחפשים את המוצר לפי הברקוד…";
  try {
    const response = await fetch(`/api/kosher-barcode?code=${code}`,{signal:request.signal});
    if (!response.ok) throw new Error("Lookup failed");
    const data = await response.json();
    if (request.signal.aborted) return;
    barcodeStatus.textContent = "";
    renderBarcodeLookup(code,data);
  } catch {
    if (!request.signal.aborted) barcodeStatus.textContent = "מאגר המוצרים לא זמין כרגע. אפשר לנסות שוב מאוחר יותר.";
  }
});

$("#startBarcodeCamera").addEventListener("click",startBarcodeCamera);
$("#stopBarcodeCamera").addEventListener("click",() => {
  stopBarcodeCamera();
  barcodeStatus.textContent = "המצלמה נסגרה.";
});
$("#pickBarcodeImage").addEventListener("click",() => $("#barcodeImage").click());
$("#barcodeImage").addEventListener("change",async event => {
  const input = event.currentTarget;
  const file = input.files[0];
  input.value = "";
  if (!file) return;
  stopBarcodeCamera();
  barcodeLookup?.abort();
  barcodeResult.replaceChildren();
  barcodeStatus.textContent = "קוראים ברקוד מהתמונה…";
  const url = URL.createObjectURL(file);
  $("#pickBarcodeImage").disabled = true;
  $("#startBarcodeCamera").disabled = true;
  try {
    const reader = await loadBarcodeReader();
    const result = await reader.decodeFromImageUrl(url);
    if (!useScannedBarcode(result.getText())) throw new Error("Invalid food barcode");
  } catch {
    barcodeStatus.textContent = "לא נמצא ברקוד תקין בתמונה. נסו צילום חד יותר או הקלידו את המספר.";
  } finally {
    URL.revokeObjectURL(url);
    $("#pickBarcodeImage").disabled = false;
    $("#startBarcodeCamera").disabled = false;
  }
});
document.addEventListener("visibilitychange",() => {
  if (document.hidden && barcodeCamera) {
    stopBarcodeCamera();
    barcodeStatus.textContent = "המצלמה נסגרה.";
  }
});
window.addEventListener("pagehide",stopBarcodeCamera);
