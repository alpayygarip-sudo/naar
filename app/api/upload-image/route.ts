import { NextResponse } from 'next/server';
import { v2 as cloudinary } from 'cloudinary';

// Cloudinary ayarları .env dosyasından çekiliyor
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json({ error: 'Dosya bulunamadı' }, { status: 400 });
    }

    // Dosyayı hafızaya alıyoruz (Buffer)
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Cloudinary'ye "naar-hali" adlı klasöre yüklüyoruz
    const uploadResult = await new Promise((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        { folder: 'naar-hali' }, // Cloudinary'de bu isimde bir klasör açıp içine atar
        (error, result) => {
          if (error) reject(error);
          else resolve(result);
        }
      );
      uploadStream.end(buffer);
    });

    // Başarıyla yüklenen resmin kalıcı linkini döndürüyoruz
    return NextResponse.json({ url: (uploadResult as any).secure_url });
  } catch (error) {
    console.error('Resim yükleme hatası:', error);
    return NextResponse.json({ error: 'Resim yüklenirken sistemsel bir hata oluştu.' }, { status: 500 });
  }
}