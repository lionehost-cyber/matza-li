const photoStatus = $("#photoStatus");
const photoPreview = $("#photoPreview");
let ocrScript;
let photoUrl;
let readingPhoto = false;

function loadOcr() {
  if (!ocrScript) {
    ocrScript = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "./ocr.min.js";
      script.onload = () => resolve(window.Tesseract);
      script.onerror = () => {
        script.remove();
        ocrScript = undefined;
        reject(new Error("OCR engine unavailable"));
      };
      document.head.append(script);
    });
  }
  return ocrScript;
}

function recognizedQuery(text) {
  const lines = text.split(/\r?\n/).map(line => line.trim().replace(/\s+/g, " "))
    .filter(line => /[\p{L}\p{N}]{2}/u.test(line) && line.length <= 90);
  return [...new Set(lines)].slice(0, 3).join(" ").slice(0, 140);
}

async function readPhoto(input) {
  const file = input.files[0];
  input.value = "";
  if (!file || readingPhoto) return;
  if (file.size > 20 * 1024 * 1024) {
    photoStatus.textContent = "התמונה גדולה מדי. בחרו תמונה עד 20 מגה־בייט.";
    return;
  }
  if (photoUrl) URL.revokeObjectURL(photoUrl);
  photoUrl = URL.createObjectURL(file);
  photoPreview.src = photoUrl;
  photoPreview.classList.remove("hidden");
  readingPhoto = true;
  const previousSearch = activeSearch;
  const buttons = [$("#takePhoto"), $("#choosePhoto")];
  for (const button of buttons) button.disabled = true;
  photoStatus.textContent = "מזהים את המוצר מהתמונה…";
  let worker;
  try {
    await photoPreview.decode();
    if (!localAndroid) {
      const match = await recognizeProductImage(photoPreview).catch(() => null);
      if (match && activeSearch === previousSearch) {
        photoStatus.textContent = `זוהה סוג מוצר: ${match.label}. מחפשים מוצרים מאותה קטגוריה.`;
        searchProducts(match);
        showPhotoResults();
        return;
      }
    }
    if (activeSearch !== previousSearch) {
      photoStatus.textContent = "אפשר לבחור תמונה אחרת כדי להתחיל חיפוש מהתמונה.";
      return;
    }
    photoStatus.textContent = "מנסים לקרוא שם או דגם מהתמונה…";
    const engine = await loadOcr();
    const asset = name => new URL(name, document.baseURI).href;
    worker = await engine.createWorker(["eng", "heb"], 1, {
      workerPath: asset("./ocr-worker.min.js"),
      corePath: asset("./tesseract-core-lstm.wasm.js"),
      langPath: asset("./"),
      workerBlobURL: false
    });
    const {data} = await worker.recognize(photoPreview);
    const query = data.confidence >= 45 ? recognizedQuery(data.text) : "";
    if (!query) {
      photoStatus.textContent = "לא זיהינו את המוצר בביטחון. נסו לצלם מוצר אחד במרכז התמונה או לצלם את התווית.";
    } else if (activeSearch === previousSearch) {
      photoStatus.textContent = "זוהה כיתוב בתמונה. מחפשים הצעות לפי המידע שזוהה.";
      searchProducts({query, label:query, fromText:true});
      showPhotoResults();
    } else {
      photoStatus.textContent = "אפשר לבחור תמונה אחרת כדי להתחיל חיפוש מהתמונה.";
    }
  } catch {
    photoStatus.textContent = "קריאת התמונה נכשלה. נסו צילום אחר או בחרו תמונת JPG או PNG.";
  } finally {
    if (worker) await worker.terminate().catch(() => {});
    readingPhoto = false;
    for (const button of buttons) button.disabled = false;
  }
}

function showPhotoResults() {
  if (!$("#searchView").classList.contains("hidden")) {
    $("#results").scrollIntoView({behavior:"smooth"});
  }
}

for (const [buttonId, inputId] of [["#takePhoto", "#cameraInput"], ["#choosePhoto", "#photoInput"]]) {
  const input = $(inputId);
  $(buttonId).addEventListener("click", () => input.click());
  input.addEventListener("change", () => readPhoto(input));
}
