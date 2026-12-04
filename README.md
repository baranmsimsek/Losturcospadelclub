# losturcospadelclub

Los Turcos Padel Club'ın cumartesi organizasyon uygulaması. Canlı adres: https://losturcospadelclub.vercel.app

## Ne yapıyor
- **Pano** (`public/index.html`, `public/board.js`): Herkes yaklaşan cumartesi için kendi isminin yanını işaretleyebilir ya da kendini listeye ekleyebilir. Kortlar, sonuçlar, puanlar ve ödemeler de burada görünür. Bir haftanın puanları girilince katılım hemen bir sonraki cumartesiye geçer.
- **Yönetici paneli** (`public/admin.html`): Puan düzenleme, seviyeye göre kort dağıtımı, sonuç girişi, pist ödemeleri, WhatsApp mesajı, geçmiş ve yedek alma. Kendini ekleyen oyuncular burada kontrol edilir.
- **API** (`api/club.js`): Vercel serverless fonksiyonu. Veri Neon PostgreSQL'de, `losturcos_archive` tablosunda tek bir JSONB satırında (id=1) tutulur; eşzamanlı yazmalar `revision` ile korunur.

## Tasarım
- `public/tokens.css`: renkler, yazı tipleri, boşluk ölçeği (kulübün yeşili ve lime topu marka rengi olarak korunuyor).
- `public/base.css`: ortak temel kurallar (odak halkası, taşma, azaltılmış hareket).
- `public/club.css`: pano ve yönetici paneli için ortak stil. İlk satırlardaki yorum bloğu Hallmark kaydıdır.
- `public/og.png`: WhatsApp/sosyal medya bağlantı önizlemesi (1200×630).

`.claude/skills/` altında bu projede kullanılabilen Claude skill'leri var: canvas-design (Anthropic), GSAP (GreenSock), Hallmark (Together AI), Emil Kowalski'nin skill'leri ve Three.js skill'leri (CloudAI-X). Her klasör kendi lisansıyla birlikte.

## Ortam değişkenleri (Vercel)
- `DATABASE_URL`: Neon bağlantı adresi
- `CLUB_ADMIN_PASSWORD`: yönetici şifresi

Bu değerler repoda yok, sadece Vercel proje ayarlarında.

## Build
`npm run build` sadece veritabanı tablosunun yerinde olduğunu kontrol eder (`import.mjs`), veritabanına bir şey yazmaz. Statik dosyalar `public/` klasöründen sunulur.

## Puanlama (boundary-experience-v3)
Kort başına ±0,20 hareket, günlük sınır ±0,40, tek kortta 0. İlk seviyede kalan +0,20, son seviyede kalan −0,20 alır. Katılım katsayısı: 1–5. gün %100, 6–10. %80, 11–15. ~%67, 16+ %50. Yönetici ±0,05 ile elle ince ayar yapabilir.
