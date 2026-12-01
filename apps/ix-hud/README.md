# iX40 HUD

iDrive 8 / MGU21 için HUD ve ön gösterge widget'ında araç hız sinyalini, varsa
sinyal yönlerini ve isteğe bağlı yüksek voltaj batarya şarjını gösteren
uygulama. Vites ve simülasyon verisi kullanılmaz. Görünümler ve batarya
okuması ilk kurulumda kapalıdır.

**Araçta doğrulanmadı:** hız, BMW'nin hız göstergesi değil, araçtan gelen
`speedVehicleCentreOfGravity` sinyalinin bir uygulama yorumudur. Ölçeği ve sinyal
okları iX'te doğrulanmamıştır. 400 km/h üzerindeki, geçersiz veya son
tesliminden itibaren iki saniye geçmiş hız `--` olur. Bu süre aracın
veriyi ürettiği zamanı ölçmez: gecikmiş veya sırasız yanıtlar yeni veri
gibi görünebilir. Bu yüzden hızın güncel veya doğru olduğu garanti edilmez;
sinyal değeri eskidiğinde oklar kaldırılır. Sinyal olayı yalnızca değişimde
geliyorsa iki saniyeden uzun yanık kalan ok erken kaybolabilir. BMW'nin kendi
göstergelerini ve uyarılarını esas alın; sadece park halinde inceleyin.

