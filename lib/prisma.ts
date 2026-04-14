import { PrismaClient } from '@prisma/client';

// Next.js Hot-Reload sırasında veritabanı bağlantılarını tüketmemesi için Singleton mimarisi
const prismaClientSingleton = () => {
  // Prisma 7.x'in zorunlu tuttuğu "non-empty Options" (dolu ayar) kuralını burada sağlıyoruz
  return new PrismaClient({
    errorFormat: 'pretty', // Hataları terminalde daha okunaklı formatlar
    log: ['error', 'warn'], // Sadece önemli uyarıları ve hataları terminale basar
  });
};

declare global {
  // Global alanda prisma örneğinin tipini güvenli bir şekilde belirliyoruz
  var prismaGlobal: undefined | ReturnType<typeof prismaClientSingleton>;
}

// Sistemde zaten açık bir bağlantı varsa onu kullan, yoksa yenisini yarat
export const prisma = globalThis.prismaGlobal ?? prismaClientSingleton();

// Geliştirme ortamındaysak, oluşturulan bağlantıyı global objeye kaydet ki sürekli yeni bağlantı açılmasın
if (process.env.NODE_ENV !== 'production') globalThis.prismaGlobal = prisma;