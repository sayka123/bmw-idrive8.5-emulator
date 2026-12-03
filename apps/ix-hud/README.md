# iX40 HUD

iDrive 8 / MGU21 için HUD ve ön gösterge widget'ında araç hız sinyalini, varsa
sinyal yönlerini ve isteğe bağlı yüksek voltaj batarya şarjını gösteren
uygulama. Simülasyon verisi kullanılmaz. Görünümler ve batarya
okuması ilk kurulumda kapalıdır.

Aracın altındaki vites seçici konumu, mevcutsa araçtan gelen `P`, `R`, `N`
veya `D` olarak gösterilir. İki deneysel bildirim de yeniyse aynı değeri
vermeleri gerekir; çelişki veya belirsiz değer `--` olur. Yalnızca bir yeni
bildirim varsa o kullanılır; 30 saniyeden eski veri kullanılmaz. Bildirimler
yalnızca değişimde gelirse değer erken kaybolabilir; gecikmiş bildirim yeni
görünebilir. `B` konumu bu sinyallerle doğrulanmadığından tahmin edilmez.
iX'te çalışması doğrulanmamıştır; BMW'nin kendi vites göstergesini esas alın.

Ana ekranda dış sıcaklık ve dört lastik basıncı için deneysel araç sinyalleri
gösterilir. Ölçekler [M Vitals sinyal tanımlarından](https://github.com/cauliflowermossgrape/idrive7-apps/blob/main/apps/car_vitals/app.json)
uyarlanmıştır; iX üzerinde doğrulanmamıştır. Lastik basıncı yalnızca araç
basınç birimini bildirirse bar cinsinden hesaplanır; birim tahmin edilmez.
Geçersiz veya 30 saniyeden eski veri `--` olur. Bildirim yalnızca değişince
geliyorsa sıcaklık zamanından önce kaybolabilir. Değerler güvenlik uyarısı
değildir; BMW göstergelerini ve uyarılarını esas alın.
Lastiklerin yön etiketleri ve basınçları ayrı satırlarda gösterilir; bu,
değerlerin gerçek araçta doğrulandığı anlamına gelmez.

Ana ekrandaki harita alanı henüz canlı haritaya bağlı değildir; konum veya
rota göstermez. Navigasyon için BMW'nin kendi haritasını kullanın. Batarya
göstergesi alt bölümdedir.
Batarya çubuğu yalnızca geçerli bir okuma varsa dolar; iki geçerli okuma
arasındaki değişim bir saniyede canlandırılır. Yüzde son geçerli okumayı
gösterir, animasyon şarj işleminin başladığı anlamına gelmez. Okuma açık
olmasına rağmen geçerli veri yoksa `VERI YOK`, ayar kapalıysa `KAPALI` gösterilir.

**Araçta doğrulanmadı:** hız, BMW'nin hız göstergesi değil, araçtan gelen
`speedVehicleCentreOfGravity` sinyalinin bir uygulama yorumudur. Ölçeği ve sinyal
okları iX'te doğrulanmamıştır. 400 km/h üzerindeki, geçersiz veya son
tesliminden itibaren iki saniye geçmiş hız `--` olur. Bu süre aracın
veriyi ürettiği zamanı ölçmez: gecikmiş veya sırasız yanıtlar yeni veri
gibi görünebilir. Bu yüzden hızın güncel veya doğru olduğu garanti edilmez;
sinyal değeri eskidiğinde oklar kaldırılır. Sinyal olayı yalnızca değişimde
geliyorsa iki saniyeden uzun yanık kalan ok erken kaybolabilir. BMW'nin kendi
göstergelerini ve uyarılarını esas alın; sadece park halinde inceleyin.
Ana uygulama ekranında gösterilen hızın ham değeri 140 km/sa değerini aşınca sayı kırmızı
görünür. Bu sabit görsel eşik hız sınırı veya BMW uyarısı değildir; HUD ve
ön gösterge katmanlarının renklerini değiştirmez.
`iX SPORT` yazısı yalnızca ham hız sinyali 150 km/sa veya üzerindeyken
görünür; düşük, geçersiz veya eski hızda gizlenir. Bu bir sürüş modu değildir.
Sayı eşik aşıldığında bir saniyede büyür, altına düşünce tekrar küçülür;
gösterilen hız değeri animasyonla geciktirilmez.
Ana ekranda sol kenara paralel çizgiler her 15 km/sa için yukarı doğru bir kademe artar,
150 km/sa ve üzerinde on çizgiyle sınırlanır; 140 üzerindeki hızlarda
kırmızı olur. Geçersiz veya eski hızda çizilmez. Bunlar görsel bir
göstergedir; BMW hız uyarısı veya kalibre edilmiş hız ölçeği değildir.
Hız birimi ayarından `km/h` veya `mph` seçilebilir; araç birimi otomatik
algılanmaz. `mph` değeri ham `km/h` sinyalinden dönüştürülür ve en yakın tam
sayıya yuvarlanır. Ana ekran, HUD ve widget aynı tercihi kullanır. Renk ve
dekoratif eşikler gerçek hızın ham `km/h` değerine göre kalır.

**HV batarya:** Araç tipini otomatik doğrulayacak güvenilir bir sinyal yoktur.
Tanılama için kullanıcı önce ayarlarda aracın tam elektrikli olduğunu
onaylamalı, ardından batarya okumasını açmalıdır. Bu onay yalnızca kullanıcı
beyanıdır; aracın veya iX uyumluluğunun doğrulanması değildir. Farklı bir
araçta kullanmadan önce onayı kapatın.
İki ayar etkinleştirildiğinde uygulama, yalnızca bir renderer
katmanı açıkken ve araç durumu etkin olarak biliniyorken, batarya kontrol
ünitesinden salt okunur UDS `22 E5CE` ile yaklaşık 10 saniyede bir şarj
yüzdesini ister. Kaynak: [eDrive batarya adayları](https://github.com/cauliflowermossgrape/idrive7-apps/blob/main/apps/edrive/app.json).
Yanıt yoksa, geçersizse veya son okuma isteğinden 25 saniye geçerse `--`
gösterilir. Bu okuma 12 V batarya değil, yüksek voltaj bataryası içindir;
araçtaki resmi şarj yüzdesiyle aynı olduğu ve iX üzerinde çalıştığı
doğrulanmamıştır. Tanılama okuması diğer tanılama işlemleriyle çakışabilir;
sorun görülürse ayarı kapatın. Araç durumu veya tanılama servisi yoksa
batarya okunmaz. Ayar yeniden açıldığında veya araç durumu bağlantısının
kesildiği görüldüğünde, sorgular yeni bir araç durumu gelene kadar bekler;
gözlenen bağlantı kesintisinden önce başlamış yanıt kullanılmaz.
Arka arkaya beş yanıtsız sorgudan sonra sonraki deneme en erken beş dakika
sonra yapılır; araç durumu ve servis erişilebilirliği yeniden kontrol edilir.
Yalnızca kitte adı belirtilen etkin araç durumlarında
okuma denenir; bilinmeyen durumlarda okuma durur. Başlatma hatası ana ekranda bildirilir; uygulamanın yeniden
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

BMW'nin ilk iX için açıkladığı Curved Display, 12,3 inç bilgi ekranı ve
14,9 inç kontrol ekranından oluşur; bunlar piksel ölçüsü değildir ve aracın
HUD veya widget güvenli alanını belirlemez.
[BMW iX ekran açıklaması](https://www.press.bmwgroup.com/ireland/article/detail/T0334212EN/the-first-ever-bmw-ix).
Uygulama ekranı 1600×520 mantıksal koordinatla çizilir ve kit tarafından
mevcut uygulama alanına ölçeklenir. HUD ve widget boyutları ise renderer'ın
bildirdiği hedeflere en-boy oranı korunarak sığdırılır. iX'e özgü fiziksel yerleşim,
yazı büyüklüğü ve ölçek gerçek araçta doğrulanmadığı için kesin uyum
iddia edilmez.

iDrive 8'de `cluster-render`, RAMSES 27/DCSM üzerinden hedefleri araca sunar;
kadran bunları ne zaman göstereceğine karar verir. `widget` tüm kadranı
değiştirmez; 2240x896 hedef tuvali düzen ve görünüme göre ortada sınırlı bir
alan gösterir ve widget'ın kadran menüsünden seçilmesi gerekir. `hud` hedefi
353x203'tür. Bu boyutlar renderer belgelerinde yer alır ve bir G87 M2
raporunda araçta doğrulanmıştır; iX'te doğrulanmış değildir. Uygulama boyutları
renderer el sıkışmasından alır, tam ekran `panel` hedefini kullanmaz ve özel
adlandırılmış bir widget menü girdisi eklemez.
[iDrive 8 hedefleri](https://github.com/robertnisipeanu/idrive-apps/tree/main/native/cluster-render#idrive-8),
[G87 doğrulama raporu](https://github.com/robertnisipeanu/idrive-apps/issues/164).

Widget seçimi renderer'dan ziyade kadran tarafından yönetilir. Renderer
[iDrive 8 widget seçimi sorunu](https://github.com/robertnisipeanu/idrive-apps/issues/326)
derin uykudan uyanma veya düzen değişikliğinden sonra seçimin kaybolabildiğini
bildiriyor; buna yönelik [seçimi hatırlama PR'ı](https://github.com/robertnisipeanu/idrive-apps/pull/327)
henüz yayımlanmış bir renderer düzeltmesi değildir. Uygulama odağı zorlamaz;
widget görünmezse kadran menüsünden yeniden seçin. ID8'de renderer servisini
elle yeniden başlatmayın.

Uygulamanın ayarlarında orta widget için **Sade** veya **Mavi / kirmizi**
teması veya iDrive 9'daki kart yaklaşımından esinlenen **Modern kart** seçilebilir.
Bu görünüm sadece uygulamanın orta widget'ını değiştirir; BMW'nin sistem
arayüzünü veya işletim sistemini değiştirmez. [BMW QuickSelect açıklaması](https://www.press.bmwgroup.com/united-kingdom/article/detail/T0410459EN_GB/big-stage-for-interaction-and-information:-bmw-presents-the-newest-version-of-the-bmw-idrive-system).
Ana ekran ve Modern kart, gölge ve ışık geçişleriyle üç boyut hissi veren
iki boyutlu çizimlerdir; gerçek 3D araç veya harita göstermez.
Ana ekrandaki önden çapraz, iX esintili SUV çizimi dekoratiftir; BMW'nin resmi
ikonu değildir ve aracın çevresini yansıtmaz.
Araç siparişindeki boya kodu `0C57` Aventurin Red Metallic ile eşleşir; yerel
vektör gövde paleti bu renge yaklaşık olarak uyarlanmıştır, boya eşleştirmesi
veya gerçek araç görseli değildir. Ekteki NCD kodlama verisi eşleşen CAFD
tanım dosyası olmadan çözümlenemediği için uygulama ayarlarına aktarılmamıştır.
Uygulama ekranındaki çizimde ve bu çalışma için hazırlanmış tam ekran görselde
farlar, araç durumu sürüşe hazır (`FAHREN`) bildirildiğinde iki saniyede
aydınlanır; bilinmeyen veya 60 saniyeden eski durumda söner. Bu dekoratif
animasyon gerçek far durumunu göstermez ve arabanın farlarını kontrol etmez.
Araç durumunun iX üzerindeki çalışması doğrulanmamıştır. Tam ekran far
konumları seçilen kişisel görsele göre sabittir; başka bir `--full-image`
görselinde doğru konumda olmayabilir. Küçük kişisel görsellerde desteklenmez.
Oranlar ve gövde tasarımı, BMW'nin
[iX xDrive40 teknik verileri](https://www.press.bmwgroup.com/deutschland/article/attachment/T0327077DE/513654)
ve [tasarım açıklamasından](https://www.bmw.com.bn/models/the-ix/) esinlenmiştir.
İsteğe bağlı olarak, kullanım hakkına sahip olduğunuz bir görsel yalnızca yerel
paket için `build.py --image /gorsel/yolu.png` ile eklenebilir (Pillow gerekir).
Görsel kaynak depoya eklenmez; oluşturulan paketin içinde bulunur ve paket
paylaşılırsa görsel de paylaşılır. Yerel paketi haklarınızı doğrulamadan
yayımlamayın. Kişisel görsel içeren paket uygulama ekranını yazılımla çizer;
bu, ekran performansını etkileyebilir. HUD renderer'ının ayarlarını değiştirmez.
Bu görseli `kit/tools/emu.js` ile yerel olarak denerken emülatör ekranı
uygulama kodu yüklenmeden oluşturulur; yazılım renderer'ını emülatör başlarken
seçin: `MGU_RENDERER=software node kit/tools/emu.js sayka_ix_display`.
Bu ayar yalnızca emülatörün uygulama ekranı çizimini etkiler. Yazılım
render'ında emülatör panelindeki `no app connected` durumu beklenebilir; uygulama
ekranı çalışıyorsa bu tek başına hata değildir.
Yüklenen görsel sabit bir 2D resimdir; gerçek zamanlı 3D model değildir.
Bu düzen örneğine uygun geniş bir görsel, yerel pakette ana ekrana tam
yerleştirilmek üzere `build.py --image /gorsel/yolu.png --full-image` ile
seçilebilir. Görsel 800×260 piksele sığdırılıp ekrana ölçeklenir; bu mod
sadece uygulama ekranını değiştirir, HUD'a görsel eklemez. Uygulama kendi hız
ve batarya alanlarını görselin üzerine çizer; bu alanların altındaki görsel
bölümleri, sabit örnek değerlerin görünmemesi için değiştirilir. Alanların güvenilirliği araçta
doğrulanmamıştır. Arka plandaki diğer yazılar veya göstergeler canlı veri
değildir. Yazılımla çizimin araç performansına etkisi bilinmiyor.
Ana ekrandaki batarya çubuğu yalnızca geçerli ve yeni bir uygulama okuması
varsa görünür; bu değer araçta doğrulanmamış olduğundan BMW'nin kendi
göstergesinin yerine kullanılmamalıdır.
Diğer renkli çizgiler dekoratiftir; devir, güç veya başka bir
araç değeri temsil etmez. HUD için **i7 esintili**, **Modern** veya **Klasik**
görünüm seçilebilir. i7 esintili seçenek, BMW i7'nin sade bilgi sunumundan
esinlenen özgün bir yerleşimdir; BMW'nin HUD yazılımı, varlıkları, navigasyonu
veya sürüş destek uyarıları değildir ve orijinal görüntünün birebir kopyası
olduğu iddia edilmez. Referans görseldeki şeritler, öndeki araç, trafik ışıkları, hız sınırı ve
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

Varsayılan HUD görünümü **iX sade** olarak ayarlanmıştır; seçilen ek hızın
yanına ince mavi çizgiler ekler ve araç/yol resmi çizmez. Yeni kurulumlarda
bu görünüm seçilir; mevcut kurulumlarda kayıtlı ayar korunabilir, gerekirse
uygulama ayarlarından **iX sade** seçin. Tasarım 2D'dir; örnek görseldeki
araç ve gerçek 3D model HUD'a aktarılmamıştır. Mevcut katmanın konumu ve BMW
içeriğiyle çakışması iX'te doğrulanmadığı için yalnızca park halinde değerlendirin.

BMW'nin kendi iX HUD'u donanıma bağlı olarak hız, hız sınırı, navigasyon ve
sürüş destek uyarıları gösterebilir; bu uygulama bu özellikleri sağlamaz veya
değiştirmez: [BMW iX HUD açıklaması](https://faq.bmwusa.com/s/article/BMW-iX-from-112021-BMW-iX-from-032025-Displays-Head-up-display-MY22MY26-j4sUu?language=en_US).

## Harita

Bu uygulama harita, hedef girişi veya rota yönlendirmesi sunmaz. Benzer
[Maps on cluster](https://github.com/robertnisipeanu/idrive-apps/tree/main/apps/robertn_waze_cluster)
uygulamasının [araç bileşeni](https://github.com/robertnisipeanu/idrive-apps/blob/main/native/waze-on-cluster/component.json)
ID7 olarak işaretlenmiştir; ID8/iX40 uyumluluğu gösterilmemiştir ve kurulum
CarPlay veya Android Auto üzerinde değişiklik yapabilir. Bu nedenle iX40
paketine eklenmemiştir; CarPlay haritası uygulamanın harita alanına aktarılamaz.
BMW, OS 8'de Apple Maps canlı haritasının gösterge panelinde ve Apple Maps
yönlendirmelerinin gösterge paneli ile HUD'da kullanılabildiğini belirtir:
[BMW Apple CarPlay](https://www.bmw.com.ph/digital-services-app/apple-carplay-new/).
Bu, BMW'nin yerleşik gösterimidir; aracın donanımı ve yazılımındaki
kullanılabilirliği ayrıca kontrol edilmelidir. CarPlay'i bağlayıp Apple
Maps'te navigasyonu başlatın ve park halinde gösterge ayarlarını inceleyin.
Bu uygulamanın HUD katmanı ile birlikte görünmeleri doğrulanmamıştır.
BMW'nin kendi HUD navigasyon seçeneklerini kontrol etmek için park halindeyken
direksiyondaki dişli tuşuna basıp **HEAD-UP** bölümünü inceleyin; seçenekler
araç donanımına ve yazılımına göre değişir. [BMW OS 8 gösterge ve HUD ayarları](https://faq.bmwusa.com/s/article/BMW-iDrive-Displays-and-operation-Multifunction-buttons-OS8-Instrument-cluster-and-Head-up-display-Settings-0NKGU?language=en_US).

## Paketleme

Yerel bir [idrive7-apps](https://github.com/cauliflowermossgrape/idrive7-apps)
checkout'u ve Python 3 ile Node.js gereklidir:

```sh
node apps/ix-hud/tests/test.js
node apps/ix-hud/tests/test-main.js
node apps/ix-hud/tests/test-main-layout.js /path/to/idrive7-apps/kit/runtime/canvas.js
node apps/ix-hud/tests/test-battery.js
node apps/ix-hud/tests/test-battery-protocol.js /path/to/idrive7-apps/kit/runtime/readonly-diag.js
node apps/ix-hud/tests/test-hud-layout.js /path/to/idrive7-apps/kit/runtime/canvas.js
node apps/ix-hud/tests/test-widget-layout.js /path/to/idrive7-apps/kit/runtime/canvas.js
python3 apps/ix-hud/build.py --kit-checkout /path/to/idrive7-apps --output .local/ix-hud-0.3.2
```

`.local/ix-hud-0.3.2/sayka_ix_display@0.3.2.tgz` ve `catalog.json` üretilir. Build, geçici bir SDK
yer tutucusu kullanıp onu arşivden çıkarır; BMW SDK kodu paketlenmez. MGU
Store uygun SDK'yı araçtaki bir BMW uygulamasından sağlamalıdır. Bu işlem Store
veya araç uyumluluğu testi değildir. App kit'in MIT lisansı ve kendi
bağımlılıklarının lisansları dağıtımda korunmalıdır.

Store'un USB kaynağı için bu iki dosya USB bellekte `mgu-repo/ix-hud/`
klasörüne kopyalanabilir; Store'un **USB** sayfası bu katalogları okur.
Eski sürüm arşivlerini kopyalamayın.
Katalog `cluster-render` 0.8.0 veya üstünü bağımlılık olarak belirtir.
Store'un `robertnisipeanu/idrive-apps` kaynağı etkin olmalıdır; normalde
varsayılan kaynaklar arasındadır. Store bağımlılığı uygulamadan önce kurar.
`cluster-render`, Store'un kendi uygulama ekranı
renderer'ından ayrıdır ve `mgu-deploy` aracına da ihtiyaç duyar.
Eksik bağımlılık veya hata bildirilirse kurulum tamamlanmış sayılmamalıdır.
Alternatif olarak paket bir GitHub Release varlığı olarak yayımlanıp o deponun
`owner/repo` kaynağı **Releases** olarak eklenebilir. Yalnızca paket
oluşturmak yayınlamak değildir. [Cluster renderer](https://github.com/robertnisipeanu/idrive-apps)
ayrıca gerekir; uygulama kurulumunu veya renderer kurulumunu otomatik yapmaz.
Store'un kurulumu root SSH erişimi ve aracın sabit güçte park halinde olmasını
gerektirir. iDrive 8'de yükleme ve kaldırma bir sonraki ana ünite yeniden
başlamasında etkinleşir; araca erişmeden bu işlemler uzaktan yapılmış sayılamaz.
Hata ayrıntıları Store'un telefon sayfasından incelenebilir:
[Store kurulumu ve telefon erişimi](https://github.com/robertnisipeanu/mgu-store).
`M Vitals`, `eDrive` veya Maps on cluster bu uygulamanın zorunlu bağımlılığı
değildir; iX40 uyumluluğu doğrulanmadan otomatik kurulmaz.
Renderer'ın belgeleri iDrive 8'de servisi durdurmanın veya yeniden başlatmanın
etkisini bilinmiyor olarak belirtir; elle yeniden başlatmayın.

İlk gerçek araç kurulumundan önce yazılım sürümü, yedek, güç koşulları ve
renderer uyumluluğu kontrol edilmelidir. Sorun veya uyarı çıkarsa uygulamayı
güvenli koşullarda kapatın; çalıştığı varsayılmamalıdır.
