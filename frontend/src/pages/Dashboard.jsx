import React, { useEffect, useState, useRef } from 'react';
import axios from 'axios';
import { PackageOpen, ShoppingCart, AlertCircle, Send, Trash2, Plus, FileText } from 'lucide-react';

const Dashboard = () => {
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [drafting, setDrafting] = useState(null);
  const [draftedEmails, setDraftedEmails] = useState({});
  const [showAddForm, setShowAddForm] = useState(false);
  const [newProduct, setNewProduct] = useState({ name: '', stock: 0, price: 0, low_stock_threshold: 10, supplier_email: '' });
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const prodRes = await axios.get('http://127.0.0.1:8000/products/');
      const ordRes = await axios.get('http://127.0.0.1:8000/orders/');
      setProducts(prodRes.data);
      setOrders(ordRes.data);
    } catch (error) {
      console.error('Error fetching data:', error);
    }
  };

  const handleGenerateDraft = async (productId) => {
    setDrafting(productId);
    try {
      const res = await axios.post(`http://127.0.0.1:8000/inventory/draft-restock/${productId}`);
      setDraftedEmails(prev => ({ ...prev, [productId]: res.data.draft }));
    } catch (error) {
      console.error('Error generating draft:', error);
      alert('Taslak oluşturulurken bir hata oluştu.');
    } finally {
      setDrafting(null);
    }
  };

  const handleUpdateStock = async (productId, newStock) => {
    if (newStock < 0) return;
    try {
      await axios.put(`http://127.0.0.1:8000/products/${productId}/stock`, { stock: newStock });
      setProducts(products.map(p => p.id === productId ? { ...p, stock: newStock } : p));
    } catch (error) {
      console.error('Error updating stock:', error);
    }
  };

  const handleAddProduct = async (e) => {
    e.preventDefault();
    try {
      const res = await axios.post('http://127.0.0.1:8000/products/', newProduct);
      setProducts([...products, res.data]);
      setShowAddForm(false);
      setNewProduct({ name: '', stock: 0, price: 0, low_stock_threshold: 10, supplier_email: '' });
    } catch (error) {
      console.error('Error adding product:', error);
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    setIsUploading(true);
    const formData = new FormData();
    formData.append("file", file);
    
    try {
      await axios.post('http://127.0.0.1:8000/upload-inventory-pdf/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      alert("PDF'ten ürünler başarıyla analiz edilip eklendi!");
      fetchData();
    } catch (err) {
      alert("PDF yüklenirken veya analiz edilirken hata oluştu.");
    } finally {
      setIsUploading(false);
      e.target.value = null;
    }
  };

  const handleDeleteProduct = async (productId) => {
    if (!window.confirm("Bu ürünü silmek istediğinize emin misiniz?")) return;
    try {
      await axios.delete(`http://127.0.0.1:8000/products/${productId}`);
      setProducts(products.filter(p => p.id !== productId));
    } catch (error) {
      console.error('Error deleting product:', error);
    }
  };

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <header className="mb-8 flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-slate-800">Genel Bakış</h1>
          <p className="text-slate-500 mt-1">İşletmenizin anlık durumu ve yapay zeka bildirimleri.</p>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
          <div className="flex justify-between items-center mb-6">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
                <PackageOpen size={24} />
              </div>
              <h2 className="text-xl font-semibold text-slate-800">Stok Durumu</h2>
            </div>
            <div className="flex gap-2">
              <input type="file" accept=".pdf" ref={fileInputRef} className="hidden" onChange={handleFileUpload} />
              <button onClick={() => fileInputRef.current.click()} disabled={isUploading} className="flex items-center gap-1 text-sm bg-emerald-50 text-emerald-700 px-3 py-2 rounded-lg hover:bg-emerald-100 transition-colors font-medium">
                <FileText size={16} /> {isUploading ? 'Analiz ediliyor...' : 'PDF Yükle'}
              </button>
              <button onClick={() => setShowAddForm(!showAddForm)} className="flex items-center gap-1 text-sm bg-orange-50 text-orange-700 px-3 py-2 rounded-lg hover:bg-orange-100 transition-colors font-medium">
                <Plus size={16} /> Yeni Ürün
              </button>
            </div>
          </div>

          {showAddForm && (
            <form onSubmit={handleAddProduct} className="mb-4 p-4 border border-slate-200 rounded-xl bg-slate-50 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Ürün Adı</label>
                <input required type="text" value={newProduct.name} onChange={e => setNewProduct({...newProduct, name: e.target.value})} className="w-full border border-slate-200 rounded p-2 text-sm focus:outline-orange-500" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Başlangıç Stoğu</label>
                  <input required type="number" value={newProduct.stock === 0 ? '' : newProduct.stock} onChange={e => setNewProduct({...newProduct, stock: parseInt(e.target.value) || 0})} className="w-full border border-slate-200 rounded p-2 text-sm focus:outline-orange-500" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Kritik Eşik</label>
                  <input required type="number" value={newProduct.low_stock_threshold} onChange={e => setNewProduct({...newProduct, low_stock_threshold: parseInt(e.target.value) || 0})} className="w-full border border-slate-200 rounded p-2 text-sm focus:outline-orange-500" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Fiyat (TL)</label>
                  <input required type="number" value={newProduct.price === 0 ? '' : newProduct.price} onChange={e => setNewProduct({...newProduct, price: parseFloat(e.target.value) || 0})} className="w-full border border-slate-200 rounded p-2 text-sm focus:outline-orange-500" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Tedarikçi Maili</label>
                  <input required type="email" value={newProduct.supplier_email} onChange={e => setNewProduct({...newProduct, supplier_email: e.target.value})} className="w-full border border-slate-200 rounded p-2 text-sm focus:outline-orange-500" />
                </div>
              </div>
              <button type="submit" className="w-full bg-orange-600 text-white p-2 rounded-lg text-sm font-medium hover:bg-orange-700 transition-colors">Kataloğa Ekle</button>
            </form>
          )}

          <div className="space-y-4">
            {products.map(p => {
              const isLowStock = p.stock <= p.low_stock_threshold;
              return (
                <div key={p.id} className={`p-4 rounded-xl border ${isLowStock ? 'border-rose-200 bg-rose-50' : 'border-slate-100 bg-slate-50'}`}>
                  <div className="flex justify-between items-center mb-2">
                    <span className="font-medium text-slate-800">{p.name}</span>
                    <div className="flex items-center gap-2">
                      <button 
                        onClick={() => handleUpdateStock(p.id, p.stock - 1)}
                        className="w-6 h-6 flex items-center justify-center bg-slate-200 text-slate-700 rounded hover:bg-slate-300 transition-colors"
                      >
                        -
                      </button>
                      <span className={`px-2 py-1 rounded-md text-sm font-semibold min-w-[4rem] text-center ${isLowStock ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'}`}>
                        Stok: {p.stock}
                      </span>
                      <button 
                        onClick={() => handleUpdateStock(p.id, p.stock + 1)}
                        className="w-6 h-6 flex items-center justify-center bg-slate-200 text-slate-700 rounded hover:bg-slate-300 transition-colors"
                      >
                        +
                      </button>
                      <button 
                        onClick={() => handleDeleteProduct(p.id)}
                        className="w-6 h-6 flex items-center justify-center bg-red-100 text-red-600 rounded hover:bg-red-200 transition-colors ml-2"
                        title="Ürünü Sil"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                  {isLowStock && (
                    <div className="mt-3 pt-3 border-t border-rose-200">
                      <div className="flex items-start gap-2 text-sm text-rose-800 mb-3">
                        <AlertCircle size={16} className="mt-0.5" />
                        <p>Kritik seviye! Eşik değeri: {p.low_stock_threshold}</p>
                      </div>
                      
                      {!draftedEmails[p.id] ? (
                        <button 
                          onClick={() => handleGenerateDraft(p.id)}
                          disabled={drafting === p.id}
                          className="w-full flex justify-center items-center gap-2 bg-white border border-rose-300 text-rose-700 py-2 rounded-lg hover:bg-rose-100 transition-colors text-sm font-medium disabled:opacity-50"
                        >
                          {drafting === p.id ? 'Yapay Zeka Taslak Hazırlıyor...' : 'Tedarikçi Maili Hazırla (AI)'}
                        </button>
                      ) : (
                        <div className="bg-white p-3 rounded-lg border border-rose-200 relative">
                          <span className="absolute top-2 right-2 text-xs font-semibold bg-orange-100 text-orange-700 px-2 py-0.5 rounded">AI Üretimi</span>
                          <p className="text-xs text-slate-700 whitespace-pre-wrap mt-4">{draftedEmails[p.id]}</p>
                          <button className="mt-3 w-full flex justify-center items-center gap-2 bg-orange-600 text-white py-2 rounded-lg hover:bg-orange-700 transition-colors text-sm font-medium">
                            <Send size={16} /> Gönder
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Son Siparişler */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
          <div className="flex items-center gap-3 mb-6">
            <div className="p-3 bg-purple-50 text-purple-600 rounded-xl">
              <ShoppingCart size={24} />
            </div>
            <h2 className="text-xl font-semibold text-slate-800">Aktif Siparişler</h2>
          </div>
          <div className="space-y-4">
            {orders.map(o => {
              const productName = products.find(p => p.id === o.product_id)?.name || "Yükleniyor...";
              return (
                <div key={o.id} className="p-4 rounded-xl border border-slate-100 bg-slate-50 flex flex-col gap-2">
                  <div className="flex justify-between items-center">
                    <span className="font-semibold text-slate-800">Sipariş #{o.id}</span>
                    <span className={`px-2 py-1 rounded-md text-xs font-medium ${o.status === 'Hazırlanıyor' ? 'bg-amber-100 text-amber-700' : 'bg-blue-100 text-blue-700'}`}>
                      {o.status}
                    </span>
                  </div>
                  <div className="text-sm text-slate-600">
                    Ürün: <span className="font-medium text-slate-800">{productName}</span> (x{o.quantity})
                  </div>
                  <div className="text-sm text-slate-600 flex justify-between">
                    <span>Tutar: {o.total_price} TL</span>
                    {o.cargo_tracking_number && (
                      <span className="text-slate-500">Kargo: {o.cargo_tracking_number}</span>
                    )}
                  </div>
                </div>
              );
            })}
            {orders.length === 0 && <p className="text-slate-500 text-sm">Henüz sipariş yok.</p>}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
