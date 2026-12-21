# ŞarkıBul → Spotify

Brave (ve diğer Chromium tabanlı tarayıcılar) için küçük bir eklenti. Sekmede çalan şarkıyı Shazam ile tanır, istediğini Spotify'daki **1** adlı çalma listene ekler.

- `Alt+Shift+S` ile o an açık sekmede çalan şarkıyı tanır (5–12 saniye ses yeter).
- Eklenti simgesine basınca tanınan şarkılar listelenir. **Ekle** düğmesi şarkıyı "1" listesine ekler, **✕** listeden siler (Spotify'a dokunmaz).
- Yeni sürüm çıkınca kendiliğinden güncellenir.

## Kurulum

PowerShell'de çalıştır:

```powershell
irm https://raw.githubusercontent.com/AliTas66/SarkiBul/main/kur.ps1 | iex
```

Betik dosyaları `%USERPROFILE%\SarkiBul` klasörüne indirir, güncelleme için zamanlanmış bir görev ekler ve klasör yolunu panoya kopyalar. Sonra:

1. Brave'de `brave://extensions` sayfasını aç.
2. **Developer mode** (geliştirici modu) anahtarını aç.
3. **Load unpacked** (paketlenmemiş öğe yükle) düğmesine bas, klasörü seç (`Ctrl+V` ile yapıştırabilirsin).

Elle kurmak istersen: depoyu zip olarak indir, bir klasöre çıkar ve aynı şekilde yükle. Bu durumda güncellemeleri elle yapman gerekir.

## Spotify'ı bağlama (bir kere)

1. Eklenti simgesi → **Ayarlar**.
2. [developer.spotify.com/dashboard](https://developer.spotify.com/dashboard) adresinde **Create app** de. Redirect URI olarak ayarlar sayfasında yazan adresi gir, **Web API**'yi işaretle.
3. **Client ID** değerini ayarlara yapıştırıp **Bağlan**'a bas.

Not: Spotify'ın geliştirici modunda uygulama sahibinin Premium üyeliği olması gerekir ve uygulama en fazla 5 kullanıcıya açılabilir (Dashboard → User Management).

## Nasıl çalışır

Eklenti sekmenin sesini kaydeder, parmak izini yerelde çıkarır ve yalnızca bu parmak izini Shazam'a gönderir. Şarkı Spotify'da önce ISRC koduyla, bulunamazsa ad ve sanatçıyla aranır. Spotify girişi PKCE ile yapılır, gizli anahtar tutulmaz.

## Uyarı

Shazam'ın resmi olmayan (belgesiz) servisini kullanır; Shazam bunu değiştirirse tanıma çalışmayabilir. Shazam ve Spotify ilgili şirketlerin ticari markalarıdır, bu proje onlarla bağlantılı değildir.

## Lisans

[MIT](LICENSE)
