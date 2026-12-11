import { useEffect, useState } from 'react';
import { BookOpen, Upload, Trash2, FileText, Loader2 } from 'lucide-react';
import api, { extractErrorMessage } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const KnowledgeBasePage = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const isAdmin = user?.role === 'admin';

  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  const [documentName, setDocumentName] = useState('');
  const [file, setFile] = useState(null);

  const fetchDocuments = async () => {
    setLoading(true);
    try {
      const res = await api.get('/knowledge');
      setDocuments(res.data.documents || []);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load knowledge base documents'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocuments();
  }, []);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) {
      showToast('Please select a PDF or TXT file', 'error');
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('document', file);
      if (documentName.trim()) {
        formData.append('documentName', documentName.trim());
      }

      await api.post('/knowledge/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      showToast('Troubleshooting guide uploaded and indexed for RAG');
      setDocumentName('');
      setFile(null);
      await fetchDocuments();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to upload document'), 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (doc) => {
    if (!window.confirm(`Delete "${doc.documentName}" from the Knowledge Base?`)) return;
    try {
      await api.delete(`/knowledge/${doc._id}`);
      showToast('Document removed from knowledge base');
      setDocuments((prev) => prev.filter((d) => d._id !== doc._id));
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to delete document'), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy-900 flex items-center gap-2">
          <BookOpen className="w-6 h-6 text-blue-600" />
          Knowledge Base Management
        </h1>
        <p className="text-sm text-slate-600">
          Troubleshooting guides indexed into chunks and vector embeddings for the AI Assistant
        </p>
      </div>

      {isAdmin && (
        <form onSubmit={handleUpload} className="card p-5 space-y-4">
          <h2 className="text-base font-semibold text-navy-900">Upload Troubleshooting Guide</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Guide Title (Optional — defaults to filename)
              </label>
              <input
                type="text"
                className="input-field"
                placeholder="e.g., VPN & Wi-Fi Setup Guide"
                value={documentName}
                onChange={(e) => setDocumentName(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Document File (.pdf or .txt, max 10 MB) *
              </label>
              <label className="flex items-center gap-2.5 input-field cursor-pointer">
                <Upload className="w-4 h-4 text-blue-600 shrink-0" />
                <span className="truncate text-slate-600">
                  {file ? file.name : 'Select PDF or TXT file...'}
                </span>
                <input
                  type="file"
                  className="hidden"
                  accept=".pdf,.txt"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                />
              </label>
            </div>
          </div>

          <div className="flex justify-end">
            <button type="submit" disabled={uploading || !file} className="btn-primary">
              <Upload className="w-4 h-4" />
              {uploading ? 'Extracting & Indexing...' : 'Upload & Index Document'}
            </button>
          </div>
        </form>
      )}

      <div className="card overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 className="text-base font-semibold text-navy-900">Indexed Troubleshooting Guides</h2>
          <span className="text-xs text-slate-500">{documents.length} document(s)</span>
        </div>

        {loading ? (
          <div className="p-8 flex items-center justify-center gap-2 text-sm text-slate-600">
            <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
            Loading knowledge base...
          </div>
        ) : documents.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No troubleshooting guides uploaded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                  <th className="px-4 py-3">Document Name</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Chunks</th>
                  <th className="px-4 py-3">Uploaded By</th>
                  <th className="px-4 py-3">Upload Date</th>
                  {isAdmin && <th className="px-4 py-3 text-right">Action</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {documents.map((doc) => (
                  <tr key={doc._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-medium text-navy-900">
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-blue-600 shrink-0" />
                        <span>{doc.documentName}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 uppercase text-xs font-semibold text-slate-600">
                      {doc.fileType}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-medium border ${
                          doc.processingStatus === 'completed'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : doc.processingStatus === 'failed'
                            ? 'bg-red-50 text-red-700 border-red-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}
                      >
                        {doc.processingStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{doc.chunkCount || 0}</td>
                    <td className="px-4 py-3 text-slate-600">{doc.uploadedBy?.name || 'Admin'}</td>
                    <td className="px-4 py-3 text-xs text-slate-500">
                      {new Date(doc.uploadDate).toLocaleDateString()}
                    </td>
                    {isAdmin && (
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleDelete(doc)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default KnowledgeBasePage;
