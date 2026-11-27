/**
 * SMART DUPLICATE AND MATCHING ALERTS  (additional / innovative feature)
 * ---------------------------------------------------------------------
 * A simple, explainable rule-based matcher. No external AI service is used.
 *
 * Score (0 - 100):
 *   +40  same category
 *   +30  similarity between the two item names        (word overlap)
 *   +15  same / similar location                      (word overlap)
 *   +15  keyword overlap in the two descriptions
 *
 * A candidate is reported when its score is >= MATCH_THRESHOLD.
 */

const MATCH_THRESHOLD = 35;

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'this', 'that', 'was', 'were', 'are', 'has', 'have',
  'had', 'near', 'into', 'about', 'some', 'any', 'all', 'our', 'his', 'her', 'its', 'their',
  'lost', 'found', 'item', 'items', 'please', 'help', 'black', 'blue', 'not', 'but', 'you',
  'can', 'will', 'would', 'there', 'here', 'when', 'then', 'than', 'them', 'they', 'she', 'him',
]);

/** Lowercase, strip punctuation and split into meaningful words. */
function tokenize(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 2 && !STOPWORDS.has(word));
}

/** Jaccard similarity of two word sets: |A ∩ B| / |A ∪ B|. */
function wordOverlap(a, b) {
  const setA = new Set(a);
  const setB = new Set(b);
  if (setA.size === 0 || setB.size === 0) return 0;

  let shared = 0;
  setA.forEach((word) => {
    if (setB.has(word)) shared += 1;
  });

  return shared / (setA.size + setB.size - shared);
}

/**
 * Score one candidate against the reference item.
 * @param {object} reference - the item just reported (lost or found)
 * @param {object} candidate - an opposite-type item already in the database
 * @returns {{score:number, reasons:string[]}}
 */
function scoreCandidate(reference, candidate) {
  const reasons = [];
  let score = 0;

  if (reference.category && reference.category === candidate.category) {
    score += 40;
    reasons.push(`Same category: ${candidate.category}`);
  }

  const nameSimilarity = wordOverlap(tokenize(reference.itemName), tokenize(candidate.itemName));
  if (nameSimilarity > 0.15) {
    score += Math.round(nameSimilarity * 30);
    reasons.push('Similar item name');
  }

  const locationSimilarity = wordOverlap(tokenize(reference.location), tokenize(candidate.location));
  if (locationSimilarity > 0.15) {
    score += Math.round(locationSimilarity * 15);
    reasons.push('Similar location');
  }

  const descriptionSimilarity = wordOverlap(tokenize(reference.description), tokenize(candidate.description));
  if (descriptionSimilarity > 0.1) {
    score += Math.round(descriptionSimilarity * 15);
    reasons.push('Matching keywords in the description');
  }

  return { score: Math.min(score, 100), reasons };
}

/**
 * Rank candidates and keep only the plausible ones.
 * @param {object} reference
 * @param {Array<object>} candidates
 * @param {number} limit
 */
function findMatches(reference, candidates = [], limit = 4) {
  return candidates
    .filter((candidate) => candidate && String(candidate._id) !== String(reference._id))
    .map((candidate) => {
      const { score, reasons } = scoreCandidate(reference, candidate);
      return { item: candidate, matchScore: score, reasons };
    })
    .filter((match) => match.matchScore >= MATCH_THRESHOLD)
    .sort((a, b) => b.matchScore - a.matchScore)
    .slice(0, limit);
}

module.exports = { findMatches, scoreCandidate, tokenize, wordOverlap, MATCH_THRESHOLD };
