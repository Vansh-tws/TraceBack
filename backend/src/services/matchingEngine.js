export const DEFAULT_MATCHING_WEIGHTS = {
  textSimilarity: 0.3,
  category: 0.2,
  attributes: 0.25,
  location: 0.15,
  date: 0.1,
};

export const MIN_MATCH_SCORE = 35;

const STOPWORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'of', 'with', 'in', 'on', 'at', 'to', 'for',
  'my', 'lost', 'found', 'item', 'near', 'around', 'please', 'help', 'missing',
]);

const SYNONYM_GROUPS = [
  ['earbuds', 'earphones', 'airpods', 'headphones', 'headset', 'tws'],
  ['bottle', 'flask', 'thermos', 'hydroflask', 'sipper', 'tumbler'],
  ['glasses', 'spectacles', 'eyeglasses', 'specs', 'eyewear', 'sunglasses'],
  ['laptop', 'notebook', 'macbook', 'thinkpad', 'ultrabook', 'chromebook'],
  ['charger', 'adapter', 'powerbrick', 'cable', 'cord', 'usbc'],
  ['bag', 'backpack', 'rucksack', 'knapsack', 'satchel', 'tote'],
  ['wallet', 'purse', 'cardholder', 'billfold', 'pouch'],
  ['id', 'idcard', 'badge', 'card', 'smartcard', 'permit', 'pass'],
  ['phone', 'mobile', 'smartphone', 'iphone', 'android', 'cellphone'],
  ['watch', 'smartwatch', 'wristwatch', 'timepiece'],
  ['keys', 'key', 'keychain', 'keyring', 'fob'],
  ['umbrella', 'parasol'],
  ['calculator', 'calc'],
];

const SYNONYM_MAP = new Map();
for (const group of SYNONYM_GROUPS) {
  const canonical = group[0];
  for (const term of group) {
    SYNONYM_MAP.set(term, canonical);
  }
}

const COLOUR_SYNONYM_GROUPS = [
  ['black', 'charcoal', 'onyx', 'obsidian', 'dark'],
  ['silver', 'grey', 'gray', 'metallic', 'spacegrey', 'slate'],
  ['blue', 'navy', 'cobalt', 'royal', 'azure'],
  ['red', 'maroon', 'crimson', 'burgundy'],
  ['white', 'cream', 'ivory', 'beige', 'offwhite'],
  ['brown', 'tan', 'camel', 'chocolate', 'leather'],
  ['green', 'olive', 'emerald', 'mint', 'teal'],
];

const COLOUR_MAP = new Map();
for (const group of COLOUR_SYNONYM_GROUPS) {
  const canonical = group[0];
  for (const term of group) {
    COLOUR_MAP.set(term, canonical);
  }
}

const RELATED_CATEGORIES = new Map([
  ['WALLETS_BAGS', new Set(['ID_CARDS_DOCUMENTS'])],
  ['ID_CARDS_DOCUMENTS', new Set(['WALLETS_BAGS'])],
  ['ELECTRONICS', new Set(['ACCESSORIES_WATCHES'])],
  ['ACCESSORIES_WATCHES', new Set(['ELECTRONICS'])],
]);

/**
 * Normalizes text into canonical, stopword-free tokens with synonym mapping.
 */
export function tokenizeNormalized(text) {
  const rawTokens = String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));

  return rawTokens.map((token) => SYNONYM_MAP.get(token) || token);
}

/**
 * Computes Sørensen-Dice bigram similarity in [0, 1] for fuzzy typo tolerance.
 */
export function diceBigramSimilarity(a, b) {
  const strA = String(a || '').toLowerCase();
  const strB = String(b || '').toLowerCase();
  if (!strA || !strB) return 0;
  if (strA === strB) return 1;
  if (strA.length < 2 || strB.length < 2) return 0;

  const bigramsA = new Map();
  for (let i = 0; i < strA.length - 1; i += 1) {
    const bg = strA.slice(i, i + 2);
    bigramsA.set(bg, (bigramsA.get(bg) || 0) + 1);
  }

  let matches = 0;
  for (let i = 0; i < strB.length - 1; i += 1) {
    const bg = strB.slice(i, i + 2);
    const count = bigramsA.get(bg) || 0;
    if (count > 0) {
      matches += 1;
      bigramsA.set(bg, count - 1);
    }
  }

  return (2 * matches) / (strA.length - 1 + (strB.length - 1));
}

