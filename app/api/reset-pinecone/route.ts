import { NextResponse } from 'next/server';
import { Pinecone } from '@pinecone-database/pinecone';

export async function POST(request: Request) {
  try {
    // Pinecone'a bağlanıyoruz
    const pc = new Pinecone({
      apiKey: process.env.PINECONE_API_KEY || '',
    });

    // ÖNEMLİ: Kendi Pinecone Index adını buraya yaz!
    // Örneğin panelde adı 'naar-hali' ise burayı pc.index('naar-hali') yap.
    const index = pc.index('naar-hali'); 

    // Index'in içindeki tüm verileri sil komutu
    await index.deleteAll();

    return NextResponse.json({ message: "Pinecone başarıyla sıfırlandı! Artık kayıt sayısı 0." });
  } catch (error: any) {
    console.error("Pinecone Silme Hatası:", error);
    return NextResponse.json({ error: "Sıfırlama işlemi başarısız oldu." }, { status: 500 });
  }
}