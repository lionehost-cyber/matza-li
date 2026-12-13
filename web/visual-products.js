const visualModelUrl = "https://storage.googleapis.com/tfjs-models/tfjs/mobilenet_v1_1.0_224/model.json";
let productImageModel;
let productFeatureModel;

function loadProductImageModel() {
  if (!productImageModel) {
    productImageModel = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "./visual-tf.min.js";
      script.onload = () => resolve(window.tf);
      script.onerror = () => {
        script.remove();
        reject(new Error("Image classifier library unavailable"));
      };
      if (window.tf) resolve(window.tf);
      else document.head.append(script);
    }).then(tf => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 25000);
      return tf.loadLayersModel(visualModelUrl, {
        fetchFunc: (url, init) => fetch(url, {...init, signal:controller.signal})
      }).finally(() => clearTimeout(timeout));
    }).catch(error => {
      productImageModel = undefined;
      throw error;
    });
  }
  return productImageModel;
}

function matchVisualScores(scores) {
  let top = 0;
  for (let i = 1; i < scores.length; i++) if (scores[i] > scores[top]) top = i;
  const groups = Object.entries(visualCategories).map(([category, data]) => ({
    category, query:data.query, label:data.label,
    score:data.ids.reduce((sum,id) => sum + (scores[id] || 0), 0),
    includesTop:data.ids.includes(top)
  })).sort((a,b) => b.score-a.score);
  const [best, next] = groups;
  if (!best.includesTop || best.score < .24 || next.score > best.score * .72) return null;
  return best;
}

function visualPixels(image, scale = 1) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 224;
  const context = canvas.getContext("2d");
  const width = image.naturalWidth * scale;
  const height = image.naturalHeight * scale;
  const ratio = 224 / Math.max(width, height);
  context.fillStyle = "#fff";
  context.fillRect(0, 0, 224, 224);
  context.drawImage(image, (image.naturalWidth-width)/2, (image.naturalHeight-height)/2, width, height,
    (224-width*ratio)/2, (224-height*ratio)/2, width*ratio, height*ratio);
  return window.tf.browser.fromPixels(canvas).toFloat().div(127.5).sub(1);
}

async function recognizeProductImage(image) {
  const model = await loadProductImageModel();
  const tf = window.tf;
  for (const scale of [1, .75]) {
    const predictions = tf.tidy(() => model.predict(visualPixels(image, scale).expandDims()));
    try {
      const match = matchVisualScores(await predictions.data());
      if (match) return {...match, features:await productFeatures(image, scale).catch(() => null)};
    } finally {
      predictions.dispose();
    }
  }
  return null;
}

async function productFeatures(image, scale) {
  const model = await loadProductImageModel();
  const tf = window.tf;
  if (!productFeatureModel) {
    productFeatureModel = tf.model({inputs:model.inputs, outputs:model.getLayer("global_average_pooling2d_1").output});
  }
  const vector = tf.tidy(() => {
    const features = productFeatureModel.predict(visualPixels(image, scale).expandDims()).flatten();
    return features.div(features.norm().maximum(1e-5));
  });
  try { return await vector.data(); } finally { vector.dispose(); }
}

function loadComparisonImage(url) {
  if (!url) return Promise.resolve(null);
  return new Promise(resolve => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.referrerPolicy = "no-referrer";
    const finish = value => {
      clearTimeout(timer);
      image.onload = image.onerror = null;
      resolve(value);
    };
    const timer = setTimeout(() => { finish(null); image.removeAttribute("src"); }, 2000);
    image.onload = () => finish(image);
    image.onerror = () => finish(null);
    image.src = url;
  });
}

async function rankPhotoOffers(sources, reference, signal) {
  const candidates = sources.flatMap(source => source.offers.slice(0, 8));
  const images = await Promise.all(candidates.map(offer => loadComparisonImage(offer.image)));
  const scores = new Map();
  for (let i = 0; i < images.length && !signal.aborted; i++) {
    if (!images[i]) continue;
    try {
      const vector = await productFeatures(images[i], 1);
      let similarity = 0;
      for (let j = 0; j < vector.length; j++) similarity += vector[j] * reference[j];
      scores.set(candidates[i], similarity);
    } catch {
      // Offers without a comparable thumbnail still pass the category filter.
    }
  }
  return sources.map(source => {
    const compared = source.offers.filter(offer => scores.has(offer))
      .sort((a,b) => scores.get(b) - scores.get(a));
    if (compared.length < 3) return source;
    const threshold = Math.max(.40, scores.get(compared[0]) * .72);
    return {...source, offers:compared.filter(offer => scores.get(offer) >= threshold)};
  });
}
