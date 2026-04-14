// app/api/sync-vectors/status/route.ts
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    // Sadece senkronizasyon bekleyenleri say
    const count = await prisma.product.count({
      where: { needsSync: true }
    });

  const preview = await prisma.product.findMany({
      where: { needsSync: true },
      select: { id: true, name: true, createdAt: true }, // updatedAt yerine createdAt yazdık
      orderBy: { createdAt: 'desc' }, // updatedAt yerine createdAt yazdık
      take: 10 
    });

    return NextResponse.json({ count, preview });
  } catch (error) {
    return NextResponse.json({ error: "Durum alınamadı" }, { status: 500 });
  }
}