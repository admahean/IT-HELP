const fs = require('fs');
const pdfParse = require('pdf-parse');

const STOP_WORDS = new Set([
  'the', 'is', 'at', 'which', 'on', 'and', 'a', 'an', 'to', 'of', 'in', 'for',
  'with', 'that', 'this', 'it', 'from', 'or', 'as', 'be', 'are', 'was', 'were',
  'by', 'if', 'not', 'can', 'will', 'your', 'you', 'my', 'our', 'we', 'they',
  'have', 'has', 'had', 'do', 'does', 'did', 'but', 'so', 'into', 'about', 'then',
  'than', 'when', 'where', 'how', 'what', 'why', 'who', 'all', 'any', 'also',
]);

/**
 * Extracts raw plain text from a PDF or TXT file on disk.
 */
const extractTextFromFile = async (filePath, fileType) => {
  if (fileType === 'txt') {
    return fs.promises.readFile(filePath, 'utf8');
  }
  if (fileType === 'pdf') {
    const dataBuffer = await fs.promises.readFile(filePath);
    const parsed = await pdfParse(dataBuffer);
    return parsed.text || '';
  }
  throw new Error(`Unsupported file type: ${fileType}`);
};

/**
 * Extracts normalized keywords from text for hybrid RAG matching.
 */
const extractKeywords = (text) => {
  const tokens = (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));

  return [...new Set(tokens)];
};

/**
 * Splits long document text into overlapping chunks for RAG retrieval.
 */
const chunkText = (rawText, chunkSize = 750, overlap = 120) => {
  const normalized = (rawText || '')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (!normalized) {
    return [];
  }

  const chunks = [];
  let start = 0;
  let index = 0;

  while (start < normalized.length) {
    let end = Math.min(start + chunkSize, normalized.length);

    if (end < normalized.length) {
      const lastBreak = Math.max(
        normalized.lastIndexOf('\n\n', end),
        normalized.lastIndexOf('. ', end),
        normalized.lastIndexOf('\n', end)
      );
      if (lastBreak > start + Math.floor(chunkSize * 0.45)) {
        end = lastBreak + 1;
      }
    }

    const content = normalized.slice(start, end).trim();
    if (content) {
      chunks.push({
        chunkIndex: index,
        content,
        keywords: extractKeywords(content),
      });
      index += 1;
    }

    if (end >= normalized.length) {
      break;
    }
    start = Math.max(end - overlap, start + 1);
  }

  return chunks;
};

/**
 * Computes a deterministic hashed feature vector (L2-normalized) for local Demo Mode RAG.
 */
const computeLocalEmbedding = (text, dimensions = 256) => {
  const vector = new Array(dimensions).fill(0);
  const tokens = (text || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));

  const hashToken = (str) => {
    let hash = 2166136261;
    for (let i = 0; i < str.length; i += 1) {
      hash ^= str.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return Math.abs(hash);
  };

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    vector[hashToken(token) % dimensions] += 1;
    if (i < tokens.length - 1) {
      const bigram = `${token}_${tokens[i + 1]}`;
      vector[hashToken(bigram) % dimensions] += 0.8;
    }
  }

  const magnitude = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0));
  if (magnitude === 0) {
    return vector;
  }
  return vector.map((val) => Number((val / magnitude).toFixed(6)));
};

/**
 * Calculates cosine similarity between two equal-length numeric vectors.
 */
const cosineSimilarity = (vecA, vecB) => {
  if (!Array.isArray(vecA) || !Array.isArray(vecB) || vecA.length === 0 || vecA.length !== vecB.length) {
    return 0;
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i += 1) {
    dot += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  if (normA === 0 || normB === 0) {
    return 0;
  }
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
};

module.exports = {
  extractTextFromFile,
  extractKeywords,
  chunkText,
  computeLocalEmbedding,
  cosineSimilarity,
};