/**
 * Computes normalized text similarity combining exact/synonym Jaccard + fuzzy token alignment.
 */
export function computeTextSimilarity(textA, textB) {
  const tokensA = Array.from(new Set(tokenizeNormalized(textA)));
  const tokensB = Array.from(new Set(tokenizeNormalized(textB)));
  if (tokensA.length === 0 || tokensB.length === 0) return 0;

  const setB = new Set(tokensB);
  let exactMatches = 0;
  let fuzzySum = 0;

  for (const tA of tokensA) {
    if (setB.has(tA)) {
      exactMatches += 1;
      fuzzySum += 1;
      continue;
    }

    if (tA.length >= 4) {
      let bestFuzzy = 0;
      for (const tB of tokensB) {
        if (tB.length < 4) continue;
        const sim = diceBigramSimilarity(tA, tB);
        if (sim > bestFuzzy) bestFuzzy = sim;
      }
      if (bestFuzzy >= 0.65) {
        fuzzySum += bestFuzzy;
      }
    }
  }

  const unionSize = new Set([...tokensA, ...tokensB]).size;
  const jaccard = Math.max(exactMatches, fuzzySum * 0.85) / unionSize;
  const fuzzyCoverage = fuzzySum / Math.max(tokensA.length, tokensB.length);

  return Math.min(1, 0.55 * jaccard + 0.45 * fuzzyCoverage);
}

function normalizeColour(colour) {
  const tokens = String(colour || '')
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  return tokens.map((t) => COLOUR_MAP.get(t) || t);
}

function normalizeMaskedId(val) {
  return String(val || '')
    .replace(/[^a-z0-9]/gi, '')
    .toLowerCase();
}

function computeCategoryScore(lostCat, foundCat, reasons) {
  if (lostCat === foundCat) {
    reasons.push(`Exact category match (${lostCat})`);
    return 1.0;
  }
  if (RELATED_CATEGORIES.get(lostCat)?.has(foundCat)) {
    reasons.push(`Related category (${lostCat} / ${foundCat})`);
    return 0.45;
  }
  if (lostCat === 'OTHER' || foundCat === 'OTHER') {
    return 0.25;
  }
  return 0.0;
}

function computeAttributeScore(lost, found, reasons) {
  let score = 0;
  let hasComparableAttribute = false;

  const lostColours = normalizeColour(lost.colour);
  const foundColours = normalizeColour(found.colour);
  if (lostColours.length > 0 && foundColours.length > 0) {
    hasComparableAttribute = true;
    const foundSet = new Set(foundColours);
    const colourMatch = lostColours.some((c) => foundSet.has(c));
    if (colourMatch) {
      score += 0.5;
      reasons.push(`Colour match (${found.colour})`);
    }
  }

  const lostFeatureText = [lost.distinctiveFeatures, lost.description].filter(Boolean).join(' ');
  const foundFeatureText = [found.visibleCharacteristics, found.description].filter(Boolean).join(' ');
  if (lostFeatureText && foundFeatureText) {
    hasComparableAttribute = true;
    const featSim = computeTextSimilarity(lostFeatureText, foundFeatureText);
    if (featSim > 0.2) {
      score += 0.5 * featSim;
      if (featSim >= 0.45) {
        reasons.push('Distinctive characteristics align');
      }
    }
  }

  const lostMask = normalizeMaskedId(lost.maskedIdentifier);
  const foundMask = normalizeMaskedId(found.maskedIdentifier);
  if (lostMask && foundMask) {
    hasComparableAttribute = true;
    if (lostMask === foundMask) {
      score = Math.min(1, score + 0.65);
      reasons.push('Masked identifier matches');
    } else {
      // Different explicit masked IDs strongly suggest distinct items
      score = Math.max(0, score - 0.3);
    }
  }

  if (!hasComparableAttribute) {
    return 0.2;
  }

  return Math.min(1, Math.max(0, score));
}

