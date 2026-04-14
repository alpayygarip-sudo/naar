import { PrismaClient } from '@prisma/client';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// ESM (Modern Node.js) için __dirname alternatifi
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const prisma = new PrismaClient();

async function main() {
  // 1. JSON dosyasını oku (Path artık güvenli)
  const filePath = path.join(__dirname, '../convertcsv.json');
  
  if (!fs.existsSync(filePath)) {
    console.error("HATA: convertcsv.json dosyası bulunamadı! Yol:", filePath);
    return;
  }

  const rawData = fs.readFileSync(filePath, 'utf-8');
  const jsonData = JSON.parse(rawData);

  console.log('Veritabanı kontrol ediliyor...');

  // Mağaza ve Kullanıcı kontrolü
  let store = await prisma.store.findFirst();
  
  if (!store) {
    const user = await prisma.user.upsert({
      where: { email: 'admin@test.com' },
      update: {},
      create: { email: 'admin@test.com', name: 'Admin' }
    });

    store = await prisma.store.create({
      data: {
        name: 'Ana Mağaza',
        userId: user.id
      }
    });
  }

  console.log(`${jsonData.length - 1} adet ürün aktarılıyor...`);

  for (let i = 1; i < jsonData.length; i++) {
    const item = jsonData[i];

    try {
      await prisma.product.create({
        data: {
          name: item.C || "İsimsiz Ürün",
          description: item.H || "",
          price: item.G ? parseFloat(item.G.replace(',', '.')) : 0,
          productCode: item.A,
          mainProductCode: item.B,
          barcode: item.D,
          quantity: item.E ? parseInt(item.E) : 0,
          brand: item.F,
          storeId: store.id,
          images: {
            create: item.I ? [
              { url: item.I },
              ...(item.J ? [{ url: item.J }] : []),
              ...(item.K ? [{ url: item.K }] : []),
            ] : []
          }
        }
      });
    } catch (error) {
      console.error(`Hata: ${item.C} eklenemedi.`);
    }
  }

  console.log('Aktarım başarıyla tamamlandı!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });