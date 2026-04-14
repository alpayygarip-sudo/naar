export default function Dashboard() {
  return (
    <main className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      {/* Sitenin ana sayfa içeriği buraya gelecek */}
      <div className="text-center">
        <h1 className="text-4xl font-bold text-slate-800 mb-4">Naar Halı'ya Hoş Geldiniz</h1>
        <p className="text-slate-600">Yapay zeka asistanınız sağ alt köşede sizi bekliyor.</p>
      </div>
      
      {/* ChatWidget BURADAN KALDIRILDI! 
          Çünkü layout.tsx içinde çağırdığımız için zaten tüm sitede otomatik görünecek. */}
    </main>
  );
}