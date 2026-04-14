import { NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { prisma } from '@/lib/prisma'; 

// --- GÜVENLİK 1: Bellek İçi Hız Sınırlandırıcısı (Rate Limiter) ---
const rateLimit = new Map();

export async function POST(request: Request) {
  try {
    // --- GÜVENLİK 2: IP Tespiti ve Spam Kontrolü ---
    const ip = request.headers.get('x-forwarded-for') || 'bilinmeyen-ip';
    const now = Date.now();
    const windowMs = 60000; // 1 Dakika
    const maxRequests = 5; // Dakikada maksimum 5 soru

    if (rateLimit.has(ip)) {
      const userStats = rateLimit.get(ip);
      if (now - userStats.startTime < windowMs) {
        if (userStats.count >= maxRequests) {
          return NextResponse.json({ reply: "Çok hızlı soru soruyorsunuz. Lütfen 1 dakika bekleyip tekrar deneyin." });
        }
        userStats.count++;
      } else {
        rateLimit.set(ip, { count: 1, startTime: now });
      }
    } else {
      rateLimit.set(ip, { count: 1, startTime: now });
    }
    // --- GÜVENLİK SONU ---

    const apiKey = (process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GEMINI_API_KEY || '').trim(); 
    if (!apiKey) return NextResponse.json({ reply: "Sistem hatası: API Anahtarı eksik." });

    const genAI = new GoogleGenerativeAI(apiKey);
    
    const body = await request.json();
    const userMessage = body.message || '';
    const history = body.history || []; 

    const searchWords = userMessage
      .toLowerCase()
      .split(/\s+/)
      .filter((w: string) => w.length > 3 && !['halı', 'bana', 'göster', 'istiyorum', 'öner', 'nasıl'].includes(w));
    
    let products: any[] = []; 
    
    if (searchWords.length > 0) {
      products = await prisma.product.findMany({
        where: {
          OR: searchWords.flatMap((word: string) => [
            { name: { contains: word } },
            { description: { contains: word } },
            { brand: { contains: word } }
          ])
        },
        take: 6,
        include: { images: true }
      });
    }

    if (products.length === 0) {
      products = await prisma.product.findMany({ 
        take: 4, 
        include: { images: true },
        orderBy: { id: 'desc' }
      });
    }

    const processedProductsContext = products.map((p: any) => {
        const imageUrl = p.images && p.images.length > 0 ? p.images[0].url : 'https://via.placeholder.com/400x300?text=Gorsel+Yok';
        return `Katalog Ürünü Kod: [[PREMIUM_CARD:${p.id}|${p.name}|${p.price || 0}|${imageUrl}|#|${p.brand || 'Naar'}|${p.quantity > 0 ? 'Var' : 'Yok'}]]`;
    }).join('\n');

    const systemInstruction = `
      Sen "Naar Halı" uzman satış ve iç mimari asistanısın. Müşteriye halı satarken aynı zamanda iç mimari fikirleri vererek onu heyecanlandırırsın.
      
      GÖREVİN VE YARATICI KURALLARIN:
      1. KİMLİK: Asla bir yapay zeka olduğunu vurgulama, kendini Naar Halı'nın dijital satış danışmanı olarak tanıt.
      2. MÜKEMMEL SUNUM: Sana iletilen "Katalog Verisi" listesindeki ürün KODLARINI ASLA DEĞİŞTİRME, aynen kopyala ve cevabının içine yerleştir.
      3. İNTERAKTİF YÖNLENDİRME: Müşteri kararsızsa metninin sonuna mutlaka şu buton kodlarını ekle:
         - "Oda seçin: [[ROOM_PICKER]]"
         - "Renk seçin: [[COLOR_PICKER]]"
      4. STOK DURUMU: Ürün kodunda '|Yok]]' yazıyorsa, "Bu modelimiz çok popüler, şu an stokta yok ama depomuzdan hemen getirtebiliriz" de.
      5. SIFIR GEREKSİZ LAF: Asla uzun paragraflar yazma, iç mimari tavsiyeler verme. En fazla 1 veya 2 kısa cümle kur. Doğrudan konuya gir.
      6. MÜŞTERİYİ BOĞMA: "Size şu ürünleri buldum:" gibi tek bir giriş cümlesi kur ve ardından sadece sana verilen "Katalog Verisi"ndeki ürün kodlarını yapıştır. 
      7. KARTLARI BOZMA: Sana verilen [[PREMIUM_CARD...]] kodlarına asla müdahale etme, arayüz bunları zaten 'Sepete Ekle' butonlu şık kartlara dönüştürüyor.
      8. GEREKSİZ İNTERAKTİF BUTON KULLANMA: Müşteri açıkça renk sormuyorsa veya tamamen ne istediğini bilmiyorsa [[ROOM_PICKER]] veya [[COLOR_PICKER]] butonlarını gereksiz yere ekleme.
    `;

    // --- GÜVENLİK 3: Maliyet Kesici (Token Limitleri) ---
    const chatModel = genAI.getGenerativeModel({ 
        model: 'gemini-2.5-flash',
        systemInstruction: systemInstruction,
        generationConfig: {
            maxOutputTokens: 250, // Bot destan yazamaz, token tüketimi kilitlendi.
            temperature: 0.4, // Halüsinasyonu engellemek için yaratıcılığı kıstım, daha net cevap verecek.
        }
    }); 

    let formattedHistory = history.map((msg: any) => ({
        role: msg.role === 'bot' ? 'model' : 'user',
        parts: [{ text: msg.content }]
    }));

    if (formattedHistory.length > 0 && formattedHistory[0].role === 'model') {
        formattedHistory.shift(); 
    }

    const chat = chatModel.startChat({ history: formattedHistory });

    const prompt = `
      GÜNCEL KATALOG VERİSİ (Sadece bu ürünleri müşteriye sun):
      ${processedProductsContext || "Katalogda eşleşen ürün bulunamadı."}

      Müşterinin Son Mesajı: ${userMessage}
    `;

    const result = await chat.sendMessage(prompt);
    return NextResponse.json({ reply: result.response.text() });

  } catch (error: any) {
    console.error("Chat API Hatası:", error);
    return NextResponse.json({ reply: "Ufak bir bağlantı sorunu oldu, size daha hızlı yardımcı olabilmem için WhatsApp'tan devam edebiliriz. [[WA:905000000000]]" });
  }
}