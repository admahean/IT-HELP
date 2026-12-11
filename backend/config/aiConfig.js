/**
 * Validates AI, Embedding, and Vector DB configuration from environment variables.
 * Never hardcodes API keys. Falls back to clearly labelled Demo Mode when no key is configured.
 */
const SUPPORTED_AI_PROVIDERS = ['demo', 'gemini', 'openai', 'groq'];
const SUPPORTED_EMBEDDING_PROVIDERS = ['demo', 'gemini', 'openai'];
const SUPPORTED_VECTOR_DBS = ['mongodb', 'atlas-vector', 'pinecone'];

const getAiConfig = () => {
  const requestedAi = (process.env.AI_PROVIDER || 'demo').toLowerCase().trim();
  const requestedEmbedding = (process.env.EMBEDDING_PROVIDER || 'demo').toLowerCase().trim();
  const requestedVectorDb = (process.env.VECTOR_DB || 'mongodb').toLowerCase().trim();

  const warnings = [];

  let activeAiProvider = SUPPORTED_AI_PROVIDERS.includes(requestedAi) ? requestedAi : 'demo';
  if (!SUPPORTED_AI_PROVIDERS.includes(requestedAi)) {
    warnings.push(`Unsupported AI_PROVIDER "${requestedAi}". Using demo mode.`);
  }

  if (activeAiProvider === 'gemini' && !process.env.GEMINI_API_KEY) {
    warnings.push('AI_PROVIDER=gemini selected, but GEMINI_API_KEY is missing. Falling back to demo mode.');
    activeAiProvider = 'demo';
  }
  if (activeAiProvider === 'openai' && !process.env.OPENAI_API_KEY) {
    warnings.push('AI_PROVIDER=openai selected, but OPENAI_API_KEY is missing. Falling back to demo mode.');
    activeAiProvider = 'demo';
  }
  if (activeAiProvider === 'groq' && !process.env.GROQ_API_KEY) {
    warnings.push('AI_PROVIDER=groq selected, but GROQ_API_KEY is missing. Falling back to demo mode.');
    activeAiProvider = 'demo';
  }

  let activeEmbeddingProvider = SUPPORTED_EMBEDDING_PROVIDERS.includes(requestedEmbedding)
    ? requestedEmbedding
    : 'demo';
  if (activeEmbeddingProvider === 'gemini' && !process.env.GEMINI_API_KEY) {
    warnings.push('EMBEDDING_PROVIDER=gemini selected, but GEMINI_API_KEY is missing. Using local TF-IDF demo embeddings.');
    activeEmbeddingProvider = 'demo';
  }
  if (activeEmbeddingProvider === 'openai' && !process.env.OPENAI_API_KEY) {
    warnings.push('EMBEDDING_PROVIDER=openai selected, but OPENAI_API_KEY is missing. Using local TF-IDF demo embeddings.');
    activeEmbeddingProvider = 'demo';
  }

  let activeVectorDb = SUPPORTED_VECTOR_DBS.includes(requestedVectorDb) ? requestedVectorDb : 'mongodb';
  if (activeVectorDb === 'pinecone' && (!process.env.PINECONE_API_KEY || !process.env.PINECONE_INDEX_HOST)) {
    warnings.push('VECTOR_DB=pinecone selected, but PINECONE_API_KEY or PINECONE_INDEX_HOST is missing. Falling back to mongodb.');
    activeVectorDb = 'mongodb';
  }

  const modelByProvider = {
    demo: 'local-rag-demo',
    gemini: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
    openai: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    groq: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
  };

  return {
    aiProvider: activeAiProvider,
    aiModel: modelByProvider[activeAiProvider],
    embeddingProvider: activeEmbeddingProvider,
    vectorDb: activeVectorDb,
    isDemoMode: activeAiProvider === 'demo',
    warnings,
  };
};

module.exports = {
  getAiConfig,
  SUPPORTED_AI_PROVIDERS,
  SUPPORTED_EMBEDDING_PROVIDERS,
  SUPPORTED_VECTOR_DBS,
};
