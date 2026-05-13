import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { FileBarChart, Download, Loader2, Sparkles, Trash2 } from 'lucide-react';

const Finance = () => {
  const [reports, setReports] = useState([]);
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    fetchReports();
  }, []);

  const fetchReports = async () => {
    try {
      const res = await axios.get('http://127.0.0.1:8000/finance/reports/');
      setReports(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const generateReport = async () => {
    setIsGenerating(true);
    try {
      await axios.post('http://127.0.0.1:8000/finance/generate-report/');
      await fetchReports();
    } catch (err) {
      alert("Rapor oluşturulurken hata meydana geldi.");
    } finally {
      setIsGenerating(false);
    }
  };

  const downloadPdf = (id) => {
    window.open(`http://127.0.0.1:8000/finance/download/${id}`, '_blank');
  };

  const deleteReport = async (id) => {
    if (!window.confirm("Bu raporu silmek istediğinize emin misiniz?")) return;
    try {
      await axios.delete(`http://127.0.0.1:8000/finance/reports/${id}`);
      fetchReports();
    } catch (err) {
      alert("Rapor silinirken hata oluştu.");
    }
  };

  return (
    <div className="p-8 max-w-6xl mx-auto space-y-8">
      <header className="flex justify-between items-center bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
        <div>
          <h1 className="text-3xl font-bold text-slate-800 tracking-tight">Finans & Raporlama</h1>
          <p className="text-slate-500 mt-2">Şirketin mali durumu ve yapay zeka destekli stratejik analizler</p>
        </div>
        
        <button 
          onClick={generateReport}
          disabled={isGenerating}
          className="bg-orange-600 text-white px-6 py-3 rounded-xl hover:bg-orange-700 transition font-medium flex items-center gap-2 shadow-sm disabled:opacity-50"
        >
          {isGenerating ? <Loader2 className="animate-spin" size={20} /> : <Sparkles size={20} />}
          Yapay Zeka ile Rapor Oluştur
        </button>
      </header>

      <div className="grid grid-cols-1 gap-6">
        {reports.length === 0 ? (
          <div className="bg-white p-12 text-center rounded-2xl border border-slate-200">
            <p className="text-slate-500">Henüz oluşturulmuş bir finans raporu bulunmamaktadır.</p>
          </div>
        ) : (
          reports.map(report => (
            <div key={report.id} className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
              <div className="flex justify-between items-start mb-4">
                <div>
                  <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2">
                    <FileBarChart className="text-orange-500" size={24} />
                    {report.title}
                  </h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Oluşturulma: {new Date(report.created_at).toLocaleString('tr-TR')}
                  </p>
                </div>
                <div className="flex gap-2">
                  <button 
                    onClick={() => downloadPdf(report.id)}
                    className="flex items-center gap-2 text-sm bg-slate-100 text-slate-700 hover:bg-slate-200 px-4 py-2 rounded-lg transition font-medium"
                  >
                    <Download size={16} /> PDF İndir
                  </button>
                  <button 
                    onClick={() => deleteReport(report.id)}
                    className="flex items-center gap-2 text-sm bg-red-50 text-red-600 hover:bg-red-100 px-4 py-2 rounded-lg transition font-medium"
                  >
                    <Trash2 size={16} /> Sil
                  </button>
                </div>
              </div>
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-100">
                <p className="text-sm text-slate-500 italic text-center">
                  Raporun tüm detaylarını, finansal analizleri ve stratejik önerileri okumak için PDF olarak bilgisayarınıza indirebilirsiniz.
                </p>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default Finance;
