# KOBAI - Yapay Zeka Destekli Sesli Yönetim Sistemi

## Proje Amacı
Küçük ve Orta Ölçekli İşletmelerin (KOBİ) ve kooperatiflerin karşılaştığı operasyonel verimsizlikleri, müşteri destek yükünü ve stok takibi problemlerini çözmek amacıyla geliştirilmiş, "Voice-First" (Önce Ses) mimarisine sahip yapay zeka destekli otonom bir asistan ve yönetim panelidir. İşletme sahipleri ve müşteriler klavye veya fareye dokunmadan, sadece konuşarak tüm yönetimsel, pazarlama ve finans süreçlerini yürütebilir.

## Temel Özellikler

1. Müşteri Sesli Asistanı
   - Müşteriler için stok durumu sorgulama
   - Sipariş ve kargo durumu takibi
   - İşletmenin veritabanı ile canlı, doğal dilde ve gerçek zamanlı konuşma

2. Yönetici (Patron) Sesli Asistanı
   - Satışlar ve genel mağaza özetini sesli olarak dinleme
   - Kritik stok tespiti yapma
   - Tedarikçilere otonom olarak yeniden sipariş e-postaları oluşturma ve gönderme
   - Pazarlama kampanyaları oluşturma, ürün fiyatlarını sesli komutla güncelleyerek müşteri tabanına (SMS/E-posta simülasyonu ile) duyurma

3. Yapay Zeka Destekli (LLM) Dosya Modülü (Stok Güncelleme)
   - Tedarikçilerden veya depolarından gelen PDF formatındaki fatura/stok dökümlerinin sisteme yüklenmesi
   - Yüklenen PDF metinlerinin yapay zeka modeli ile analiz edilerek yapılandırılmış JSON verisine dönüştürülmesi ve otomatik olarak veritabanına yeni ürünler olarak işlenmesi

4. Otonom Finans Raporlaması
   - Satış, stok, gelir ve aktif sipariş verilerinin yapay zekaya aktarılmasıyla profesyonel, stratejik şirket durum raporlarının otonom olarak üretilmesi
   - Üretilen raporların dinamik olarak PDF formatına dönüştürülüp indirilebilmesi

## Teknik Mimari

### Frontend (Kullanıcı Arayüzü)
- Framework: React (Vite ile oluşturuldu)
- Stil ve Tasarım: Tailwind CSS
- İkonlar: Lucide React
- API İletişimi: Axios
- Yapı: Çoklu sayfa yönetimi (React Router) ile ayrıştırılmış Yönetici Dashboard'u ve Asistan sayfaları

### Backend (Sunucu ve Veritabanı)
- Framework: FastAPI (Python)
- Veritabanı: SQLite (Geliştirme aşamasında), SQLAlchemy (ORM yapısı)
- Veri Çıkarımı ve Üretimi: pypdf (PDF'ten metin çıkarma), fpdf2 (Raporlardan PDF oluşturma)
- Dosya İşleme: FastAPI UploadFile ve python-multipart yönetimi

### Yapay Zeka ve API Entegrasyonları
1. STT (Speech-to-Text): `fal-ai/wizper`
   - Düşük gecikmeli ses tanıma ve transkripsiyon
   - Parametre optimizasyonları ile doğrudan Türkçe dil desteği
2. LLM (Large Language Model): `google/gemini-2.5-flash`
   - OpenRouter API altyapısı üzerinden kullanıldı
   - Birbirinden bağımsız iki farklı sistem istemi (Customer Agent ve Boss Agent) ile ayrıştırıldı
   - Tool Calling (Fonksiyon Çağırma) mantığı aktif edildi (Örnek: `get_order_status`, `create_marketing_campaign`)
3. TTS (Text-to-Speech): `fal-ai/gemini-3.1-flash-tts`
   - Fal.ai üzerinden hızlı doğal ses sentezleme

## Gecikme (Latency) Optimizasyonu - Progresif Mimari
Voice-First sistemlerin en büyük problemi olan "işlem bekleme süresi" (3-5 saniye) sorununu çözmek amacıyla aşamalı (progresif) bir API yükleme mimarisi kurulmuştur:
1. Ses kaydedildikten hemen sonra frontend tarafından `/voice/transcribe/` API'sine gönderilir.
2. STT metni döndürdüğü an (milisaniyeler içinde) kullanıcının söylediği mesaj UI üzerinde belirir.
3. Mesaj LLM'e iletilir ve kullanıcı "AI Yanıt Veriyor..." durumunu bekler. LLM yanıtı geldiğinde anında ekrana metin olarak düşer.
4. Çıkan metin hızla sese dönüştürülmek üzere `/voice/tts/` servisine aktarılır ve ses dosyası hazır olduğunda arka planda otomatik oynatılır.

## Kurulum ve Çalıştırma

### Sistem Gereksinimleri
- Node.js
- Python (3.10+)

### 1. Backend Kurulumu
```bash
cd backend

# Sanal ortam oluşturma ve aktifleştirme
python -m venv venv
# Windows için:
venv\Scripts\activate
# macOS/Linux için:
source venv/bin/activate

# Gerekli kütüphanelerin yüklenmesi
pip install fastapi uvicorn sqlalchemy fal-client openai python-dotenv pypdf fpdf2 python-multipart

# Ortam değişkenlerini ayarlama
# backend klasörü içerisine .env adında bir dosya oluşturup içine API anahtarını ekleyin:
# OPENROUTER_API_KEY=sizin_api_anahtariniz

# Sunucuyu başlatma
uvicorn main:app --reload
```

### 2. Frontend Kurulumu
```bash
cd frontend

# Bağımlılıkları yükleme
npm install

# Geliştirme sunucusunu başlatma
npm run dev
```

Sistem varsayılan olarak `http://localhost:5173` adresinde çalışacaktır. API iletişimleri `127.0.0.1:8000` portu üzerinden yapılandırılmıştır.
