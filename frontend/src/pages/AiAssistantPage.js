import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bot,
  Send,
  User,
  FileText,
  AlertTriangle,
  CheckCircle2,
  TicketPlus,
  Sparkles,
} from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';
import { useToast } from '../context/ToastContext';

const STARTER_PROMPTS = [
  'My laptop is not connecting to Wi-Fi.',
  'My system is running slowly.',
  'Printer is not responding.',
  'I cannot log in to my system.',
  'My computer shows a blue screen error.',
];

const AiAssistantPage = () => {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const bottomRef = useRef(null);

  const [aiStatus, setAiStatus] = useState(null);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Hello! I am your AI IT Helpdesk Assistant. Describe your technical issue below, and I will search our troubleshooting knowledge base for step-by-step guidance.',
      sources: [],
      askResolutionConfirmation: false,
    },
  ]);

  useEffect(() => {
    api
      .get('/ai/status')
      .then((res) => setAiStatus(res.data))
      .catch(() => {});
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const sendQuery = async (queryText) => {
    const trimmed = queryText.trim();
    if (!trimmed || sending) return;

    const userMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: trimmed,
    };

    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setInput('');
    setSending(true);

    try {
      const historyPayload = nextMessages
        .filter((m) => m.id !== 'welcome')
        .map((m) => ({ role: m.role, content: m.content }));

      const res = await api.post('/ai/chat', {
        message: trimmed,
        history: historyPayload,
      });

      const data = res.data;
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: data.answer,
          sources: data.sources || [],
          hasRelevantDocs: data.hasRelevantDocs,
          isDemoMode: data.isDemoMode,
          provider: data.provider,
          askResolutionConfirmation: data.askResolutionConfirmation,
          originalProblem: trimmed,
          resolutionChoice: null,
        },
      ]);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to get AI troubleshooting response'), 'error');
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content:
            'Sorry, I encountered an error while checking the knowledge base. You can try again or create a support ticket directly.',
          sources: [],
          askResolutionConfirmation: true,
          originalProblem: trimmed,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendQuery(input);
  };

  const markResolved = (msgId) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === msgId ? { ...m, resolutionChoice: 'resolved' } : m))
    );
    showToast('Glad the troubleshooting steps helped!');
  };

  const escalateToTicket = (problemText) => {
    navigate('/tickets/new', {
      state: {
        title: problemText.slice(0, 120),
        description: `Issue reported in AI Troubleshooting Assistant:\n\n${problemText}\n\nAI troubleshooting steps did not resolve the issue.`,
        category: 'Other',
        priority: 'Medium',
      },
    });
  };

  return (
    <div className="max-w-5xl mx-auto space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-navy-900 flex items-center gap-2">
            <Bot className="w-6 h-6 text-blue-600" />
            AI Troubleshooting Assistant
          </h1>
          <p className="text-sm text-slate-600">
            RAG-powered answers grounded in your IT Knowledge Base documents
          </p>
        </div>

        {aiStatus && (
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`px-3 py-1 rounded-full text-xs font-medium border ${
                aiStatus.isDemoMode
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : 'bg-emerald-50 text-emerald-800 border-emerald-200'
              }`}
            >
              {aiStatus.isDemoMode
                ? 'Demo AI Mode (No external API key)'
                : `Live AI: ${aiStatus.aiProvider.toUpperCase()} (${aiStatus.aiModel})`}
            </span>
            <span className="px-3 py-1 rounded-full text-xs font-medium bg-white border border-slate-200 text-slate-700">
              {aiStatus.indexedDocuments} guides · {aiStatus.indexedChunks} chunks
            </span>
          </div>
        )}
      </div>

      {aiStatus?.isDemoMode && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 flex items-start gap-3 text-xs text-amber-900">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <strong>Demo Mode Active:</strong> Retrieval-Augmented Generation (RAG) is actively searching your uploaded MongoDB knowledge base guides using local similarity, and displaying matched excerpts. Add a Gemini, OpenAI, or Groq API key in <code>backend/.env</code> for full LLM-synthesized responses.
          </div>
        </div>
      )}

      {/* Starter Prompts */}
      <div className="card p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2.5 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-blue-600" />
          Common IT Issues
        </p>
        <div className="flex flex-wrap gap-2">
          {STARTER_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={sending}
              onClick={() => sendQuery(prompt)}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-700 border border-slate-200 transition-colors"
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>

      {/* Chat Window */}
      <div className="card flex flex-col h-[560px]">
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.role === 'assistant' && (
                <div className="w-8 h-8 rounded-lg bg-navy-900 text-white flex items-center justify-center shrink-0 mt-0.5">
                  <Bot className="w-4 h-4" />
                </div>
              )}

              <div
                className={`max-w-2xl rounded-2xl px-4 py-3 text-sm ${
                  msg.role === 'user'
                    ? 'bg-blue-600 text-white rounded-br-sm'
                    : 'bg-slate-50 border border-slate-200 text-slate-800 rounded-bl-sm'
                }`}
              >
                <div className="whitespace-pre-wrap leading-relaxed">{msg.content}</div>

                {/* Retrieved Knowledge Base Source References */}
                {msg.sources && msg.sources.length > 0 && (
                  <div className="mt-4 pt-3 border-t border-slate-200 space-y-2">
                    <div className="text-xs font-semibold text-navy-900 flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-blue-600" />
                      Knowledge Base References
                    </div>
                    <div className="grid grid-cols-1 gap-2">
                      {msg.sources.map((src, idx) => (
                        <div
                          key={`${src.documentId}-${src.chunkIndex}-${idx}`}
                          className="rounded-lg bg-white border border-slate-200 p-2.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2 font-medium text-navy-900">
                            <span>
                              {src.documentName} (Section #{src.chunkIndex + 1})
                            </span>
                            <span className="text-[11px] text-blue-600">
                              Score: {Math.round((src.score || 0) * 100)}%
                            </span>
                          </div>
                          <p className="text-slate-600 mt-1 line-clamp-2">{src.excerpt}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Resolution confirmation / Escalation offer */}
                {msg.role === 'assistant' && msg.askResolutionConfirmation && (
                  <div className="mt-4 pt-3 border-t border-slate-200">
                    {msg.resolutionChoice === 'resolved' ? (
                      <div className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                        <CheckCircle2 className="w-4 h-4" />
                        Marked as resolved. Glad we could help!
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-medium text-slate-600 mr-1">
                          Did this resolve your issue?
                        </span>
                        <button
                          type="button"
                          onClick={() => markResolved(msg.id)}
                          className="px-3 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium inline-flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Yes, Resolved
                        </button>
                        <button
                          type="button"
                          onClick={() => escalateToTicket(msg.originalProblem || '')}
                          className="px-3 py-1 rounded-md bg-navy-900 hover:bg-navy-800 text-white text-xs font-medium inline-flex items-center gap-1"
                        >
                          <TicketPlus className="w-3.5 h-3.5" />
                          No, Create Support Ticket
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {msg.role === 'user' && (
                <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0 mt-0.5">
                  <User className="w-4 h-4" />
                </div>
              )}
            </div>
          ))}

          {sending && (
            <div className="flex gap-3 items-center text-sm text-slate-500">
              <div className="w-8 h-8 rounded-lg bg-navy-900 text-white flex items-center justify-center">
                <Bot className="w-4 h-4" />
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 flex items-center gap-2">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
                Searching knowledge base and generating troubleshooting steps...
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <form onSubmit={handleSubmit} className="p-4 border-t border-slate-200 bg-slate-50 flex gap-2">
          <input
            type="text"
            className="input-field bg-white"
            placeholder="Describe your technical problem (e.g., My laptop is not connecting to Wi-Fi)..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={sending}
          />
          <button type="submit" disabled={sending || !input.trim()} className="btn-primary shrink-0">
            <Send className="w-4 h-4" />
            Send
          </button>
        </form>
      </div>
    </div>
  );
};

export default AiAssistantPage;
