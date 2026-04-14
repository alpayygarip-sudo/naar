import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import * as XLSX from 'xlsx';

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) return NextResponse.json({ error: 'Dosya bulunamadı' }, { status: 400 });

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const workbook = XLSX.read(buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const rows: any[] = XLSX.utils.sheet_to_json(sheet);

    if (rows.length === 0) return NextResponse.json({ error: 'Excel dosyası boş.' }, { status: 400 });

    let defaultStore = await prisma.store.findFirst();
    if (!defaultStore) {
      let defaultUser = await prisma.user.findFirst();
      if (!defaultUser) defaultUser = await prisma.user.create({ data: { email: 'admin@naarhali.com', name: 'Admin' }});
      defaultStore = await prisma.store.create({ data: { name: 'Naar Halı Merkez', userId: defaultUser.id } });
    }
    const storeId = defaultStore.id;

    let successCount = 0; // Yeni eklenenler
    let updateCount = 0;  // Değişiklik algılanıp güncellenenler
    let skipCount = 0;    // Hiçbir değişikliği olmayan (atlananlar)

    for (const row of rows) {
      const name = row['UrunAdi'];
      if (!name) continue;

      // Verileri formatla
      const price = row['site_fiyati'] ? parseFloat(row['site_fiyati']) : 0;
      const description = row['UrunAciklamasi'] ? String(row['UrunAciklamasi']) : '';
      const productCode = row['Urun-Kodu'] ? String(row['Urun-Kodu']) : '';
      const mainProductCode = row['Ana Ürün Kodu'] ? String(row['Ana Ürün Kodu']) : '';
      const barcode = row['Barcode'] ? String(row['Barcode']) : '';
      const quantity = row['Ürün Adedi'] ? parseInt(row['Ürün Adedi']) : 0;
      const brand = row['Marka'] ? String(row['Marka']) : '';

      const rawImages = [row['ImageURL1'], row['ImageURL2'], row['ImageURL3'], row['ImageURL4']];
      const validImages = rawImages
        .filter((url) => url && typeof url === 'string' && url.trim() !== '')
        .map((url) => ({ url: url.trim() }));

      // 1. ÜRÜNÜ ARAMA (Öncelik Ürün Kodu, o yoksa Barkod)
      let existingProduct = null;
      if (productCode) {
        existingProduct = await prisma.product.findFirst({
          where: { productCode: productCode, storeId: storeId }
        });
      } else if (barcode) {
        existingProduct = await prisma.product.findFirst({
          where: { barcode: barcode, storeId: storeId }
        });
      }

      if (existingProduct) {
        // 2. ÜRÜN VARSA DEĞİŞİKLİK KONTROLÜ YAP
        const isChanged = 
          existingProduct.name !== String(name) ||
          existingProduct.price !== price ||
          existingProduct.quantity !== quantity ||
          existingProduct.description !== description ||
          existingProduct.brand !== brand ||
          existingProduct.barcode !== barcode;

        if (isChanged) {
          // Değişiklik varsa ürünü güncelle (ve eski resimleri silip yenilerini ekle)
          await prisma.product.update({
            where: { id: existingProduct.id },
            data: {
              name: String(name),
              price: price,
              description: description,
              mainProductCode: mainProductCode,
              barcode: barcode,
              quantity: quantity,
              brand: brand,
              // Eğer veritabanında 'needsSync' diye bir alan oluşturduysan buradaki yorumu kaldır:
              // needsSync: true, 
              images: {
                deleteMany: {}, // Eski görselleri temizle
                create: validImages // Yenilerini ekle
              }
            }
          });
          updateCount++;
        } else {
          // Hiçbir değişiklik yok, veritabanını yorma
          skipCount++;
        }
      } else {
        // 3. ÜRÜN HİÇ YOKSA YENİ OLUŞTUR
        await prisma.product.create({
          data: {
            name: String(name),
            price: price,
            description: description,
            productCode: productCode,
            mainProductCode: mainProductCode,
            barcode: barcode,
            quantity: quantity,
            brand: brand,
            storeId: storeId,
            // Eğer veritabanında 'needsSync' diye bir alan oluşturduysan buradaki yorumu kaldır:
            // needsSync: true,
            images: { create: validImages }
          }
        });
        successCount++;
      }
    }

    // Kullanıcıya detaylı sonuç mesajı döndür
    const finalMessage = `İşlem tamamlandı: ${successCount} yeni eklendi, ${updateCount} güncellendi, ${skipCount} değişmeyen ürün atlandı.`;
    
    if (successCount === 0 && updateCount === 0 && skipCount === 0) {
        return NextResponse.json({ error: 'Excel okundu ama işlenecek geçerli veri bulunamadı.' }, { status: 400 });
    }

    return NextResponse.json({ message: finalMessage });
  } catch (error: any) {
    return NextResponse.json({ error: `Hata: ${error.message}` }, { status: 500 });
  }
}