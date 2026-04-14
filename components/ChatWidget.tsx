'use client';

import { useState, useRef, useEffect, ReactNode } from 'react';

export default function ChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [chatHistory, setChatHistory] = useState<{role: 'user' | 'ai', content: string}[]>([
    { role: 'ai', content: 'Naar Halı Canlı Destek sistemine hoş geldiniz. Size nasıl yardımcı olabilirim?' }
  ]);
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory, isLoading]);

  const handleSendMessage = async (customMsg?: string) => {
    const textToSend = customMsg || message;
    if (!textToSend.trim()) return;
    
    setMessage('');
    // Geçmişi kopyalıyoruz (API'ye göndermek için)
    const currentHistory = [...chatHistory];
    
    setChatHistory(prev => [...prev, { role: 'user', content: textToSend }]);
    setIsLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          message: textToSend,
          // YENİLİK: Sohbet geçmişini API'ye gönderiyoruz!
          history: currentHistory.map(msg => ({
            role: msg.role === 'ai' ? 'bot' : 'user',
            content: msg.content
          }))
        }),
      });
      const data = await res.json();
      setChatHistory(prev => [...prev, { role: 'ai', content: data.reply }]);
    } catch (error) {
      setChatHistory(prev => [...prev, { role: 'ai', content: 'Bağlantı hatası. Bize doğrudan ulaşabilirsiniz: [[WA:905000000000]]' }]);
    } finally {
      setIsLoading(false);
    }
  };

  const renderMessage = (text: string): ReactNode[] => {
    const parts = text.split(/(!\[.*?\]\(.*?\)|\*\*.*?\*\*|\[\[.*?\]\]|\[.*?\]\(.*?\)|\n)/g);
    
    return parts.map((part, index) => {
      if (!part) return null;
      
      const imgMatch = part.match(/^!\[(.*?)\]\((.*?)\)$/);
      if (imgMatch) return <img key={index} src={imgMatch[2]} alt={imgMatch[1]} className="w-full h-auto object-cover rounded-xl my-3 shadow-sm" />;
      
      const linkMatch = part.match(/^\[(.*?)\]\((.*?)\)$/);
      if (linkMatch && !part.startsWith('!')) {
        return <a key={index} href={linkMatch[2]} target="_blank" rel="noreferrer" className="text-blue-600 hover:text-blue-800 underline transition-colors">{linkMatch[1]}</a>;
      }
      
      const tagMatch = part.match(/^\[\[(.*?)(?::(.*))?\]\]$/);
      if (tagMatch) {
        const type = tagMatch[1];
        const data = tagMatch[2] || '';
        
        switch (type) {
          case 'PREMIUM_CARD':
            const [pId, pName, pPrice, pImg, pUrl, pBrand, pStock] = data.split('|');
            return (
              <div key={index} className="border border-slate-200 rounded-3xl overflow-hidden my-4 bg-white shadow-lg group hover:shadow-xl transition-all duration-300">
                {pImg && (
                  <div className="relative h-44 overflow-hidden bg-slate-50">
                    <img src={pImg} alt={pName} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                    <div className="absolute top-2 left-2 bg-white/70 backdrop-blur-sm text-slate-800 text-[10px] px-2 py-1 rounded-full font-bold uppercase tracking-wider">{pBrand}</div>
                    {pStock === 'Yok' && <div className="absolute top-2 right-2 bg-red-600 text-white text-[10px] px-2 py-1 rounded-full font-bold">Stokta Yok</div>}
                  </div>
                )}
                <div className="p-4 flex flex-col gap-3">
                  <a href={pUrl !== '#' ? pUrl : undefined} target="_blank" rel="noreferrer" className="font-bold text-sm text-slate-800 hover:text-blue-600 transition-colors line-clamp-2 leading-tight cursor-pointer">
                    {pName || 'İsimsiz Ürün'}
                  </a>
                  <div className="flex items-end justify-between gap-1">
                    <div className="text-emerald-600 font-black text-xl leading-none">{pPrice && pPrice !== '0' ? `${pPrice} TL` : 'Fiyat Sor'}</div>
                    <div className="text-[11px] text-slate-400 font-medium">KDV Dahil</div>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => handleSendMessage(`Şu ürünü almak istiyorum: ${pName} (Kod: ${pId})`)} className="flex-1 bg-slate-900 text-white py-2.5 rounded-xl text-xs font-bold hover:bg-slate-800 transition-colors flex items-center justify-center gap-1.5 shadow-md">
                      Talep Oluştur
                    </button>
                  </div>
                </div>
              </div>
            );

          case 'COLOR_PICKER':
            const colors = [
              { name: 'Kırmızı', hex: '#E11D48' },
              { name: 'Mavi', hex: '#2563EB' },
              { name: 'Gri', hex: '#4B5563' },
              { name: 'Krem', hex: '#FEF3C7' },
              { name: 'Siyah', hex: '#000000' }
            ];
            return (
              <div key={index} className="flex flex-wrap gap-3 my-3 p-3 bg-white rounded-2xl border border-slate-100 shadow-inner w-full justify-center">
                {colors.map(color => (
                  <button 
                    key={color.name} 
                    onClick={() => handleSendMessage(`Bana ${color.name} renk halı göster`)}
                    className="w-10 h-10 rounded-full border-2 border-white shadow-lg hover:scale-110 transition-transform flex items-center justify-center relative group" 
                    style={{ backgroundColor: color.hex, borderColor: color.hex === '#FFFFFF' ? '#e2e8f0' : '#FFFFFF' }}
                  >
                    <span className="absolute -bottom-7 bg-slate-800 text-white text-[10px] px-2 py-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">{color.name}</span>
                  </button>
                ))}
              </div>
            );

          case 'ROOM_PICKER':
            const rooms = [
              { name: 'Salon', icon: '🛋️' },
              { name: 'Yatak Odası', icon: '🛏️' },
              { name: 'Mutfak', icon: '🍳' },
              { name: 'Çocuk Odası', icon: '👶' }
            ];
            return (
              <div key={index} className="flex flex-wrap gap-2 my-3 justify-center">
                {rooms.map(room => (
                  <button 
                    key={room.name} 
                    onClick={() => handleSendMessage(`Bana ${room.name} halısı göster`)}
                    className="flex items-center gap-1.5 bg-slate-100 text-slate-700 px-4 py-2 rounded-full text-xs font-semibold hover:bg-slate-200 transition-colors shadow-inner"
                  >
                    <span>{room.icon}</span> {room.name}
                  </button>
                ))}
              </div>
            );

          case 'WA':
            return (
              <a key={index} href={`https://wa.me/${data}`} target="_blank" rel="noreferrer" className="flex items-center justify-center gap-2 w-full bg-emerald-500 hover:bg-emerald-600 text-white py-3 rounded-2xl my-2 text-sm font-bold transition-all shadow-md group">
                WhatsApp'tan Ulaşın
              </a>
            );
        }
      }
      
      if (part === '\n') return <br key={index} />;
      if (part.startsWith('**')) return <strong key={index} className="font-bold text-slate-900">{part.replace(/\*\*/g, '')}</strong>;
      return <span key={index} className="leading-relaxed">{part}</span>;
    });
  };

  return (
    <div className="fixed bottom-6 right-6 z-[100] flex flex-col items-end font-sans">
      
      {isOpen && (
        <div className="w-[420px] max-w-[calc(100vw-2rem)] bg-[#f8fafc] rounded-3xl shadow-2xl overflow-hidden flex flex-col h-[600px] max-h-[85vh] border border-slate-200 mb-4 transition-all duration-300 transform origin-bottom-right">
          
          <div className="bg-gradient-to-r from-slate-900 to-slate-800 p-4 text-white flex items-center justify-between shadow-md relative z-10">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center font-black border border-white/20 backdrop-blur-sm text-xl shadow-inner">
                NH
              </div>
              <div>
                <p className="font-bold text-base tracking-wide">Naar Halı Asistan</p>
                <p className="text-xs text-emerald-400 flex items-center gap-1.5 mt-0.5 font-medium">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_rgba(52,211,153,0.8)]"></span>
                  Çevrimiçi
                </p>
              </div>
            </div>
            <button onClick={() => setIsOpen(false)} className="w-8 h-8 flex items-center justify-center rounded-full bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white transition-all">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-6 bg-slate-50/50">
            {chatHistory.map((chat, i) => (
              <div key={i} className={`flex ${chat.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                {chat.role === 'ai' && (
                  <div className="w-8 h-8 rounded-full bg-slate-200 border border-slate-300 flex items-center justify-center text-xs font-bold text-slate-500 mr-2 flex-shrink-0 mt-1 shadow-inner">AI</div>
                )}
                <div className={`max-w-[85%] p-4 rounded-2xl text-[14px] shadow-md ${
                  chat.role === 'user' 
                    ? 'bg-slate-900 text-white rounded-tr-sm' 
                    : 'bg-white border border-slate-100 text-slate-800 rounded-tl-sm'
                }`}>
                  {chat.role === 'ai' ? renderMessage(chat.content) : chat.content}
                </div>
              </div>
            ))}
            
            {isLoading && (
              <div className="flex justify-start">
                 <div className="w-8 h-8 rounded-full bg-slate-200 border border-slate-300 flex items-center justify-center text-xs font-bold text-slate-500 mr-2 flex-shrink-0 shadow-inner">AI</div>
                 <div className="bg-white border border-slate-100 p-4 rounded-2xl rounded-tl-sm shadow-sm flex items-center gap-1.5 h-[52px]">
                  <span className="w-2.5 h-2.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
                  <span className="w-2.5 h-2.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                  <span className="w-2.5 h-2.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
                </div>
              </div>
            )}
            <div ref={messagesEndRef} className="h-2" />
          </div>

          <div className="p-4 bg-white border-t border-slate-200 shadow-[0_-10px_15px_-3px_rgba(0,0,0,0.02)] relative z-10">
            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 p-1.5 rounded-2xl focus-within:border-slate-400 focus-within:ring-2 focus-within:ring-slate-100 transition-all">
              <input 
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                placeholder="Örn: Salonum için halı arıyorum..." 
                className="flex-1 bg-transparent px-4 py-3 text-[14px] text-slate-700 outline-none placeholder-slate-400" 
              />
              <button 
                onClick={() => handleSendMessage()} 
                disabled={isLoading || !message.trim()} 
                className="w-12 h-12 bg-slate-900 text-white rounded-xl flex items-center justify-center hover:bg-slate-800 transition-all shadow-md disabled:opacity-50 disabled:cursor-not-allowed group"
              >
                <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 transform -rotate-45 group-hover:scale-110 transition-transform group-disabled:scale-100" viewBox="0 0 20 20" fill="currentColor">
                  <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}

      {!isOpen && (
        <button 
          onClick={() => setIsOpen(true)}
          className="relative w-16 h-16 bg-slate-900 rounded-full shadow-2xl flex items-center justify-center text-white hover:scale-110 transition-transform duration-300 group"
        >
          <div className="absolute inset-0 bg-slate-900 rounded-full animate-ping opacity-20"></div>
          <div className="absolute top-0 right-0 w-4 h-4 bg-emerald-500 rounded-full border-2 border-white shadow-sm z-10 animate-pulse"></div>
          
          <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 relative z-10 group-hover:-rotate-12 transition-transform duration-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
          </svg>
        </button>
      )}
    </div>
  );
}