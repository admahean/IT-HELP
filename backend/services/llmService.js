const axios = require('axios');
const { getAiConfig } = require('../config/aiConfig');

const SYSTEM_INSTRUCTION = [
  'You are an IT Helpdesk Troubleshooting Assistant.',
  'Follow these strict rules:',
  '1. Base your troubleshooting steps ONLY on the retrieved knowledge-base excerpts provided below.',
  '2. Never invent document titles, file names, or references that were not provided.',
  '3. If the provided excerpts do not cover the user issue, clearly state that no matching guide was found in the knowledge base and recommend creating a support ticket.',
  '4. Write clear, numbered, beginner-friendly troubleshooting steps.',
  '5. Do NOT claim the issue is fixed. End by asking the user to confirm whether the issue was resolved, and offer to create a support ticket if not.',
].join('\n');

const formatDemoResponse = (query, sources) => {
  if (!sources || sources.length === 0) {
    return [
      '[Demo Mode — Connect an AI API key in backend/.env for live LLM synthesis]',
      '',
      `I searched the IT knowledge base for: "${query}"`,
      '',
      'No relevant troubleshooting guide was found in the uploaded knowledge base documents.',
      'Please avoid guessing or making unsupported changes. Would you like to create an IT support ticket so our support staff can assist you?',
    ].join('\n');
  }

  const lines = [
    '[Demo Mode — Connect an AI API key in backend/.env for live LLM synthesis]',
    '',
    'Based on the retrieved IT troubleshooting guide(s), please try these steps:',
    '',
  ];

  sources.forEach((src, idx) => {
    const cleaned = src.content
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .slice(0, 5)
      .join('\n   ');
    lines.push(`${idx + 1}. From "${src.documentName}" (Section #${src.chunkIndex + 1}):`);
    lines.push(`   ${cleaned}`);
    lines.push('');
  });

  lines.push('Did these steps resolve your issue? If the problem persists, please click "Create Support Ticket" below so an IT support technician can follow up.');
  return lines.join('\n');
};

/**
 * Generates a grounded troubleshooting response from the selected LLM provider
 * or clearly labelled Demo Mode.
 */
const generateTroubleshootingResponse = async ({ query, sources, history = [] }) => {
  const config = getAiConfig();

  if (config.aiProvider === 'demo') {
    return {
      answer: formatDemoResponse(query, sources),
      provider: 'demo',
      model: config.aiModel,
      isDemoMode: true,
    };
  }

  const contextBlock =
    sources.length > 0
      ? sources
          .map(
            (s, i) =>
              `[Source ${i + 1}: ${s.documentName} | Chunk ${s.chunkIndex + 1}]\n${s.content}`
          )
          .join('\n\n---\n\n')
      : 'NO_RELEVANT_DOCUMENTS_FOUND';

  const recentHistory = Array.isArray(history)
    ? history
        .slice(-6)
        .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
        .join('\n')
    : '';

  const userPrompt = [
    recentHistory ? `Recent Conversation:\n${recentHistory}\n` : '',
    `Knowledge Base Excerpts:\n${contextBlock}`,
    '',
    `User Technical Problem: ${query}`,
    '',
    'Provide simple, numbered troubleshooting steps grounded in the excerpts above (or clearly state if no relevant guide was found), cite only the provided source names, and ask whether the problem has been resolved or if they would like to create a support ticket.',
  ]
    .filter(Boolean)
    .join('\n');

  if (config.aiProvider === 'gemini') {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${config.aiModel}:generateContent?key=${process.env.GEMINI_API_KEY}`;
    const response = await axios.post(
      url,
      {
        systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: { temperature: 0.2 },
      },
      { timeout: 30000 }
    );
    const text = response.data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) {
      throw new Error('Gemini API returned an empty response');
    }
    return {
      answer: text,
      provider: 'gemini',
      model: config.aiModel,
      isDemoMode: false,
    };
  }

  if (config.aiProvider === 'openai' || config.aiProvider === 'groq') {
    const endpoint =
      config.aiProvider === 'openai'
        ? 'https://api.openai.com/v1/chat/completions'
        : 'https://api.groq.com/openai/v1/chat/completions';
    const apiKey =
      config.aiProvider === 'openai' ? process.env.OPENAI_API_KEY : process.env.GROQ_API_KEY;

    const response = await axios.post(
      endpoint,
      {
        model: config.aiModel,
        temperature: 0.2,
        messages: [
          { role: 'system', content: SYSTEM_INSTRUCTION },
          { role: 'user', content: userPrompt },
        ],
      },
      {
        headers: { Authorization: `Bearer ${apiKey}` },
        timeout: 30000,
      }
    );

    const text = response.data?.choices?.[0]?.message?.content;
    if (!text) {
      throw new Error(`${config.aiProvider} API returned an empty response`);
    }
    return {
      answer: text,
      provider: config.aiProvider,
      model: config.aiModel,
      isDemoMode: false,
    };
  }

  return {
    answer: formatDemoResponse(query, sources),
    provider: 'demo',
    model: 'local-rag-demo',
    isDemoMode: true,
  };
};

module.exports = { generateTroubleshootingResponse };
