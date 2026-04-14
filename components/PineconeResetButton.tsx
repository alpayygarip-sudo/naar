'use client'; 

import { useState } from 'react';

export default function PineconeResetButton() {
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState('');

  const handleReset = async () => {
    const confirmed = window.confirm(
      "DIKKAT: Pinecone'daki tüm kayıtlar kalıcı olarak silinecek. Onaylıyor musunuz?"
    );
    
    if (!confirmed) return;

    setIsLoading(true);
    setMessage('');

    try {
      const response = await fetch('/api/reset-pinecone', { method: 'POST' });
      const data = await response.json();

      if (response.ok) {
        setMessage(`✅ ${data.message}`);
      } else {
        setMessage(`❌ Hata: ${data.error}`);
      }
    } catch (error) {
      setMessage('❌ Sunucuyla iletişim kurulamadı.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-start gap-1.5">
      <div className="flex items-center gap-3">
        <button
          onClick={handleReset}
          disabled={isLoading}
          className={`px-3 py-1.5 text-xs font-medium border rounded-md transition-all flex items-center gap-1.5 ${
            isLoading 
              ? 'bg-slate-50 text-slate-400 border-slate-200 cursor-not-allowed' 
              : 'text-red-500 border-red-100 hover:bg-red-50 hover:border-red-200 hover:text-red-600'
          }`}
        >
          {/* Çöp Kutusu İkonu */}
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
          {isLoading ? 'Siliniyor...' : 'Hafızayı Sıfırla'}
        </button>

        {message && (
          <span className={`text-xs font-medium ${message.includes('✅') ? 'text-green-600' : 'text-red-600'}`}>
            {message}
          </span>
        )}
      </div>
      <p className="text-[11px] text-slate-400 ml-1">
        * Sadece veritabanı şiştiğinde veya mükerrer kayıtlarda kullanın.
      </p>
    </div>
  );
}