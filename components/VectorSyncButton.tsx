"use client";

import { useState } from "react";

export default function VectorSyncButton() {
  const [isSyncing, setIsSyncing] = useState(false);
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("Sistemi Pinecone ile senkronize etmek için butona tıklayın.");

  const startSync = async () => {
    // Güvenlik: Zaten çalışıyorsa tekrar basılmasını engelle
    if (isSyncing) return; 

    const confirmed = confirm("Tüm ürünlerin yapay zeka senkronizasyonu başlatılacak. Bu işlem ürün sayısına göre birkaç dakika sürebilir. Onaylıyor musunuz?");
    if (!confirmed) return;

    setIsSyncing(true);
    setProgress(0);
    setMessage("Senkronizasyon başlatılıyor, lütfen bekleyin...");
    
    let currentSkip = 0;
    let isFinished = false;

    while (!isFinished) {
      try {
        // API'mize sıradaki paketi getirmesi için istek atıyoruz
        const res = await fetch(`/api/sync-vectors?skip=${currentSkip}`);
        const data = await res.json();

        // Eğer sunucuda (Pinecone, Gemini vs.) hata çıkarsa işlemi durdur
        if (!res.ok) {
          throw new Error(data.error || "Bilinmeyen bir hata oluştu.");
        }

        setMessage(data.bilgi);

        // İşlem bittiyse döngüyü sonlandır
        if (data.durum === "TÜM İŞLEMLER BİTTİ 🎉") {
          isFinished = true;
          setProgress(100);
          setIsSyncing(false);
          alert("Tebrikler! Tüm ürünler başarıyla Pinecone'a aktarıldı.");
        } else if (data.kalan_urun !== undefined) {
          // Henüz bitmediyse, yüzde (progress) hesapla ve sıradaki partiye geç
          currentSkip += 100; 
          const totalProducts = currentSkip + data.kalan_urun;
          const percent = Math.floor((currentSkip / totalProducts) * 100);
          setProgress(percent);
        } else {
          // Güvenlik için, beklenen veri gelmezse yine de adımı artır
          currentSkip += 100;
        }

      } catch (error: any) {
        console.error(error);
        setMessage(`❌ HATA: ${error.message}`);
        setIsSyncing(false);
        break; // Hata alırsak döngüyü kır
      }
    }
  };

  return (
    <div className="p-6 bg-white rounded-lg shadow-md border border-gray-200 mt-6 max-w-2xl">
      <h3 className="text-xl font-bold mb-2">🤖 Yapay Zeka (Vektör) Senkronizasyonu</h3>
      <p className="text-gray-600 mb-6 text-sm">
        Veritabanınızdaki yeni veya güncellenmiş ürünleri Pinecone Vektör veritabanına aktarır. 
        Akıllı arama motorunun düzgün çalışması için ürün ekledikçe bu işlemi yapmalısınız.
      </p>

      {/* İlerleme Çubuğu (Progress Bar) */}
      <div className="w-full bg-gray-200 rounded-full h-4 mb-4">
        <div 
          className="bg-blue-600 h-4 rounded-full transition-all duration-500 ease-in-out" 
          style={{ width: `${progress}%` }}
        ></div>
      </div>

      <div className="flex items-center justify-between">
        <span className="text-sm font-medium text-gray-700">
          {message} {isSyncing && <span className="animate-pulse">⏳</span>}
        </span>
        <span className="text-sm font-bold text-blue-600">
          % {progress}
        </span>
      </div>

      <button
        onClick={startSync}
        disabled={isSyncing}
        className={`mt-6 px-6 py-2 rounded-md text-white font-semibold transition-colors
          ${isSyncing ? "bg-gray-400 cursor-not-allowed" : "bg-blue-600 hover:bg-blue-700"}`}
      >
        {isSyncing ? "İşleniyor..." : "Senkronizasyonu Başlat"}
      </button>
    </div>
  );
}