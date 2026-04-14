"use server";

import { Pinecone } from '@pinecone-database/pinecone';
import { prisma } from '@/lib/prisma';
import { GoogleGenerativeAI } from '@google/generative-ai';

// =================================================================
// 1. YAPAY ZEKA VE VEKTÖR ARAMA (Mevcut Sistem)
// =================================================================
export async function searchProducts(message: string) {
  try {
    const apiKey = (process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GEMINI_API_KEY || '').trim();
    const pineconeApiKey = process.env.PINECONE_API_KEY || '';
    const pineconeIndexName = process.env.PINECONE_INDEX || '';

    if (!apiKey || !pineconeApiKey) {
      console.error("API veya Pinecone anahtarları eksik!");
      return [];
    }

    const modelsRes = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`);
    const modelsData = await modelsRes.json();
    
    const availableEmbeddingModels = modelsData.models
        ?.filter((m: any) => m.supportedGenerationMethods?.includes("embedContent"))
        ?.map((m: any) => m.name.replace("models/", "")) || [];

    if (availableEmbeddingModels.length === 0) return [];

    const selectedModelName = availableEmbeddingModels[0]; 
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: selectedModelName });

    const embedResult = await model.embedContent(message);
    const vector = embedResult.embedding.values;

    if (!vector) return [];

    const pc = new Pinecone({ apiKey: pineconeApiKey });
    const index = pc.index(pineconeIndexName);
    
    const queryResponse = await index.query({
      vector: vector,
      topK: 5,
      includeMetadata: true
    });

    const matchedIds = queryResponse.matches
      ?.filter(match => (match.score || 0) > 0.50)
      ?.map(match => match.id) || [];

    if (matchedIds.length === 0) return [];

    const products = await prisma.product.findMany({
      where: { id: { in: matchedIds } },
    });

    return products;

  } catch (error) {
    console.error("Sistem Vektör Arama Hatası:", error);
    return [];
  }
}

// =================================================================
// 2. IDEASOFT ENTEGRASYON KÖPRÜSÜ (SaaS Uyumlu Yeni Sistem)
// =================================================================
export async function syncIdeaSoftToPrisma(storeId: string) {
  try {
    const ideasoftDomain = process.env.IDEASOFT_DOMAIN; 
    const ideasoftToken = process.env.IDEASOFT_API_TOKEN; 

    if (!ideasoftDomain || !ideasoftToken) {
      return { success: false, message: "IdeaSoft API bilgileri eksik." };
    }

    const response = await fetch(`https://${ideasoftDomain}/api/products`, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${ideasoftToken}`,
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) throw new Error("IdeaSoft API'ye ulaşılamadı.");
    const productsData = await response.json();

    let syncedCount = 0;
    for (const item of productsData) {
      await prisma.product.upsert({
        where: { id: String(item.id) },
        update: {
          name: item.name,
          price: item.price || 0,
          quantity: item.stockAmount || 0,
          brand: item.brand?.name || 'Belirtilmemiş',
          description: item.details || ''
        },
        create: {
          id: String(item.id),
          name: item.name,
          price: item.price || 0,
          quantity: item.stockAmount || 0,
          brand: item.brand?.name || 'Belirtilmemiş',
          description: item.details || '',
          storeId: storeId 
        }
      });
      syncedCount++;
    }
    
    return { success: true, count: syncedCount, message: "IdeaSoft verileri başarıyla senkronize edildi." };

  } catch (error) {
    console.error("IdeaSoft Senkronizasyon Hatası:", error);
    return { success: false, message: "Senkronizasyon çöktü." };
  }
}