function computeLocationScore(lost, found, reasons) {
  if (lost.locationId && found.locationId) {
    if (lost.locationId === found.locationId) {
      reasons.push(`Same campus zone (${found.location?.name || 'Matched zone'})`);
      return 1.0;
    }
    if (
      lost.location?.proximityGroup &&
      lost.location.proximityGroup === found.location?.proximityGroup
    ) {
      reasons.push(`Nearby campus proximity (${found.location.proximityGroup})`);
      return 0.7;
    }
    return 0.0;
  }

  const lostLocText = [lost.location?.name, lost.locationDetail, ...(lost.location?.aliases || [])]
    .filter(Boolean)
    .join(' ');
  const foundLocText = [
    found.location?.name,
    found.discoveryLocationDetail,
    ...(found.location?.aliases || []),
  ]
    .filter(Boolean)
    .join(' ');

  if (lostLocText && foundLocText) {
    const locSim = computeTextSimilarity(lostLocText, foundLocText);
    if (locSim >= 0.3) {
      reasons.push('Location details overlap');
      return Math.min(0.85, 0.4 + locSim * 0.5);
    }
  }

  return 0.25;
}

function computeDateScore(lost, found, reasons) {
  const lostRef = lost.approximateLostAt || lost.createdAt;
  const foundRef = found.discoveredAt || found.createdAt;
  if (!lostRef || !foundRef) return 0.5;

  const lostMs = new Date(lostRef).getTime();
  const foundMs = new Date(foundRef).getTime();
  const diffDays = (foundMs - lostMs) / (1000 * 60 * 60 * 24);

  // If item was found more than 2 days BEFORE a user-specified lost date, unlikely match
  if (lost.approximateLostAt && diffDays < -2) {
    return 0.0;
  }

  const absDays = Math.abs(diffDays);
  if (absDays <= 1) {
    reasons.push('Timeframe within 24 hours');
    return 1.0;
  }
  if (absDays <= 3) {
    reasons.push('Timeframe within 3 days');
    return 0.85;
  }
  if (absDays <= 7) {
    reasons.push('Timeframe within 7 days');
    return 0.65;
  }
  if (absDays <= 14) return 0.4;
  if (absDays <= 30) return 0.2;
  return 0.05;
}

/**
 * Scores a single (LostItem, FoundItem) pair deterministically on a 0..100 scale.
 */
export function scoreLostFoundPair(
  lostItem,
  foundItem,
  weights = DEFAULT_MATCHING_WEIGHTS
) {
  const reasons = [];

  const lostText = [lostItem.itemName, lostItem.description].filter(Boolean).join(' ');
  const foundText = [foundItem.itemName, foundItem.description].filter(Boolean).join(' ');
  const textSimilarity = computeTextSimilarity(lostText, foundText);
  if (textSimilarity >= 0.4) {
    reasons.push('Item name & description keywords match');
  }

  const category = computeCategoryScore(lostItem.category, foundItem.category, reasons);
  const attributes = computeAttributeScore(lostItem, foundItem, reasons);
  const location = computeLocationScore(lostItem, foundItem, reasons);
  const date = computeDateScore(lostItem, foundItem, reasons);

  const weighted =
    textSimilarity * weights.textSimilarity +
    category * weights.category +
    attributes * weights.attributes +
    location * weights.location +
    date * weights.date;

  const score = Math.round(weighted * 1000) / 10;
  const confidenceBand = score >= 70 ? 'HIGH' : score >= 50 ? 'MEDIUM' : 'LOW';

  return {
    score,
    confidenceBand,
    factorBreakdown: {
      textSimilarity: Math.round(textSimilarity * 100),
      category: Math.round(category * 100),
      attributes: Math.round(attributes * 100),
      location: Math.round(location * 100),
      date: Math.round(date * 100),
    },
    reasons,
  };
}
