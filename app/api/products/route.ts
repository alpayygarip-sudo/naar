import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

// 1. Ürünleri ve Görsellerini Getir
export async function GET() {
  try {
    const products = await prisma.product.findMany({
      include: { images: true },
      orderBy: { createdAt: 'desc' }
    });
    return NextResponse.json(products);
  } catch (error) {
    console.error("Ürün çekme hatası:", error);
    return NextResponse.json({ error: "Ürünler getirilemedi." }, { status: 500 });
  }
}

// 2. Ürün Güncelleme
export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const { id, name, price, description, productCode, mainProductCode, barcode, quantity, brand, images } = body;

    await prisma.productImage.deleteMany({ 
      where: { productId: id }
    });

    const updated = await prisma.product.update({
      where: { id },
      data: {
        name,
        price: parseFloat(price) || 0,
        description: description || '',
        productCode: productCode || '',
        mainProductCode: mainProductCode || '',
        barcode: barcode || '',
        quantity: parseInt(quantity) || 0,
        brand: brand || '',
        
        // --- İŞTE SİHİRLİ SATIR BURASI ---
        needsSync: true, 
        // ---------------------------------

        images: {
          create: images?.map((img: any) => ({ url: img.url })) || []
        }
      },
      include: { images: true }
    });

    return NextResponse.json(updated);
  } catch (error) {
    return NextResponse.json({ error: "Ürün güncellenemedi." }, { status: 500 });
  }
}

// 3. Ürün(leri) Silme İşlemi
export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (id === 'all') {
      await prisma.productImage.deleteMany();
      await prisma.product.deleteMany();
      return NextResponse.json({ message: "Tüm ürünler ve görselleri silindi." });
    }

    if (id) {
      await prisma.product.delete({
        where: { id }
      });
      return NextResponse.json({ message: "Ürün başarıyla silindi." });
    }

    return NextResponse.json({ error: "Silinecek ürün ID'si eksik." }, { status: 400 });
  } catch (error) {
    console.error("Silme hatası:", error);
    return NextResponse.json({ error: "Silme işlemi başarısız oldu." }, { status: 500 });
  }
}