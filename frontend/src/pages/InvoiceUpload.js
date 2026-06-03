import React, { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import axios from 'axios';
import { Upload, File, X, Save, Download } from 'lucide-react';
import toast from 'react-hot-toast';
import { TableSkeleton } from '../components/LoadingSkeleton';

const API = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

const InvoiceUpload = () => {
  const [extracted, setExtracted] = useState(null);
  const [loading, setLoading] = useState(false);
  const [csvLoading, setCsvLoading] = useState(false);
  const [editData, setEditData] = useState(null);
  const [saving, setSaving] = useState(false);

  const onDrop = useCallback(async (acceptedFiles) => {
    const file = acceptedFiles[0];
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.endsWith('.pdf')) {
      toast.error('Please upload a PDF file');
      return;
    }
    setLoading(true);
    const form = new FormData();
    form.append('file', file);
    try {
      const { data } = await axios.post(`${API}/extract-invoice`, form);
      setExtracted(data);
      setEditData({ ...data });
      toast.success('Invoice extracted successfully');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Extraction failed');
    }
    setLoading(false);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({ onDrop, accept: { 'application/pdf': ['.pdf'] }, maxFiles: 1 });

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = {
        ...editData,
        invoice_number: editData.invoice_number,
        client_name: editData.client_name,
        amount: parseFloat(editData.amount),
        issue_date: editData.issue_date,
        due_date: editData.due_date,
        status: 'pending',
        client_id: '',
        line_items: editData.line_items || [],
      };
      await axios.post(`${API}/invoices`, payload);
      toast.success('Invoice saved to database');
      setExtracted(null);
      setEditData(null);
    } catch (err) {
      toast.error('Failed to save invoice');
    }
    setSaving(false);
  };

  const handleCsvUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setCsvLoading(true);
    const form = new FormData();
    form.append('file', file);
    try {
      const { data } = await axios.post(`${API}/invoices/bulk-upload`, form);
      toast.success(`${data.imported} invoices imported via CSV`);
    } catch (err) {
      toast.error(err.response?.data?.error || 'CSV import failed');
    }
    setCsvLoading(false);
    e.target.value = '';
  };

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Upload Invoice</h1>
        <p className="text-gray-500 text-sm">Upload PDF invoices for automatic data extraction</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <h3 className="font-semibold mb-4">PDF Upload</h3>
          <div
            {...getRootProps()}
            className={`border-2 border-dashed rounded-xl p-12 text-center cursor-pointer transition-all ${
              isDragActive ? 'border-accent bg-accent/5' : 'border-[#2A2D3A] hover:border-accent/50 hover:bg-white/[0.02]'
            }`}
          >
            <input {...getInputProps()} />
            <div className="flex flex-col items-center gap-3">
              <div className="p-3 bg-accent/10 rounded-full"><Upload size={28} className="text-accent" /></div>
              {isDragActive ? (
                <p className="text-accent font-medium">Drop your PDF here</p>
              ) : (
                <>
                  <p className="text-gray-300 font-medium">Drag & drop your invoice PDF</p>
                  <p className="text-gray-500 text-sm">or click to browse files</p>
                  <span className="text-xs text-gray-600">Supports PDF invoices</span>
                </>
              )}
            </div>
          </div>

          {loading && (
            <div className="mt-4 flex items-center gap-3 p-3 bg-accent/5 rounded-lg">
              <div className="animate-spin w-4 h-4 border-2 border-accent border-t-transparent rounded-full" />
              <span className="text-sm text-gray-400">Extracting invoice data...</span>
            </div>
          )}

          {extracted && (
            <div className="mt-4 p-3 bg-green-500/10 border border-green-500/20 rounded-lg flex items-center gap-3">
              <File size={18} className="text-green-400" />
              <span className="text-sm text-green-400">Data extracted — review and save below</span>
            </div>
          )}
        </div>

        <div className="card">
          <h3 className="font-semibold mb-4">Bulk CSV Upload</h3>
          <p className="text-gray-500 text-sm mb-4">Upload a CSV file with columns: client_name, amount, issue_date, due_date</p>
          <label className="flex items-center justify-center gap-3 p-8 border-2 border-dashed border-[#2A2D3A] rounded-xl cursor-pointer hover:border-accent/50 transition-all">
            <input type="file" accept=".csv" onChange={handleCsvUpload} className="hidden" />
            <Download size={24} className="text-gray-500" />
            <div>
              <p className="text-gray-300 font-medium">{csvLoading ? 'Importing...' : 'Click to upload CSV'}</p>
              <p className="text-gray-600 text-xs">Bulk import up to 500 invoices at once</p>
            </div>
          </label>
        </div>
      </div>

      {extracted && editData && (
        <div className="card">
          <div className="flex items-center justify-between mb-6">
            <h3 className="font-semibold">Extracted Data</h3>
            <div className="flex gap-2">
              <button onClick={() => { setExtracted(null); setEditData(null); }} className="btn-secondary text-sm">
                <X size={14} className="inline mr-1" /> Cancel
              </button>
              <button onClick={handleSave} disabled={saving} className="btn-primary text-sm">
                <Save size={14} className="inline mr-1" /> {saving ? 'Saving...' : 'Save to Database'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Client Name', key: 'client_name' },
              { label: 'Invoice Number', key: 'invoice_number' },
              { label: 'Amount ($)', key: 'amount', type: 'number' },
              { label: 'Issue Date', key: 'issue_date', type: 'date' },
              { label: 'Due Date', key: 'due_date', type: 'date' },
            ].map(({ label, key, type }) => (
              <div key={key}>
                <label className="block text-xs text-gray-500 mb-1">{label}</label>
                <input
                  type={type || 'text'}
                  value={editData[key] || ''}
                  onChange={(e) => setEditData({ ...editData, [key]: e.target.value })}
                  className="input-field text-sm"
                />
              </div>
            ))}
          </div>

          {editData.line_items && editData.line_items.length > 0 && (
            <div className="mt-6">
              <h4 className="text-sm font-medium text-gray-400 mb-3">Line Items</h4>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[#2A2D3A]">
                      <th className="text-left py-2 text-gray-500 font-medium">Description</th>
                      <th className="text-right py-2 text-gray-500 font-medium">Qty</th>
                      <th className="text-right py-2 text-gray-500 font-medium">Rate</th>
                      <th className="text-right py-2 text-gray-500 font-medium">Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {editData.line_items.map((item, i) => (
                      <tr key={i} className="border-b border-[#2A2D3A]/50">
                        <td className="py-2">{item.description}</td>
                        <td className="py-2 text-right">{item.quantity}</td>
                        <td className="py-2 text-right">${item.rate.toLocaleString()}</td>
                        <td className="py-2 text-right">${item.amount.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default InvoiceUpload;
