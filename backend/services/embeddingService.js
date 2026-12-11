const axios = require('axios');
const { getAiConfig } = require('../config/aiConfig');
const { computeLocalEmbedding } = require('../utils/textProcessor');

/**
 * Generates an embedding vector using the configured embedding provider
 * (Gemini, OpenAI, or local TF-IDF Demo fallback).
 */
const generateEmbedding = async (text) => {
  const { embeddingProvider } = getAiConfig();

  if (embeddingProvider === 'gemini') {
    const model = process.env.GEMINI_EMBEDDING_MODEL || 'text-embedding-004';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:embedContent?key=${process.env.GEMINI_API_KEY}`;
    const response = await axios.post(
      url,
      {
        model: `models/${model}`,
        content: { parts: [{ text }] },
      },
      { timeout: 20000 }
    );
    const values = response.data?.embedding?.values;
    if (!Array.isArray(values) || values.length === 0) {
      throw new Error('Gemini embedding API returned an empty vector');
    }
    return { vector: values, provider: 'gemini' };
  }

  if (embeddingProvider === 'openai') {
    const model = process.env.OPENAI_EMBEDDING_MODEL || 'text-embedding-3-small';
    const response = await axios.post(
      'https://api.openai.com/v1/embeddings',
      { model, input: text },
      {
        headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
        timeout: 20000,
      }
    );
    const values = response.data?.data?.[0]?.embedding;
    if (!Array.isArray(values) || values.length === 0) {
      throw new Error('OpenAI embedding API returned an empty vector');
    }
    return { vector: values, provider: 'openai' };
  }

  return { vector: computeLocalEmbedding(text), provider: 'demo' };
};

module.exports = { generateEmbedding };
