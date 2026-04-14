'use client';

import { useState, useEffect, useRef } from 'react';
import { signIn, signOut, getSession } from 'next-auth/react';
import PineconeResetButton from '@/components/PineconeResetButton';

// --- TİPLER ---
type ToastType = { message: string; type: 'success' | 'error' | 'info' } | null;
type ChatMessage = { role: 'user' | 'bot'; content: string };

// --- HTML TEMİZLEYİCİ ---
const cleanHTML = (htmlStr: string) => {
  if (!htmlStr) return '';
  let cleaned = htmlStr.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '');
  cleaned = cleaned.replace(/<meta[^>]*>/gi, '');
  return cleaned;
};

// --- YAPAY ZEKA SENKRONİZASYON PANELİ ---
function VectorSyncPanel({ refreshTrigger }: { refreshTrigger: number }) {
  const [status, setStatus] = useState({ count: 0, preview: [] as any[] });
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncedCount, setSyncedCount] = useState(0);
  const [isFinished, setIsFinished] = useState(false);

  const fetchStatus = async () => {
    setLoadingStatus(true);
    try {
      const res = await fetch("/api/sync-vectors/status");
      if (res.ok) {
        const data = await res.json();
        setStatus(data);
      }
    } catch (error) {
      console.error("Durum çekilemedi", error);
    }
    setLoadingStatus(false);
  };

  useEffect(() => { fetchStatus(); }, [refreshTrigger]);

  const startSync = async () => {
    setShowModal(false);
    setIsSyncing(true);
    setIsFinished(false);
    setSyncedCount(0);
    let totalSynced = 0;
    let isDone = false;

    try {
      while (!isDone) {
        const res = await fetch("/api/sync-vectors", { method: "GET" });
        const data = await res.json();

        if (res.ok) {
          if (data.durum === "DEVAM EDİYOR...") {
            totalSynced += 100;
            setSyncedCount(totalSynced > status.count ? status.count : totalSynced);
          } else {
            isDone = true;
            setSyncedCount(status.count);
          }
        } else {
          alert("Hata oluştu: " + data.error);
          isDone = true;
        }
      }
    } catch (error) {
      console.error("Senkronizasyon hatası:", error);
    } finally {
      setIsSyncing(false);
      setIsFinished(true);
      fetchStatus();
    }
  };

  return (
    <div className="w-full bg-white p-6 md:p-8 rounded-2xl shadow-sm border border-slate-200 mb-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-800">Yapay Zeka (Vektör) Senkronizasyonu</h2>
          <p className="text-slate-500 text-sm mt-1">Ürünlerinizi Pinecone veritabanı ile eşitleyerek botun akıllı arama hafızasını güncel tutun.</p>
        </div>
        <div className={`px-4 py-2 rounded-lg font-semibold text-sm border transition-colors ${loadingStatus ? 'bg-slate-50 text-slate-500 border-slate-200' : status.count > 0 ? 'bg-orange-50 text-orange-600 border-orange-200 animate-pulse' : 'bg-green-50 text-green-600 border-green-200'}`}>
          Durum: {loadingStatus ? "Kontrol ediliyor..." : status.count > 0 ? `${status.count} Güncelleme Bekliyor` : "✓ Tamamen Güncel"}
        </div>
      </div>
    
      <div className="bg-slate-50 p-5 rounded-xl border border-slate-200 mb-6">
        {loadingStatus ? (
          <div className="animate-pulse flex space-x-4"><div className="flex-1 space-y-4 py-1"><div className="h-4 bg-slate-300 rounded w-3/4"></div><div className="h-4 bg-slate-300 rounded w-1/2"></div></div></div>
        ) : status.count > 0 ? (
          <div>
            <h3 className="text-md font-semibold text-slate-800 mb-2">
              <span className="text-orange-500 font-bold">{status.count}</span> adet yeni veya düzenlenmiş ürün tespit edildi.
            </h3>
            <ul className="text-sm text-slate-600 list-disc list-inside bg-white p-3 rounded-lg border border-slate-200 max-h-32 overflow-y-auto custom-scrollbar">
              {status.preview.map((p: any) => (
                <li key={p.id} className="py-0.5"><span className="font-medium">{p.name}</span></li>
              ))}
              {status.count > 10 && <li className="text-blue-500 mt-2 list-none font-medium">+ {status.count - 10} ürün daha var...</li>}
            </ul>
          </div>
        ) : (
          <div className="text-center py-6">
            <div className="text-green-500 mb-2 text-3xl">✓</div>
            <h3 className="text-base font-semibold text-slate-800">Tüm Ürünler Güncel</h3>
            <p className="text-sm text-slate-500">Yapay zeka veritabanınız mağazanızla %100 senkronize çalışıyor.</p>
          </div>
        )}
      </div>
        
      <div className="flex flex-col md:flex-row items-center gap-4">
        <button
          onClick={() => setShowModal(true)}
          disabled={status.count === 0 || isSyncing}
          className={`px-6 py-3 rounded-lg font-medium text-white transition-all whitespace-nowrap ${status.count === 0 || isSyncing ? "bg-slate-300 cursor-not-allowed" : "bg-indigo-600 hover:bg-indigo-700 shadow-md"}`}
        >
          {isSyncing ? "Senkronize Ediliyor..." : "Senkronizasyonu Başlat"}
        </button>
        {isSyncing && (
          <div className="flex-1 w-full">
            <div className="flex justify-between text-xs text-slate-600 font-medium mb-1.5"><span>İşleniyor...</span><span>{syncedCount} / {status.count}</span></div>
            <div className="w-full bg-slate-200 rounded-full h-3"><div className="bg-indigo-600 h-3 rounded-full transition-all duration-500" style={{ width: `${Math.min((syncedCount / status.count) * 100, 100)}%` }}></div></div>
          </div>
        )}
      </div>
    
      <div className="mt-8 pt-6 border-t border-slate-200">
        <PineconeResetButton />
      </div>

      {showModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm">
          <div className="bg-white p-8 rounded-2xl shadow-2xl max-w-md w-full mx-4 border border-slate-100">
            <h3 className="text-xl font-bold text-slate-800 mb-3">Senkronizasyon Onayı</h3>
            <p className="text-slate-600 mb-6 text-sm leading-relaxed">Toplam <strong className="text-slate-900">{status.count}</strong> adet ürün yapay zeka veritabanına aktarılacak. Başlamak istiyor musunuz?</p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setShowModal(false)} className="px-5 py-2.5 text-slate-600 hover:bg-slate-100 rounded-lg font-medium text-sm">İptal Et</button>
              <button onClick={startSync} className="px-5 py-2.5 bg-indigo-600 text-white hover:bg-indigo-700 rounded-lg font-medium shadow text-sm">Evet, Senkronize Et</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// --- ANA YÖNETİM SAYFASI ---
export default function AdminPanel() {
  // GÜVENLİK VE OTURUM
  const [session, setSession] = useState<any>(null);
  const [isCheckingSession, setIsCheckingSession] = useState(true);
  
  // GİRİŞ / KAYIT DURUMLARI
  const [isRegisterMode, setIsRegisterMode] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [isAuthLoading, setIsAuthLoading] = useState(false);

  // ÜRÜN VE DİĞER DURUMLAR
  const [products, setProducts] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isAddingNew, setIsAddingNew] = useState(false); // Yeni Ürün Ekleme Modu
  const [syncRefresh, setSyncRefresh] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [toast, setToast] = useState<ToastType>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [preview, setPreview] = useState<{ isOpen: boolean; images: any[]; currentIndex: number }>({ isOpen: false, images: [], currentIndex: 0 });

  const initialFormState = { name: '', price: '', description: '', productCode: '', mainProductCode: '', barcode: '', quantity: '', brand: '', images: [] as { url: string }[] };
  const [editForm, setEditForm] = useState(initialFormState);

  // CHAT DURUMLARI
  const [isPlaygroundOpen, setIsPlaygroundOpen] = useState(false);
  const [chatMessage, setChatMessage] = useState('');
  const [chatHistory, setChatHistory] = useState<ChatMessage[]>([{ role: 'bot', content: 'Merhaba Yönetici! Veritabanındaki güncel ürünlerle test yapmaya hazırım. Ne arıyordunuz?' }]);
  const [isChatLoading, setIsChatLoading] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    getSession().then((sess) => {
      setSession(sess);
      setIsCheckingSession(false);
      if (sess) fetchProducts();
    });
  }, []);

  useEffect(() => { if (session) fetchProducts(); }, [session]);
  useEffect(() => { setCurrentPage(1); }, [searchTerm, itemsPerPage]);
  useEffect(() => { if (isPlaygroundOpen) chatEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [chatHistory, isPlaygroundOpen, isChatLoading]);

  // --- GİRİŞ VE KAYIT İŞLEMLERİ ---
  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsAuthLoading(true);

    if (isRegisterMode) {
      showToast("Kayıt oluşturuluyor...", "info");
      try {
        const res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: nameInput, email: emailInput, password: passwordInput })
        });
        const data = await res.json();
        
        if (res.ok) {
          showToast("Kayıt başarılı! Şimdi giriş yapılıyor...", "success");
          // Kayıt sonrası otomatik giriş yap
          await signIn('credentials', { redirect: false, email: emailInput, password: passwordInput });
          const sess = await getSession();
          setSession(sess);
        } else {
          showToast(data.message || "Kayıt sırasında hata oluştu.", "error");
        }
      } catch (err) {
        showToast("Sunucu ile iletişim kurulamadı.", "error");
      }
    } else {
      showToast("Giriş yapılıyor...", "info");
      const res = await signIn('credentials', { redirect: false, email: emailInput, password: passwordInput });
      if (res?.error) {
        showToast(res.error, "error");
      } else {
        const sess = await getSession();
        setSession(sess);
        showToast(`Hoş geldiniz, ${sess?.user?.name || 'Yönetici'}!`, "success");
      }
    }
    setIsAuthLoading(false);
  };

  const handleLogout = async () => {
    await signOut({ redirect: false });
    setSession(null);
    showToast("Güvenli bir şekilde çıkış yapıldı.", "info");
  };

  // --- ÜRÜN İŞLEMLERİ ---
  const fetchProducts = async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/products');
      const data = await res.json();
      setProducts(data || []);
      setSelectedIds([]);
    } catch (err) { showToast("Ürünler çekilirken bir hata oluştu.", "error"); } 
    finally { setIsLoading(false); }
  };

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) setSelectedIds(currentProducts.map(p => p.id));
    else setSelectedIds([]);
  };

  const handleSelectOne = (id: string) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id]);
  };

  const handleDeleteSelected = async () => {
    if (!confirm(`Seçili ${selectedIds.length} ürünü silmek istediğinize emin misiniz?`)) return;
    try {
      await Promise.all(selectedIds.map(id => fetch(`/api/products?id=${id}`, { method: 'DELETE' })));
      showToast("Seçili ürünler silindi.", "success");
      fetchProducts();
      setSyncRefresh(prev => prev + 1);
    } catch (err) { showToast("Hata oluştu.", "error"); }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    const formData = new FormData();
    formData.append('file', file);
    try {
      const res = await fetch('/api/upload', { method: 'POST', body: formData });
      if (res.ok) {
        showToast("Excel başarıyla yüklendi.", "success");
        fetchProducts();
        setSyncRefresh(prev => prev + 1);
      } else { showToast("Yükleme hatası.", "error"); }
    } catch (err) { showToast("Bağlantı hatası.", "error"); }
    finally { setIsUploading(false); e.target.value = ''; }
  };

  const handleDeleteAll = async () => {
    if (!confirm('Tüm veriyi temizlemek istediğinize emin misiniz?')) return;
    await fetch('/api/products?id=all', { method: 'DELETE' });
    showToast("Tüm ürünler temizlendi.", "success");
    fetchProducts();
    setSyncRefresh(prev => prev + 1);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Bu ürünü silmek istediğinize emin misiniz?')) return;
    await fetch(`/api/products?id=${id}`, { method: 'DELETE' });
    showToast("Silindi.", "success");
    fetchProducts();
    setSyncRefresh(prev => prev + 1);
  };

  // DÜZENLEME VE YENİ EKLEME MODLARI
  const startEdit = (p: any) => {
    setIsAddingNew(false);
    setEditingId(p.id);
    setEditForm({
      name: p.name, price: p.price, description: p.description || '', productCode: p.productCode || '', mainProductCode: p.mainProductCode || '', barcode: p.barcode || '', quantity: p.quantity || '', brand: p.brand || '', images: p.images || []
    });
  };

  const startAddNew = () => {
    setEditingId(null);
    setEditForm(initialFormState);
    setIsAddingNew(true);
  };

  const cancelEditOrAdd = () => {
    setEditingId(null);
    setIsAddingNew(false);
    setEditForm(initialFormState);
  };

  const saveProduct = async () => {
    const method = isAddingNew ? 'POST' : 'PUT';
    const payload = isAddingNew ? editForm : { id: editingId, ...editForm };
    
    try {
      const res = await fetch('/api/products', {
        method: method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if(res.ok) {
        setEditingId(null);
        setIsAddingNew(false);
        showToast(isAddingNew ? "Yeni ürün eklendi." : "Ürün güncellendi.", "success");
        fetchProducts();
        setSyncRefresh(prev => prev + 1);
      } else { showToast("Kayıt başarısız oldu.", "error"); }
    } catch (err) { showToast("Sunucu hatası.", "error"); }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    try {
      const res = await fetch('/api/upload-image', { method: 'POST', body: formData });
      const data = await res.json();
      if (data.url) {
        setEditForm(prev => ({ ...prev, images: [...prev.images, { url: data.url }] }));
        showToast("Görsel eklendi.", "success");
      }
    } catch (err) { showToast("Yükleme hatası.", "error"); }
  };

  const removeImage = (index: number) => {
    setEditForm(prev => ({ ...prev, images: prev.images.filter((_, i) => i !== index) }));
  };

  // CHAT SİSTEMİ
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatMessage.trim()) return;
    const newHistory: ChatMessage[] = [...chatHistory, { role: 'user', content: chatMessage }];
    setChatHistory(newHistory);
    setChatMessage('');
    setIsChatLoading(true);
    try {
      const res = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: chatMessage }) });
      const data = await res.json();
      setChatHistory([...newHistory, { role: 'bot', content: data.reply }]);
    } catch (err) { setChatHistory([...newHistory, { role: 'bot', content: 'Sistemsel bir hata oluştu.' }]); } 
    finally { setIsChatLoading(false); }
  };

  const renderBotMessage = (text: string) => {
    let html = text.replace(/\*\*([^*]+)\*\*/g, '<strong class="font-bold text-slate-900">$1</strong>')
                   .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" class="w-full max-h-48 object-cover rounded-lg my-2 border shadow-sm" />')
                   .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" class="text-blue-600 underline font-medium">$1</a>')
                   .replace(/\n/g, '<br/>');
    return <div className="text-sm leading-relaxed" dangerouslySetInnerHTML={{ __html: html }} />;
  };

  const filteredProducts = products.filter(p => {
    const searchStr = searchTerm.toLowerCase();
    return (p.name?.toLowerCase().includes(searchStr) || p.brand?.toLowerCase().includes(searchStr) || p.barcode?.toLowerCase().includes(searchStr));
  });

  const totalPages = Math.ceil(filteredProducts.length / itemsPerPage);
  const currentProducts = filteredProducts.slice((currentPage - 1) * itemsPerPage, currentPage * itemsPerPage);

  const openPreview = (images: any[], index: number) => {
    if (!images || images.length === 0) return;
    setPreview({ isOpen: true, images, currentIndex: index });
  };

  // --- RENDER MANTIĞI ---

  if (isCheckingSession) {
    return <div className="min-h-screen bg-slate-50 flex items-center justify-center"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-900"></div></div>;
  }

  // --- GİRİŞ VE KAYIT EKRANI ARAYÜZÜ ---
  if (!session) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4 relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-96 bg-indigo-900 rounded-b-[100px] shadow-2xl"></div>
        {toast && <div className={`fixed top-5 right-5 px-6 py-3 rounded-lg shadow-xl text-white font-medium z-50 ${toast.type === 'error' ? 'bg-red-600' : 'bg-indigo-600'}`}>{toast.message}</div>}
        
        <div className="bg-white p-10 rounded-3xl shadow-2xl max-w-md w-full relative z-10 border border-slate-100">
          <div className="text-center mb-8">
            <div className="w-24 h-24 bg-indigo-50 rounded-full flex items-center justify-center mx-auto mb-4 border-4 border-white shadow-lg relative -mt-20">
              <span className="text-3xl font-bold text-indigo-900">NH</span>
            </div>
            <h1 className="text-3xl font-bold text-slate-800 tracking-tight">Naar Halı</h1>
            <p className="text-slate-500 mt-2 text-sm">{isRegisterMode ? 'Yeni Yönetici Hesabı Oluştur' : 'Yönetim ve Yapay Zeka Paneli'}</p>
          </div>

          <form onSubmit={handleAuth} className="space-y-5">
            {isRegisterMode && (
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5 ml-1">İsim Soyisim</label>
                <input type="text" value={nameInput} onChange={(e) => setNameInput(e.target.value)} placeholder="Adınız Soyadınız" className="w-full px-4 py-3 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 text-slate-900 font-medium placeholder-slate-400" required />
              </div>
            )}
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5 ml-1">E-Posta Adresi</label>
              <input type="email" value={emailInput} onChange={(e) => setEmailInput(e.target.value)} placeholder="ornek@naarhali.com" className="w-full px-4 py-3 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 text-slate-900 font-medium placeholder-slate-400" required />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5 ml-1">Şifre</label>
              <input type="password" value={passwordInput} onChange={(e) => setPasswordInput(e.target.value)} placeholder="••••••••" className="w-full px-4 py-3 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 text-slate-900 font-medium tracking-widest placeholder-slate-400" required />
            </div>
            
            <button disabled={isAuthLoading} type="submit" className={`w-full text-white font-semibold py-3.5 rounded-xl transition-all duration-200 shadow-md mt-6 ${isAuthLoading ? 'bg-indigo-400' : 'bg-indigo-900 hover:bg-indigo-800'}`}>
              {isAuthLoading ? 'İşlem yapılıyor...' : (isRegisterMode ? 'Kayıt Ol' : 'Sisteme Giriş Yap')}
            </button>
          </form>

          <div className="mt-6 text-center">
            <button type="button" onClick={() => setIsRegisterMode(!isRegisterMode)} className="text-sm font-medium text-indigo-600 hover:text-indigo-800 transition-colors">
              {isRegisterMode ? 'Zaten hesabınız var mı? Giriş Yapın' : 'Hesabınız yok mu? Yeni Hesap Oluşturun'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- ANA DASHBOARD ARAYÜZÜ ---
  return (
    <div className="bg-slate-50 min-h-screen text-slate-900 font-sans relative flex overflow-hidden">
      {toast && <div className={`fixed bottom-5 right-5 px-6 py-3 rounded-lg shadow-xl text-white font-medium z-50 transition-all ${toast.type === 'success' ? 'bg-green-600' : toast.type === 'error' ? 'bg-red-600' : 'bg-blue-600'}`}>{toast.message}</div>}

      {preview.isOpen && (
        <div className="fixed inset-0 z-[100] bg-black/85 backdrop-blur-md flex items-center justify-center" onClick={() => setPreview({ ...preview, isOpen: false })}>
          <div className="relative flex flex-col items-center max-w-5xl w-full p-4" onClick={e => e.stopPropagation()}>
            <img src={preview.images[preview.currentIndex]?.url} className="max-w-full max-h-[80vh] object-contain rounded-xl" alt="Önizleme" />
            <div className="mt-6 flex items-center gap-6 text-white bg-white/10 px-6 py-2 rounded-full backdrop-blur-sm">
              <button onClick={() => setPreview(prev => ({ ...prev, currentIndex: (prev.currentIndex - 1 + prev.images.length) % prev.images.length }))}>Önceki</button>
              <span>{preview.currentIndex + 1} / {preview.images.length}</span>
              <button onClick={() => setPreview(prev => ({ ...prev, currentIndex: (prev.currentIndex + 1) % prev.images.length }))}>Sonraki</button>
            </div>
          </div>
        </div>
      )}

      <div className={`flex-1 p-4 md:p-8 overflow-y-auto h-screen transition-all duration-300 ${isPlaygroundOpen ? 'md:pr-[420px]' : ''}`}>
        <div className="max-w-7xl mx-auto">
          <VectorSyncPanel refreshTrigger={syncRefresh} />

          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
            <div className="flex flex-col md:flex-row justify-between items-center border-b border-slate-100 pb-6 mb-6 gap-4">
              <div>
                <div className="flex items-center gap-3">
                  <h1 className="text-2xl font-bold text-slate-800">AI Bot Veri Paneli</h1>
                  <span className="bg-blue-100 text-blue-700 text-xs px-2.5 py-0.5 rounded-full font-semibold">Aktif</span>
                  <button onClick={handleLogout} className="text-xs font-medium text-red-600 hover:text-red-700 underline">Güvenli Çıkış Yap</button>
                </div>
                <p className="text-sm text-slate-500 mt-1">Bot için toplam <span className="font-semibold text-blue-600">{products.length}</span> kaynak ürün mevcut.</p>
              </div>
              <div className="flex flex-wrap gap-3">
                <button onClick={() => setIsPlaygroundOpen(!isPlaygroundOpen)} className={`px-5 py-2.5 rounded-lg transition text-sm font-medium ${isPlaygroundOpen ? 'bg-indigo-100 text-indigo-700' : 'bg-indigo-600 text-white hover:bg-indigo-700'}`}>Botu Test Et</button>
                <button onClick={startAddNew} className="bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-lg text-sm font-medium transition shadow-sm">Yeni Ürün Ekle</button>
                <label className={`${isUploading ? 'bg-slate-400' : 'bg-slate-800 hover:bg-slate-900'} text-white px-5 py-2.5 rounded-lg cursor-pointer text-sm font-medium transition shadow-sm`}>
                  {isUploading ? 'Yükleniyor...' : 'Excel Yükle'}
                  <input type="file" accept=".xlsx, .xls, .csv" className="hidden" onChange={handleFileUpload} disabled={isUploading} />
                </label>
                <button onClick={handleDeleteAll} className="bg-red-50 text-red-600 border border-red-200 hover:bg-red-100 px-5 py-2.5 rounded-lg text-sm font-medium transition">Tümünü Sil</button>
              </div>
            </div>

            {/* ARAMA VE SAYFALAMA */}
            <div className="flex flex-col md:flex-row justify-between items-center bg-slate-50 p-4 rounded-xl mb-6 gap-4 border border-slate-100">
              <input type="text" placeholder="Barkod, Marka veya Ürün adı ara..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full md:w-96 px-4 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none" />
              <div className="flex items-center gap-2 text-sm text-slate-600">
                <span>Göster:</span>
                <select value={itemsPerPage} onChange={(e) => setItemsPerPage(Number(e.target.value))} className="border border-slate-300 rounded-md p-1 focus:ring-1 focus:ring-blue-500 outline-none">
                  <option value={10}>10</option><option value={20}>20</option><option value={50}>50</option>
                </select>
              </div>
            </div>

            {/* MANUEL ÜRÜN EKLEME FORMU (TABLONUN ÜSTÜNDE GÖRÜNÜR) */}
            {isAddingNew && (
              <div className="mb-6 p-6 bg-emerald-50 border border-emerald-200 rounded-xl shadow-inner">
                <h3 className="font-bold text-emerald-800 mb-4 text-lg">Yeni Ürün Ekle</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm mb-4">
                  <input type="text" value={editForm.name} onChange={e => setEditForm({ ...editForm, name: e.target.value })} className="border p-3 rounded-md outline-none focus:ring-2 focus:ring-emerald-500 md:col-span-3 font-semibold text-slate-900" placeholder="Ürün Adı" />
                  <input type="number" value={editForm.price} onChange={e => setEditForm({ ...editForm, price: e.target.value })} className="border p-3 rounded-md outline-none focus:ring-2 focus:ring-emerald-500 text-slate-900" placeholder="Fiyat (TL)" />
                  <input type="number" value={editForm.quantity} onChange={e => setEditForm({ ...editForm, quantity: e.target.value })} className="border p-3 rounded-md outline-none focus:ring-2 focus:ring-emerald-500 text-slate-900" placeholder="Stok Adedi" />
                  <input type="text" value={editForm.brand} onChange={e => setEditForm({ ...editForm, brand: e.target.value })} className="border p-3 rounded-md outline-none focus:ring-2 focus:ring-emerald-500 text-slate-900" placeholder="Marka" />
                  <input type="text" value={editForm.barcode} onChange={e => setEditForm({ ...editForm, barcode: e.target.value })} className="border p-3 rounded-md outline-none focus:ring-2 focus:ring-emerald-500 text-slate-900" placeholder="Barkod Numarası" />
                  <input type="text" value={editForm.productCode} onChange={e => setEditForm({ ...editForm, productCode: e.target.value })} className="border p-3 rounded-md outline-none focus:ring-2 focus:ring-emerald-500 text-slate-900" placeholder="Ürün Kodu" />
                  <input type="text" value={editForm.mainProductCode} onChange={e => setEditForm({ ...editForm, mainProductCode: e.target.value })} className="border p-3 rounded-md outline-none focus:ring-2 focus:ring-emerald-500 text-slate-900" placeholder="Ana Ürün Kodu" />
                  <textarea value={editForm.description} onChange={e => setEditForm({ ...editForm, description: e.target.value })} className="border p-3 rounded-md outline-none focus:ring-2 focus:ring-emerald-500 md:col-span-3 h-24 text-slate-900 resize-none" placeholder="Ürün Açıklaması (Botun müşteriye vereceği detaylar)" />
                </div>
                
                <div className="flex flex-wrap gap-2 mb-4">
                  {editForm.images.map((img, i) => (
                    <div key={i} className="relative group">
                      <img src={img.url} className="w-16 h-16 object-cover rounded-lg border border-slate-200" />
                      <button onClick={() => removeImage(i)} className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-5 h-5 text-xs flex items-center justify-center">X</button>
                    </div>
                  ))}
                  <label className="w-16 h-16 border-2 border-dashed border-emerald-300 text-emerald-600 flex items-center justify-center rounded-lg cursor-pointer hover:bg-emerald-100 transition-colors">
                    <span className="text-xl font-light">+ Foto</span>
                    <input type="file" className="hidden" accept="image/*" onChange={handleImageUpload} />
                  </label>
                </div>
                
                <div className="flex justify-end gap-3 border-t border-emerald-200 pt-4">
                  <button onClick={cancelEditOrAdd} className="px-5 py-2 text-slate-600 bg-white border border-slate-300 rounded-lg font-medium hover:bg-slate-50 transition">İptal Et</button>
                  <button onClick={saveProduct} className="px-5 py-2 bg-emerald-600 text-white rounded-lg font-medium hover:bg-emerald-700 transition shadow">Kaydet ve Ekle</button>
                </div>
              </div>
            )}

            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full border-collapse bg-white">
                <thead>
                  <tr className="bg-slate-50 text-left border-b border-slate-200">
                    <th className="p-4 w-12"><input type="checkbox" checked={currentProducts.length > 0 && currentProducts.every(p => selectedIds.includes(p.id))} onChange={handleSelectAll} className="w-4 h-4 text-blue-600 rounded cursor-pointer" /></th>
                    <th className="p-4 text-sm font-semibold w-1/4">Görseller</th>
                    <th className="p-4 text-sm font-semibold">Ürün Bilgileri & Açıklama</th>
                    <th className="p-4 text-sm font-semibold text-right">İşlemler</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {isLoading ? (
                    <tr><td colSpan={4} className="p-12 text-center text-slate-500">Bot verileri yükleniyor...</td></tr>
                  ) : currentProducts.length === 0 ? (
                    <tr><td colSpan={4} className="p-12 text-center text-slate-500">Ürün bulunamadı. Lütfen Excel yükleyin veya manuel ekleyin.</td></tr>
                  ) : (
                    currentProducts.map((p) => (
                      <tr key={p.id} className={`hover:bg-slate-50 transition-colors ${selectedIds.includes(p.id) ? 'bg-blue-50/30' : ''}`}>
                        
                        {/* CHECKBOX */}
                        <td className="p-4 text-center align-top pt-6"><input type="checkbox" checked={selectedIds.includes(p.id)} onChange={() => handleSelectOne(p.id)} className="w-4 h-4 text-blue-600 rounded cursor-pointer" /></td>
                        
                        {/* GÖRSELLER VEYA EDİT FORM FOTOLARI */}
                        <td className="p-4 align-top">
                          {editingId === p.id ? (
                             <div className="flex flex-wrap gap-2">
                               {editForm.images.map((img, i) => (
                                 <div key={i} className="relative group">
                                   <img src={img.url} className="w-14 h-14 object-cover rounded-lg border shadow-sm" />
                                   <button onClick={() => removeImage(i)} className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-5 h-5 text-xs flex items-center justify-center">X</button>
                                 </div>
                               ))}
                               <label className="w-14 h-14 border-2 border-dashed border-slate-300 text-slate-400 flex items-center justify-center rounded-lg cursor-pointer hover:bg-slate-50">
                                 <span className="text-xl">+</span><input type="file" className="hidden" accept="image/*" onChange={handleImageUpload} />
                               </label>
                             </div>
                          ) : (
                            <div className="flex gap-2 flex-wrap">
                              {p.images?.length > 0 ? p.images.map((img: any, i: number) => (
                                <img key={i} src={img.url} className="w-14 h-14 object-cover rounded-lg border border-slate-200 cursor-zoom-in hover:opacity-80 transition" onClick={() => openPreview(p.images, i)} />
                              )) : <div className="w-14 h-14 bg-slate-100 rounded-lg flex items-center justify-center text-xs text-slate-400 border">Yok</div>}
                            </div>
                          )}
                        </td>

                        {/* ÜRÜN BİLGİLERİ VE AÇIKLAMA VEYA EDİT FORM BİLGİLERİ */}
                        <td className="p-4 align-top w-1/2">
                          {editingId === p.id ? (
                            <div className="grid grid-cols-2 gap-3 text-sm bg-blue-50/50 p-4 rounded-xl border border-blue-100">
                              <input type="text" value={editForm.name} onChange={e => setEditForm({ ...editForm, name: e.target.value })} className="border p-2 rounded-md col-span-2 outline-none focus:ring-1 focus:ring-blue-500 font-semibold" placeholder="Ürün Adı" />
                              <input type="number" value={editForm.price} onChange={e => setEditForm({ ...editForm, price: e.target.value })} className="border p-2 rounded-md outline-none focus:ring-1 focus:ring-blue-500" placeholder="Fiyat (TL)" />
                              <input type="number" value={editForm.quantity} onChange={e => setEditForm({ ...editForm, quantity: e.target.value })} className="border p-2 rounded-md outline-none focus:ring-1 focus:ring-blue-500" placeholder="Stok" />
                              <input type="text" value={editForm.brand} onChange={e => setEditForm({ ...editForm, brand: e.target.value })} className="border p-2 rounded-md outline-none focus:ring-1 focus:ring-blue-500" placeholder="Marka" />
                              <input type="text" value={editForm.barcode} onChange={e => setEditForm({ ...editForm, barcode: e.target.value })} className="border p-2 rounded-md outline-none focus:ring-1 focus:ring-blue-500" placeholder="Barkod" />
                              <textarea value={editForm.description} onChange={e => setEditForm({ ...editForm, description: e.target.value })} className="border p-2 rounded-md col-span-2 h-20 outline-none text-xs focus:ring-1 focus:ring-blue-500 resize-none" placeholder="Ürün Açıklaması / Detaylar" />
                            </div>
                          ) : (
                            <div>
                              <div className="font-semibold text-slate-800 text-base mb-1.5">{p.name}</div>
                              <div className="flex flex-wrap gap-2 mb-2">
                                <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs px-2.5 py-0.5 rounded-full font-medium">{p.price} TL</span>
                                {p.brand && <span className="bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs px-2.5 py-0.5 rounded-full">{p.brand}</span>}
                                {p.quantity !== null && <span className="bg-slate-100 text-slate-700 border border-slate-200 text-xs px-2.5 py-0.5 rounded-full">Stok: {p.quantity}</span>}
                                {p.barcode && <span className="bg-orange-50 text-orange-700 border border-orange-200 text-xs px-2.5 py-0.5 rounded-full">Barkod: {p.barcode}</span>}
                              </div>
                              {/* EKSİK OLAN AÇIKLAMA ALANI GERİ GELDİ */}
                              {p.description && (
                                <div className="mt-2 p-3 bg-slate-50 border border-slate-100 rounded-lg max-h-24 overflow-y-auto custom-scrollbar">
                                  <div className="text-xs text-slate-600" dangerouslySetInnerHTML={{ __html: cleanHTML(p.description) }} />
                                </div>
                              )}
                            </div>
                          )}
                        </td>

                        {/* İŞLEM BUTONLARI */}
                        <td className="p-4 text-right align-top whitespace-nowrap">
                           {editingId === p.id ? (
                             <div className="flex flex-col gap-2 items-end">
                               <button onClick={saveProduct} className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-1.5 rounded-md text-sm font-medium transition shadow-sm w-24">Kaydet</button>
                               <button onClick={cancelEditOrAdd} className="bg-slate-200 hover:bg-slate-300 text-slate-700 px-4 py-1.5 rounded-md text-sm font-medium transition w-24">İptal</button>
                             </div>
                           ) : (
                             <div className="flex justify-end gap-3 items-center mt-2">
                               <button onClick={() => startEdit(p)} className="text-blue-600 hover:text-blue-800 transition text-sm font-medium border border-blue-200 bg-blue-50 px-3 py-1.5 rounded-lg">Düzenle</button>
                               <button onClick={() => handleDelete(p.id)} className="text-red-600 hover:text-red-800 transition text-sm font-medium border border-red-200 bg-red-50 px-3 py-1.5 rounded-lg">Sil</button>
                             </div>
                           )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            
            {/* SAYFALAMA ALT MENÜSÜ */}
            {!isLoading && filteredProducts.length > 0 && (
              <div className="flex flex-col md:flex-row justify-between items-center mt-6 gap-4 text-sm text-slate-600">
                <div><span className="font-medium text-slate-900">{filteredProducts.length}</span> üründen <span className="font-medium text-slate-900">{(currentPage - 1) * itemsPerPage + 1}</span> - <span className="font-medium text-slate-900">{Math.min(currentPage * itemsPerPage, filteredProducts.length)}</span> arası gösteriliyor</div>
                <div className="flex items-center gap-1">
                  <button onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))} disabled={currentPage === 1} className="p-2 rounded-md border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-50">Önceki</button>
                  <button onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))} disabled={currentPage === totalPages} className="p-2 rounded-md border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-50">Sonraki</button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* CHAT SIDEBAR (Değişmedi) */}
      <div className={`fixed top-0 right-0 h-full w-full md:w-[400px] bg-white shadow-2xl border-l border-slate-200 transform transition-transform duration-300 z-50 flex flex-col ${isPlaygroundOpen ? 'translate-x-0' : 'translate-x-full'}`}>
        <div className="p-4 bg-indigo-600 text-white flex justify-between items-center font-bold shadow-md">
          <span>Canlı Bot Testi</span>
          <button onClick={() => setIsPlaygroundOpen(false)} className="hover:bg-indigo-500 p-2 rounded-full transition">X</button>
        </div>
        <div className="flex-1 overflow-y-auto p-4 bg-slate-50 flex flex-col gap-4 custom-scrollbar">
          {chatHistory.map((msg, idx) => (
            <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`p-3 rounded-2xl max-w-[85%] ${msg.role === 'user' ? 'bg-indigo-600 text-white rounded-br-none shadow-sm' : 'bg-white border border-slate-200 text-slate-800 rounded-bl-none shadow-sm'}`}>
                {msg.role === 'user' ? <p className="text-sm">{msg.content}</p> : renderBotMessage(msg.content)}
              </div>
            </div>
          ))}
          {isChatLoading && (
            <div className="flex justify-start"><div className="bg-white border p-4 rounded-2xl rounded-bl-none shadow-sm flex gap-2"><div className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce"></div><div className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div><div className="w-2 h-2 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></div></div></div>
          )}
          <div ref={chatEndRef} />
        </div>
        <form onSubmit={handleSendMessage} className="p-4 bg-white border-t border-slate-100">
          <div className="relative">
            <input type="text" value={chatMessage} onChange={e => setChatMessage(e.target.value)} className="w-full pl-4 pr-12 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 text-sm outline-none" placeholder="Sorunuz..." disabled={isChatLoading}/>
            <button type="submit" disabled={isChatLoading || !chatMessage.trim()} className="absolute right-2 top-2 p-1.5 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition">Gönder</button>
          </div>
        </form>
      </div>

      <style dangerouslySetInnerHTML={{ __html: `
        .custom-scrollbar::-webkit-scrollbar { width: 6px; height: 6px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
      `}} />
    </div>
  );
}