**HV batarya:** Ayarlardan etkinleştirildiğinde uygulama, yalnızca bir renderer
katmanı açıkken ve araç durumu etkin olarak biliniyorken, batarya kontrol
ünitesinden salt okunur UDS `22 E5CE` ile yaklaşık 10 saniyede bir şarj
yüzdesini ister. Kaynak: [eDrive batarya adayları](https://github.com/cauliflowermossgrape/idrive7-apps/blob/main/apps/edrive/app.json).
Yanıt yoksa, geçersizse veya son okuma isteğinden 25 saniye geçerse `--`
gösterilir. Bu okuma 12 V batarya değil, yüksek voltaj bataryası içindir;
araçtaki resmi şarj yüzdesiyle aynı olduğu ve iX üzerinde çalıştığı
doğrulanmamıştır. Tanılama okuması diğer tanılama işlemleriyle çakışabilir;
sorun görülürse ayarı kapatın. Araç durumu veya tanılama servisi yoksa
batarya okunmaz. Başlatma hatası ana ekranda bildirilir; uygulamanın yeniden
başlatılması gerekebilir. Araçta gecikmiş yanıt ihtimali tamamen giderilemez.

HUD/ön gösterge katmanları BMW içeriğiyle çakışabilir veya başka bir içeriğin
yerini alabilir. Ön gösterge görünümü `widget` hedefini kullanır ve aracın widget
menüsünden seçilmesi gerekebilir. Çalışması, konumu ve varsayılan BMW
görünümlerinin davranışı bu araçta doğrulanmamıştır. Uygulama süreci
sonlandığında katmanları bırakır. Herhangi bir CarPlay yaması,
kodlama veya otomatik servis yeniden başlatma yapmaz.
Renderer bir katmanı veya görüntüyü reddederse ilgili katman kaldırılır;
yeniden denemek için ilgili görünümü ayarlardan kapatıp açın. Bağlantı
kesilip yeniden kurulursa katmanlar yeniden oluşturulur. Bu mekanizma, araçta
görüntünün gerçekten kaldırıldığının doğrulanması yerine geçmez.

iDrive 8'de `widget` tüm kadranı değiştirmez; görünür alan araç düzenine göre
ortada sınırlanır. `cluster-render` iDrive 8'de tam ekran `panel` hedefi
sunmuyor: [iDrive 8 hedefleri](https://github.com/robertnisipeanu/idrive-apps/tree/main/native/cluster-render#idrive-8).
Uygulamanın ayarlarında orta widget için **Sade** veya **Mavi / kirmizi**
teması seçilebilir. Renkli çizgiler dekoratiftir; devir, güç veya başka bir
araç değeri temsil etmez. HUD için **i7 esintili**, **Modern** veya **Klasik**
görünüm seçilebilir. i7 esintili seçenek, BMW i7'nin sade bilgi sunumundan
esinlenen özgün bir yerleşimdir; BMW'nin HUD yazılımı, varlıkları, navigasyonu
veya sürüş destek uyarıları değildir ve orijinal görüntünün birebir kopyası
olduğu iddia edilmez. Referans görseldeki şeritler, öndeki araç, hız sınırı ve
rota işaretleri doğrulanmış veri olmadan çizilmez. [BMW i7 ve iDrive 8](https://www.press.bmwgroup.com/middle-east/article/detail/T0403219EN/the-new-bmw-7-series),
[i7 ekranları ve sade görünüm](https://www.hmi.gallery/hmi/bmw-i7-interface-design).
HUD boyutu ayarından
standart veya daha küçük **Kompakt** görünüm seçilebilir; bu bir güvenli bölge
garantisi değildir. **HUD ek hiz** ayarı, orijinal hız göstergesinin üzerinde
tekrarlanan uygulama hızını gizler; orta widget'ın hızını değiştirmez. Ek hız
kapalıyken batarya kapalıysa ve sinyal yoksa HUD katmanı boş görünebilir.
Renderer belgelerine göre ID8 HUD hedefi BMW'nin hız
çubuğunun üzerindedir; BMW'nin kendi hız ve uyarılarını esas alın. ID8'de
BMW listeleri, navigasyon ve uyarılara yol verme davranışı doğrulanmamıştır.

## Harita

Bu uygulama harita, hedef girişi veya rota yönlendirmesi sunmaz. Benzer
[Maps on cluster](https://github.com/robertnisipeanu/idrive-apps/tree/main/apps/robertn_waze_cluster)
uygulamasının [araç bileşeni](https://github.com/robertnisipeanu/idrive-apps/blob/main/native/waze-on-cluster/component.json)
ID7 olarak işaretlenmiştir; ID8/iX40 uyumluluğu gösterilmemiştir ve kurulum
CarPlay veya Android Auto üzerinde değişiklik yapabilir. Bu nedenle iX40
paketine eklenmemiştir. BMW navigasyonunu ve kendi yönlendirmelerini kullanın;
bu uygulamanın HUD katmanı ile birlikte görünmeleri doğrulanmamıştır.

## Paketleme

Yerel bir [idrive7-apps](https://github.com/cauliflowermossgrape/idrive7-apps)
checkout'u ve Python 3 ile Node.js gereklidir:

```sh
node apps/ix-hud/tests/test.js
node apps/ix-hud/tests/test-main.js
node apps/ix-hud/tests/test-battery.js
node apps/ix-hud/tests/test-battery-protocol.js /path/to/idrive7-apps/kit/runtime/readonly-diag.js
node apps/ix-hud/tests/test-hud-layout.js /path/to/idrive7-apps/kit/runtime/canvas.js
python3 apps/ix-hud/build.py --kit-checkout /path/to/idrive7-apps --output .local/ix-hud-0.2.3
```

`.local/ix-hud-0.2.3/sayka_ix_display@0.2.3.tgz` ve `catalog.json` üretilir. Build, geçici bir SDK
yer tutucusu kullanıp onu arşivden çıkarır; BMW SDK kodu paketlenmez. MGU
Store uygun SDK'yı araçtaki bir BMW uygulamasından sağlamalıdır. Bu işlem Store
veya araç uyumluluğu testi değildir. App kit'in MIT lisansı ve kendi
bağımlılıklarının lisansları dağıtımda korunmalıdır.

Store'un USB kaynağı için bu iki dosya USB bellekte `mgu-repo/ix-hud/`
klasörüne kopyalanabilir; Store'un **USB** sayfası bu katalogları okur.
Eski sürüm arşivlerini kopyalamayın.
Katalog `cluster-render` 0.8.0 veya üstünü bağımlılık olarak belirtir; Store
kurulum sırasında bu aracı da önerebilir. Renderer kurulumu ve yeniden
başlatılmasının etkileri ayrıca değerlendirilmelidir.
Alternatif olarak paket bir GitHub Release varlığı olarak yayımlanıp o deponun
`owner/repo` kaynağı **Releases** olarak eklenebilir. Yalnızca paket
oluşturmak yayınlamak değildir. [Cluster renderer](https://github.com/robertnisipeanu/idrive-apps)
ayrıca gerekir; uygulama kurulumunu veya renderer kurulumunu otomatik yapmaz.
Renderer'ın belgeleri iDrive 8'de servisi durdurmanın veya yeniden başlatmanın
etkisini bilinmiyor olarak belirtir; elle yeniden başlatmayın.

İlk gerçek araç kurulumundan önce yazılım sürümü, yedek, güç koşulları ve
renderer uyumluluğu kontrol edilmelidir. Sorun veya uyarı çıkarsa uygulamayı
güvenli koşullarda kapatın; çalıştığı varsayılmamalıdır.
