const SHORT_TOKEN_MAX_LENGTH = 3;

export function normalizeSearchToken(token) {
  return String(token ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export function tokenizeSearchText(text) {
  return String(text ?? "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .map(normalizeSearchToken)
    .filter(Boolean);
}

export function getFuzzyDistanceThreshold(token) {
  const length = token.length;

  if (length <= SHORT_TOKEN_MAX_LENGTH) {
    return 0;
  }

  if (length <= 5) {
    return 1;
  }

  return 2;
}

export function damerauLevenshtein(left, right, maxDistance = Infinity) {
  if (left === right) {
    return 0;
  }

  const leftLength = left.length;
  const rightLength = right.length;

  if (Math.abs(leftLength - rightLength) > maxDistance) {
    return maxDistance + 1;
  }

  const previousPrevious = new Array(rightLength + 1);
  const previous = new Array(rightLength + 1);
  const current = new Array(rightLength + 1);

  for (let column = 0; column <= rightLength; column += 1) {
    previous[column] = column;
  }

  for (let row = 1; row <= leftLength; row += 1) {
    current[0] = row;
    let rowMinimum = current[0];

    for (let column = 1; column <= rightLength; column += 1) {
      const substitutionCost = left[row - 1] === right[column - 1] ? 0 : 1;
      let distance = Math.min(previous[column] + 1, current[column - 1] + 1, previous[column - 1] + substitutionCost);

      if (row > 1 && column > 1 && left[row - 1] === right[column - 2] && left[row - 2] === right[column - 1]) {
        distance = Math.min(distance, previousPrevious[column - 2] + 1);
      }

      current[column] = distance;
      if (distance < rowMinimum) {
        rowMinimum = distance;
      }
    }

    if (rowMinimum > maxDistance) {
      return maxDistance + 1;
    }

    for (let column = 0; column <= rightLength; column += 1) {
      previousPrevious[column] = previous[column];
      previous[column] = current[column];
    }
  }

  return previous[rightLength];
}

function haystackWords(haystack) {
  return tokenizeSearchText(haystack);
}

function exactTokenMatch(token, haystack, words) {
  if (token.length <= 3) {
    return words.some((word) => word === token || word.startsWith(token));
  }

  return haystack.includes(token) || words.some((word) => word.includes(token));
}

function fuzzyWordMatch(token, word, maxDistance) {
  if (word.length < 4) {
    return false;
  }

  const lengthDifference = Math.abs(word.length - token.length);
  if (lengthDifference > maxDistance) {
    return false;
  }

  if (Math.min(word.length, token.length) < 5 && lengthDifference >= 2) {
    return false;
  }

  return damerauLevenshtein(token, word, maxDistance) <= maxDistance;
}

export function tokenMatchesHaystack(token, haystack, fuzzyWords) {
  const normalizedToken = normalizeSearchToken(token);

  if (!normalizedToken) {
    return true;
  }

  const words = haystackWords(haystack);
  if (exactTokenMatch(normalizedToken, haystack, words)) {
    return true;
  }

  const maxDistance = getFuzzyDistanceThreshold(normalizedToken);
  if (maxDistance === 0) {
    return false;
  }

  return fuzzyWords.some((word) => fuzzyWordMatch(normalizedToken, word, maxDistance));
}

export function getFuzzySearchWords(product) {
  const fields = product?.fields ?? {};
  return [...new Set([...tokenizeSearchText(fields.productName), ...tokenizeSearchText(fields.productLine)])];
}
