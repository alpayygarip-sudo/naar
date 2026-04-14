import { NextResponse } from 'next/server';
import { Pinecone } from '@pinecone-database/pinecone';
import { prisma } from '@/lib/prisma'; 
import { GoogleGenerativeAI } from '@google/generative-ai';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// Akıllı bekleme fonksiyonumuz
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    // Sunucu zaman aşımına uğramasın diye her partide 50 ürün alıyoruz (Artık daha hızlı dönecek)
    const take = parseInt(searchParams.get('take') || '50');

    const apiKey = (process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GEMINI_API_KEY || '').trim();
    const pineconeApiKey = (process.env.PINECONE_API_KEY || '').trim();
    const pineconeIndexName = (process.env.PINECONE_INDEX || '').trim();

    if (!apiKey || !pineconeApiKey || !pineconeIndexName) {
      return NextResponse.json({ error: "API anahtarları eksik." }, { status: 500 });
    }

    const modelsRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`);
    const modelsData = await modelsRes.json();
    
    const availableEmbeddingModels = modelsData.models
        ?.filter((m: any) => m.supportedGenerationMethods?.includes("embedContent"))
        ?.map((m: any) => m.name.replace("models/", "")) || [];

    if (availableEmbeddingModels.length === 0) {
        return NextResponse.json({ error: "Aktif embedding modeli bulunamadı!" }, { status: 500 });
    }
    const selectedModelName = availableEmbeddingModels[0];

    const products = await prisma.product.findMany({
      where: { needsSync: true },
      take: take,
      orderBy: { id: 'asc' }
    });

    const totalPendingProducts = await prisma.product.count({
      where: { needsSync: true }
    });

    if (!products || products.length === 0) {
      return NextResponse.json({ 
          durum: "TÜM İŞLEMLER BİTTİ 🎉",
          message: "Tüm ürünler zaten güncel!" 
      });
    }

    const pc = new Pinecone({ apiKey: pineconeApiKey });
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: selectedModelName });

    const recordsToUpsert: any[] = [];
    const processedProductIds: string[] = [];
    
    console.log(`\n⚡ ${products.length} ürün işleniyor... (Kalan: ${totalPendingProducts})`);

    for (const product of products) {
      if (!product.id) continue;

      const cleanDescription = product.description ? product.description.replace(/<[^>]*>?/gm, ' ') : 'Belirtilmemiş';
      const textToEmbed = `
        Ürün Adı: ${product.name}
        Marka: ${product.brand || 'Belirtilmemiş'}
        Kategori: Halı
        Fiyat: ${product.price} TL
        Stok: ${product.quantity && product.quantity > 0 ? product.quantity + ' adet stokta' : 'Stokta yok'}
        Ürün Kodu: ${product.productCode || 'Belirtilmemiş'}
        Ana Kod: ${product.mainProductCode || 'Belirtilmemiş'}
        Barkod: ${product.barcode || 'Belirtilmemiş'}
        Açıklama: ${cleanDescription}
      `.replace(/\s+/g, ' ').trim(); 

      // HATA TOLERANS SİSTEMİ (Rate Limit Koruyucu)
      let retries = 3;
      while (retries > 0) {
        try {
          const result = await model.embedContent(textToEmbed);
          const embeddingValues = result.embedding?.values || result.embedding;

          let finalValues: number[] = [];
          if (Array.isArray(embeddingValues)) {
              finalValues = embeddingValues.map(v => Number(v));
          } else if (embeddingValues) {
              finalValues = Array.from(embeddingValues as any).map(v => Number(v));
          }
          finalValues = finalValues.slice(0, 768);

          if (finalValues.length > 0 && !finalValues.some(v => isNaN(v))) {
              recordsToUpsert.push({
                  id: String(product.id).trim(),
                  values: finalValues,
                  metadata: {
                      name: product.name ? String(product.name).substring(0, 200) : "İsimsiz",
                      price: Number(product.price) || 0,
                      brand: product.brand ? String(product.brand).substring(0, 50) : "",
                      inStock: product.quantity ? product.quantity > 0 : false
                  }
              });
              processedProductIds.push(product.id);
          }
          
          // SABİT 1 SANİYE YERİNE SADECE 200ms BEKLİYORUZ (5 KAT HIZLI)
          await delay(200); 
          break; // Başarılıysa döngüden (while) çık, sonraki ürüne geç

        } catch (err: any) {
          if (err.message?.includes('429') || err.status === 429) {
            console.warn(`[API LİMİTİ] Biraz yavaşlıyoruz... (Kalan deneme: ${retries - 1})`);
            await delay(3000); // Çok hızlı gittiysek 3 saniye durakla
            retries--;
          } else {
            console.error(`[UYARI] Ürün ID (${product.id}) atlandı:`, err.message);
            break; // Başka bir hataysa döngüden çık
          }
        }
      }
    }

    if (recordsToUpsert.length === 0) {
        return NextResponse.json({ error: "Geçerli hiçbir vektör oluşturulamadı." }, { status: 500 });
    }

    try {
        const indexInfo = await pc.describeIndex(pineconeIndexName);
        const hostUrl = indexInfo.host;

        if (!hostUrl) throw new Error("Pinecone Host adresi bulunamadı!");

        const upsertResponse = await fetch(`https://${hostUrl}/vectors/upsert`, {
            method: 'POST',
            headers: { 'Api-Key': pineconeApiKey, 'Content-Type': 'application/json' },
            body: JSON.stringify({ vectors: recordsToUpsert })
        });

        if (!upsertResponse.ok) throw new Error(await upsertResponse.text());
        
        if (processedProductIds.length > 0) {
            await prisma.product.updateMany({
                where: { id: { in: processedProductIds } },
                data: { needsSync: false }
            });
        }

    } catch (upsertError: any) {
        return NextResponse.json({ error: `Pinecone Hatası: ${upsertError.message}` }, { status: 500 });
    }

    const remainingPending = totalPendingProducts - processedProductIds.length;

    if (remainingPending > 0) {
        return NextResponse.json({ 
            durum: "DEVAM EDİYOR...",
            kalan_urun: remainingPending,
            islenen: processedProductIds.length
        }, { status: 200 });
    } else {
        return NextResponse.json({ 
            durum: "TÜM İŞLEMLER BİTTİ 🎉" 
        }, { status: 200 });
    }

  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Sunucu hatası" }, { status: 500 });
  }
}