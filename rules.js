/* Mythbeast Realm — ORTAK KURALLAR
   Oyun (tarayıcı, globalThis.MR) ve sunucu (src/worker.js, import) aynı dosyayı kullanır.
   Kartlar, paket olasılıkları, evrim, sandık, görev, hediye, lig ve savaş ödülleri BURADA.
   Ekonomi işlemleri act(st, a, p, ctx) ile yapılır; rastgelelik ctx.rng ile gelir.
   Sunucu sürümünde ctx.rng kriptografik, artifact içinde Math.random. */
(function (G) {
'use strict';
const ELS=['fire','water','earth','air','light','shadow','metal','poison'];   // 12'ye çıkacak: yeni türü T'ye ve TYPES'a eklemek yeterli

const round5=x=>Math.max(5,Math.round(x/5)*5);

const RAR=[
  {n:'Yaygın',  sym:'●',hp:100,mult:1.00,team:2,ret:1,dust:5,  craft:40},
  {n:'Nadir',   sym:'◆',hp:140,mult:1.15,team:3,ret:1,dust:20, craft:150},
  {n:'Destansı',sym:'★',hp:185,mult:1.30,team:4,ret:2,dust:80, craft:500},
  {n:'Efsanevi',sym:'★',hp:290,mult:1.40,team:5,ret:2,dust:300,craft:1600}
];
const TYPE_HP={fire:0,water:0,earth:15,air:-5,light:0,shadow:5,metal:0,poison:-5,blood:0};   // Toprak dayanıklı, Hava kırılgan
const TYPE_RET={fire:0,water:0,earth:1,air:-1,light:0,shadow:-1,metal:1,poison:0,blood:0};    // Toprak ağır, Hava hafif
const DMG=[0,20,45,75,110];                        // (eski enerji eğrisi, artık kullanılmıyor)
// SALDIRI DEĞERLERİ: [normal, dolu] × nadirlik (Yaygın, Nadir, Destansı, Efsanevi)
const ATK=[[30,40,50,80],[55,70,90,145]];   // Efsanevi belirgin şekilde güçlü
const FXV={burn:20,splash:20,heal:30,coin:20,recoil:30};   // efekt büyüklükleri
const FX={
  burn:  {cost:5,  t:'Vurulan kart yanar: sahibinin sonraki 2 turunun başında 20 hasar alır.'},
  splash:{cost:5,  t:'Dalga: rakibin sahadaki diğer kartlarına da 20 hasar.'},
  heal:  {cost:5,  t:'Bu kart 30 can yeniler.'},
  coin:  {cost:5,  t:'Yazı-tura at. Tura gelirse +20 hasar.'},
  recoil:{cost:-15,t:'Bu kart kendine 30 hasar verir.'}
};
const round10=x=>Math.max(10,Math.round(x/10)*10);
const atkDmg=(r,i,fx)=>Math.max(10,round5(ATK[i][r]-(fx?FX[fx].cost:0)));
const MULTI_LVL=20;   // toplu paket açma seviyesi
const PACK={cost:100,costs:{1:100,2:400},pity:60,
  slots:[[85,13,2,0],[85,13,2,0],[85,13,2,0],[0,82.4,17,0.6],[0,66.5,32,1.5]]};  // her slot: Yaygın/Nadir/Destansı/Efsanevi %
const packCost=set=>(PACK.costs&&PACK.costs[set])||PACK.cost;   // Seri 1 paketi 100, Seri 2 paketi 400 altın
const XP={card:[2,5,12,30],newMult:2,need:l=>50+(l-1)*25,reward:{free:1,gold:50}};  // seviye sistemi
const ECON={startGold:700,freePacks:5,win:150,loss:20,teamMax:10};

const RAW=[
 [1,'Korkuyruk','fire',0,0,0,0,1,'tl',[[1,'Kıvılcım'],[2,'Alev Kuyruk']],'Kuyruğundaki kor sönerse hemen uykuya dalar.'],
 [2,'Alevpençe','fire',1,1,1,0,1,'tlsh',[[2,'Pençe Darbesi'],[3,'Yakıcı Hamle','burn']],'Pençelerinin değdiği taş kıpkırmızı kesilir.'],
 [3,'Volkanor','fire',2,2,2,10,2,'tshw',[[2,'Lav Tükürüğü','burn'],[4,'Patlama','recoil']],'Öfkelendiğinde sırtındaki kraterler bir bir patlar.'],
 [4,'Kıvılcık','fire',0,0,0,-10,0,'c',[[1,'Atılma','coin'],[2,'Ateş Topu']],'Mutlu olunca etrafa kıvılcım saçar.'],
 [5,'Kıvılkurt','fire',1,1,4,0,1,'lct',[[1,'Isırık'],[3,'Ateş Çemberi','splash']],'Sürü halinde avlanır, geçtiği yerde iz kalır.'],
 [6,'Kül Böceği','fire',0,0,0,0,0,'sl',[[2,'Kül Bulutu','burn']],'Sönmüş volkanların içinde yaşar.'],
 [7,'Anka','fire',3,0,0,0,0,'wkct',[[2,'Kanat Rüzgârı'],[4,'Küllerden Doğuş','heal']],'Her yüz yılda bir yanar ve küllerinden yeniden doğar.'],
 [8,'Damlacık','water',0,0,0,0,0,'f',[[1,'Su Fışkırtma'],[2,'Dalga']],'Yağmurlu günlerde su birikintilerinde oynar.'],
 [9,'Dalgakuyruk','water',1,1,8,0,1,'ft',[[2,'Su Kırbacı'],[3,'Gelgit','heal']],'Kuyruğunu çarpınca küçük dalgalar yaratır.'],
 [10,'Derinyüzgeç','water',2,2,9,0,1,'fts',[[3,'Girdap'],[4,'Tsunami','splash']],'Okyanusun en karanlık yerinde nöbet tutar.'],
 [11,'Kabukçuk','water',0,0,0,10,1,'sl',[[1,'Kıskaç'],[2,'Kabuk Kalkanı','heal']],'Korkunca kabuğuna çekilip saatlerce çıkmaz.'],
 [12,'Mercankale','water',1,1,11,20,0,'slh',[[2,'Sıkıştır'],[3,'Mercan Çarpması']],'Sırtındaki mercanlarda küçük balıklar yaşar.'],
 [13,'Köpük Balığı','water',0,0,0,-10,1,'f',[[2,'Kabarcık Yağmuru','coin']],'Şişince iki katı büyüklüğe ulaşır.'],
 [14,'Okyanus Ejderi','water',3,0,0,10,1,'fhst',[[3,'Su Topu'],[4,'Derinlerin Gazabı']],'Denizciler onu yalnızca fırtınalı gecelerde görür.'],
 [15,'Filizcik','earth',0,0,0,0,0,'c',[[1,'Yaprak'],[2,'Kök Kırbacı']],'Güneşli bir köşede saatlerce hareketsiz durur.'],
 [16,'Dalbaşı','earth',1,1,15,0,2,'ch',[[2,'Diken Atışı'],[3,'Ağaç Darbe']],'Başındaki dallar her bahar yeniden çiçek açar.'],
 [17,'Ormanyürek','earth',2,2,16,0,2,'hcs',[[3,'Kök Ağı','heal'],[4,'Orman Gazabı']],'Kökleri bütün ormanın altına uzanır.'],
 [18,'Taşkirpi','earth',0,0,0,0,0,'sl',[[1,'Yuvarlan'],[2,'Dikenler','coin']],'Top gibi yuvarlanıp yokuş aşağı iner.'],
 [19,'Kayakabuk','earth',1,1,18,10,0,'slh',[[2,'Sertleş','heal'],[3,'Kaya Çarpması']],'Kabuğu kayalardan bile serttir.'],
 [20,'Yosun Ayısı','earth',0,0,0,10,2,'lc',[[2,'Yumruk']],'Kış uykusunda üstünü yosun kaplar.'],
 [21,'Dağ Devi','earth',3,0,0,10,2,'sh',[[3,'Deprem','splash'],[4,'Dağ Yumruğu']],'Uyuduğunda insanlar onu bir tepe sanır.'],
 [22,'Serçecik','air',0,0,0,0,0,'wk',[[1,'Gagala'],[2,'Kanat Vuruşu']],'Sabahları ilk ötüşüyle rüzgârı uyandırır.'],
 [23,'Rüzgârkanat','air',1,1,22,0,0,'wkt',[[1,'Hızlı Dalış'],[3,'Hortum','splash']],'Bulutların üstünde günlerce süzülebilir.'],
 [24,'Fırtınagöz','air',2,2,23,0,0,'wktc',[[2,'Şimşek','coin'],[4,'Kasırga']],'Gözlerini açtığında gökyüzü kararır.'],
 [25,'Bulutçuk','air',0,0,0,0,0,'l',[[1,'Pofuduk','heal'],[2,'Esinti']],'Dokunanlar onu pamuk sanar.'],
 [26,'Bulutkoyun','air',1,1,25,0,0,'lc',[[2,'Yumuşak Çarpma','heal'],[3,'Gök Gürültüsü']],'Yünü yağmur bulutuna dönüşebilir.'],
 [27,'Esinti Yarasası','air',0,0,0,0,0,'w',[[1,'Ultrason','coin'],[2,'Kanat Kesiği']],'Karanlıkta sesleriyle yolunu bulur.'],
 [28,'Gök Ejderi','air',3,0,0,0,1,'whst',[[2,'Rüzgâr Kesiği'],[4,'Gökyüzü Öfkesi','coin']],'Kanat çırptığında kıtalar arası rüzgâr eser.'],
 [29,'Işıltık','light',0,0,0,0,0,'c',[[1,'Parıltı'],[2,'Işık Oku']],'Karanlık odalarda küçük bir yıldız gibi parlar.'],
 [30,'Şafakkanat','light',1,1,29,0,0,'wc',[[2,'Şafak Rüzgârı'],[3,'Kutsal Işın','heal']],'Her sabah güneşle birlikte gökyüzüne yükselir.'],
 [31,'Güneşmuhafız','light',2,2,30,10,2,'whc',[[2,'Işık Kalkanı','heal'],[4,'Güneş Patlaması','splash']],'Tapınakların kapısında yüzyıllardır nöbet tutar.'],
 [32,'Fenerböceği','light',0,0,0,-10,0,'wl',[[1,'Göz Kamaştır','coin'],[2,'Işık Topu']],'Kayıp yolculara geceleri yol gösterir.'],
 [33,'Şafak Geyiği','light',3,0,0,0,1,'hl',[[3,'Kuzey Işığı'],[4,'Göksel Hüküm','heal']],'Boynuzlarından süzülen ışık kuzey göğünü boyar.'],
 [34,'Gölgecik','shadow',0,0,0,0,0,'c',[[1,'Gizlen','coin'],[2,'Karanlık Pençe']],'Sadece göz ucuyla bakınca görülebilir.'],
 [35,'Gecekedi','shadow',1,1,34,0,1,'tlc',[[2,'Sinsi Atak'],[3,'Gölge Darbesi','coin']],'Ay ışığında adım sesi bile çıkarmadan dolaşır.'],
 [36,'Gecehükmü','shadow',2,2,35,10,2,'hwt',[[3,'Kâbus','splash'],[4,'Karanlık Dalga','recoil']],'Uyuyanların rüyalarına girip kâbusa çevirir.'],
 [37,'Sisruh','shadow',0,0,0,0,2,'c',[[1,'Ürküt'],[2,'Sis Perdesi','heal']],'Sisli gecelerde mezarlıkların üstünde süzülür.'],
 [38,'Tutulma Kurdu','shadow',3,0,0,0,1,'lth',[[2,'Ay Işığı Isırığı'],[4,'Tam Tutulma','coin']],'Uluduğunda ay bir anlığına kararır.'],
 [39,'Közkuzu','fire',0,0,0,10,0,'lc',[[1,'Sıcak Toslama'],[2,'Kor Yünü','burn']],'Yünü kışın bütün köyü ısıtır.'],
 [40,'Lavkoç','fire',1,1,39,10,0,'lh',[[2,'Boynuz Darbesi'],[3,'Lav Hücumu','recoil']],'Boynuzlarından damlayan lav taşları eritir.'],
 [41,'Kıvılcım Yılanı','fire',0,0,0,-10,1,'t',[[1,'Isırık'],[2,'Alev Dili','burn']],'Kumların altında sıcak bir iz bırakarak süzülür.'],
 [42,'Mürekkepçik','water',0,0,0,0,0,'f',[[1,'Mürekkep Püskürt','coin'],[2,'Dokunaç']],'Korkunca mavi mürekkep bulutunun içinde kaybolur.'],
 [43,'Derinkol','water',1,1,42,10,0,'ft',[[2,'Sıkıştır'],[3,'Derin Girdap','splash']],'Kolları gemileri sarabilecek kadar uzundur.'],
 [44,'Kar Foku','water',0,0,0,10,1,'f',[[1,'Kaydır'],[2,'Buz Nefesi']],'Buzulların üstünde karnı üstünde kayarak oynar.'],
 [45,'Mantarcık','earth',0,0,0,0,2,'c',[[1,'Spor Bulutu','heal'],[2,'Kafa Atma']],'Yağmurdan sonra bir gecede ortaya çıkar.'],
 [46,'Mantarbey','earth',1,1,45,10,2,'cl',[[2,'Zehirli Spor','burn'],[3,'Mantar Yumruğu']],'Ormanın en yaşlı ağaçlarının dibinde yaşar.'],
 [47,'Mantar Kral','earth',2,2,46,10,2,'chl',[[2,'Kraliyet Sporu','heal'],[4,'Orman Hükmü','splash']],'Kabuğunun üstünde koca bir mantar ormanı taşır.'],
 [48,'Toprakkazan','earth',0,0,0,10,1,'l',[[1,'Kaz'],[2,'Tünel Saldırısı','coin']],'Bir gecede tepenin altından tünel açabilir.'],
 [49,'Tüycük','air',0,0,0,-10,0,'c',[[1,'Uçuş'],[2,'Esinti','heal']],'Rüzgâr nereye eserse oraya gider.'],
 [50,'Gökdenizanası','air',1,1,49,0,2,'c',[[2,'Hava Akımı'],[3,'Dokunaç Rüzgârı','coin']],'Bulutların arasında denizdeymiş gibi süzülür.'],
 [51,'Fırtına Denizanası','air',2,2,50,0,2,'ch',[[2,'Şimşek Dokunacı'],[4,'Fırtına Çağrısı','splash']],'Dokunaçlarından yere şimşekler iner.'],
 [52,'Süzülen Sincap','air',0,0,0,0,0,'tl',[[1,'Atlayış'],[2,'Süzülme Darbesi']],'Ağaçtan ağaca kanatsız süzülür.'],
 [53,'Kristalcik','light',0,0,0,0,0,'s',[[1,'Parıldama'],[2,'Kristal Oku']],'İçinden geçen ışığı yedi renge böler.'],
 [54,'Kristal Kanat','light',1,1,53,0,0,'ws',[[2,'Kırılan Işık'],[3,'Prizma Işını','coin']],'Kanatları gün ışığında gökkuşağı saçar.'],
 [55,'Prizma Ejderi','light',2,2,54,10,1,'wsh',[[2,'Işık Kalkanı','heal'],[4,'Gökkuşağı Nefesi','splash']],'Nefesi karanlık mağaraları gün gibi aydınlatır.'],
 [56,'Mumcuk','light',0,0,0,-10,2,'c',[[1,'Titrek Alev'],[2,'Sıcak Işık','heal']],'Rüzgârda sönmeyen tek mum onun başındakidir.'],
 [57,'Işıkbalığı','light',0,0,0,0,1,'f',[[1,'Işık Yanıp Sönme'],[2,'Parlak Dalga']],'Gece denizinde parlayan iz bırakır.'],
 [58,'Prizmabalığı','light',1,1,57,0,1,'fs',[[2,'Pul Yağmuru'],[3,'Işık Dalgası','splash']],'Pulları güneşte binlerce renge döner.'],
 [59,'Ağcık','shadow',0,0,0,0,0,'l',[[1,'Ağ At'],[2,'Zehirli Isırık','burn']],'Köşelerde görünmez ağlar örer.'],
 [60,'Gece Örümceği','shadow',1,1,59,0,0,'ls',[[2,'Ağ Tuzağı'],[3,'Gölge Ağı','splash']],'Ağları ay ışığında bile görünmez.'],
 [61,'Kâbus Örümceği','shadow',2,2,60,10,2,'lsh',[[2,'Korku Ağı','burn'],[4,'Kâbus Isırığı','recoil']],'Ağına düşen rüyasında bile kaçamaz.'],
 [62,'Gece Baykuşu','shadow',0,0,0,0,0,'wk',[[1,'Sessiz Pençe'],[2,'Gece Bakışı','coin']],'Gözleri karanlıkta iki ay gibi parlar.'],
 [63,'Hilal Baykuşu','shadow',1,1,62,0,0,'wkc',[[2,'Hilal Kanat'],[3,'Ay Tutulması','burn']],'Kanatlarını açtığında gökyüzünde hilal belirir.'],
 [64,'Kuzgun Ruhu','shadow',0,0,0,-10,0,'wk',[[1,'Gaga Darbesi'],[2,'Uğursuz Çığlık','coin']],'Ortaya çıktığı yerde ışıklar titrer.'],
 // ---- Seri 1 tamamlama: tek aşamalı Yaygın kartların evrimleri (Nadir) ----
 [71,'Magmakanat','fire',1,1,6,10,0,'wsl',[[1,'Kor Kanat'],[3,'Magma Boynuzu','burn']],'Kabuğu açılınca lav rengi kanatları gökyüzünü aydınlatır.'],
 [72,'Dalgadiken','water',1,1,13,0,1,'fs',[[1,'Diken Fırlat'],[3,'Girdap Kalkanı','coin']],'Etrafında dönen akıntılar onu zırh gibi korur.'],
 [73,'Kökpençe','earth',1,1,20,20,2,'lc',[[2,'Kök Yumruğu'],[3,'Orman Gazabı','heal']],'Sırtındaki fidan her bahar biraz daha büyür.'],
 [74,'Yankıkanat','air',1,1,27,-10,0,'w',[[1,'Ses Dalgası'],[3,'Yankı Fırtınası','splash']],'Çığlığı kristal mağaraların duvarlarını titretir.'],
 [75,'Yıldızfener','light',1,1,32,0,0,'wl',[[1,'Işık Huzmesi'],[3,'Yıldız Patlaması','splash']],'Geceleri kuyruğu bir yıldız gibi parlar.'],
 [76,'Siskral','shadow',1,1,37,0,0,'c',[[1,'Sis Pençesi'],[3,'Pus Hükmü','burn']],'Kristal tacı sisli mezarlığın kralı olduğunu gösterir.'],
 [77,'Korkobra','fire',1,1,41,0,1,'t',[[1,'Kor Isırık'],[3,'Alev Nefesi','burn']],'Başlığını açtığında çöl gecesi bile ısınır.'],
 [78,'Buzdişi','water',1,1,44,20,1,'f',[[2,'Buz Dişi'],[3,'Kuzey Fırtınası','recoil']],'Buz kristali dişleri hiç erimez.'],
 [79,'Kazmapençe','earth',1,1,48,10,0,'lc',[[1,'Kazı'],[3,'Kristal Kazma','coin']],'Kaskındaki kristal ışığıyla yerin altını aydınlatır.'],
 [80,'Bulutsüzen','air',1,1,52,-10,0,'wt',[[1,'Rüzgâr Süzülüşü'],[3,'Bulut Kasırgası','coin']],'Boynundaki bulut atkısıyla saatlerce süzülür.'],
 [81,'Şamdanruh','light',1,1,56,0,2,'c',[[1,'Mum Işığı'],[3,'Üçlü Alev','heal']],'Üç alevi asla aynı anda sönmez.'],
 [82,'Gölgekuzgun','shadow',1,1,64,-10,0,'wk',[[1,'Gölge Gaga'],[3,'Ay Tutulması Çığlığı','splash']],'Kanat çırptığında tüyleri dumana dönüşür.'],
 // ===================== SERİ 2: METAL ve ZEHİR =====================
 [86,'Pasçık','metal',0,0,0,0,0,'s',[[1,'Diken Batır'],[2,'Pas Yuvarlanması','coin']],'Paslı dikenlerini her sabah demirci ateşinde ısıtır.'],
 [87,'Demirkirpi','metal',1,1,86,0,0,'sl',[[1,'Çivi Yağmuru'],[3,'Kıvılcım Topu','splash']],'Dikenlerinin arasında mavi kıvılcımlar çakar.'],
 [88,'Çelikkale','metal',2,2,87,20,0,'sl',[[2,'Kalkan Darbesi'],[4,'Kale Yıkımı','recoil']],'Sırtındaki küçük kulelerde serçeler yaşar.'],
 [89,'Teneke Serçe','metal',0,0,0,-10,0,'w',[[1,'Gaga Vuruşu'],[2,'Kurmalı Dalış']],'Sırtındaki anahtarı kurulunca bütün gün öter.'],
 [90,'Bıçakkanat','metal',1,1,89,-10,0,'w',[[1,'Kanat Kesiği'],[3,'Bıçak Fırtınası','splash']],'Tüyleri gün ışığında ayna gibi parlar.'],
 [91,'Kılıçkartal','metal',2,2,90,0,0,'wt',[[2,'Çelik Pençe'],[4,'Kılıç Kasırgası','coin']],'Kanatlarındaki her tüy bir kılıçtır.'],
 [92,'Çancık','metal',0,0,0,0,1,'c',[[1,'Tını'],[2,'Çan Sesi','coin']],'Her adımda küçük bir çan sesi duyulur.'],
 [93,'Çanruh','metal',1,1,92,0,1,'c',[[1,'Ses Dalgası'],[3,'Kutsal Çan','heal']],'Manastırın çan kulesinde yüzyıllardır yaşar.'],
 [94,'Gong Lordu','metal',2,2,93,20,2,'lc',[[2,'Tokmak'],[4,'Dev Gong','splash']],'Gongunu bir kez çaldığında dağlar yankılanır.'],
 [95,'Kıskaçcık','metal',0,0,0,0,1,'l',[[1,'Mıknatıs Kıskaç'],[2,'Somun Atışı','coin']],'Kumsalda bulduğu vidaları toplamayı sever.'],
 [96,'Demirkıskaç','metal',1,1,95,20,1,'l',[[2,'Çelik Kıskaç'],[3,'Manyetik Fırtına','splash']],'Fırtınalı gecelerde deniz fenerini korur.'],
 [97,'Kılıç Aslanı','metal',3,0,0,0,0,'lt',[[3,'Kılıç Yelesi'],[4,'Bin Kılıç','splash']],'Yelesindeki kılıçlar düşen kahramanlardan kalmadır.'],
 [98,'Fokurcuk','poison',0,0,0,-10,1,'f',[[1,'Asit Baloncuğu'],[2,'Zehirli Sıçrama','burn']],'Bataklığın en sevimli ama en zehirli iribaşı.'],
 [99,'Asit Kurbağa','poison',1,1,98,0,0,'l',[[1,'Dil Kamçısı'],[3,'Asit Tükürüğü','burn']],'Sırtındaki kabarcıklar patladığında etrafa asit saçar.'],
 [100,'Bataklık Kralı','poison',2,2,99,20,0,'lc',[[2,'Kral Gırtlağı'],[4,'Zehir Seli','splash']],'Bataklığın taşlarından yapılmış tahtında oturur.'],
 [101,'Dikencik','poison',0,0,0,-10,1,'s',[[1,'Diken Batır'],[2,'Zehirli Isırık','burn']],'Yaprakların üstünde yavaşça ama kararlı ilerler.'],
 [102,'Kükürt Kozası','poison',1,1,101,10,1,'s',[[1,'Buhar'],[3,'Kükürt Bulutu','burn']],'İçinde uyurken etrafına zehirli sis yayar.'],
 [103,'Kükürt Güvesi','poison',2,2,102,-10,0,'w',[[2,'Toz Kanat'],[4,'Zehir Fırtınası','splash']],'Kanatlarındaki gözler düşmanlarını korkutur.'],
 [104,'Akrepçik','poison',0,0,0,0,0,'lt',[[1,'Kıskaç'],[2,'İğne','burn']],'Kuyruğundaki tek damla zehirle gurur duyar.'],
 [105,'Asit Akrep','poison',1,1,104,0,0,'lt',[[1,'Çelik Kıskaç'],[3,'Asit İğnesi','burn']],'Kanyonun asit havuzlarında avlanır.'],
 [106,'Ölümkuyruk','poison',2,2,105,10,0,'lt',[[2,'Kristal İğne'],[4,'Ölüm Darbesi','recoil']],'Antik çöl tapınağının bekçisidir.'],
 [107,'Sporcuk','poison',0,0,0,0,2,'c',[[1,'Spor Püskürt'],[2,'Mantar Tozu','coin']],'Utangaçtır, korkunca etrafa spor saçar.'],
 [108,'Sporbulut','poison',1,1,107,10,2,'c',[[2,'Zehirli Spor'],[3,'Spor Bulutu','splash']],'Ormanın en derin yerinde dev mantarların arasında yaşar.'],
 [109,'Bataklık Hidrası','poison',3,0,0,0,0,'lt',[[3,'Üçlü Isırık'],[4,'Asit Gölü','burn']],'Üç başından biri hep uyanıktır.'],
 // ===================== SERİ 3: YENİ ÇİZGİLER (Metal ve Zehir sonra) =====================
 [110,'Korpençe Yavrusu','fire',0,0,0,0,0,'',[[1,'Pati Darbesi'],[2,'Kor Pençe','burn']],'Uykusunda bile pençelerinden kıvılcım çıkar.'],
 [111,'Alev Kaplanı','fire',1,1,110,0,0,'',[[1,'Alevli Atılış'],[2,'Yakıcı Pençe','burn']],'Çizgileri öfkelendikçe daha parlak yanar.'],
 [112,'Volkan Kaplanı','fire',2,2,111,10,0,'',[[1,'Lav Pençesi'],[2,'Volkanik Kükreme','splash']],'Kükrediğinde dağların içindeki lav kıpırdar.'],
 [113,'Alevtilki','fire',0,0,0,-10,0,'',[[1,'Kuyruk Kıvılcımı'],[2,'Alev Sıçraması','coin']],'Kuyruğunu sallayınca etrafa sıcak kıvılcımlar saçar.'],
 [114,'Kızıl Kuyruk','fire',1,1,113,-10,0,'',[[1,'Ateş Kuyruğu'],[2,'Kızıl Dans','burn']],'Ormanda bıraktığı iz geceleri hâlâ parlar.'],
 [115,'Dokuzalev Tilkisi','fire',2,2,114,0,0,'',[[1,'Dokuz Alev'],[2,'Alev Kasırgası','splash']],'Dokuz kuyruğunun her biri ayrı bir alev taşır.'],
 [116,'Kıvılkuş','fire',0,0,0,-10,0,'',[[1,'Gagala'],[2,'Kıvılcım Kanat']],'İlk uçuşunda arkasında küçük bir duman izi bırakır.'],
 [117,'Alevkanat','fire',1,1,116,0,0,'',[[1,'Alev Dalışı'],[2,'Yanan Tüyler','burn']],'Kanat çırptığında havadaki nem buhar olur.'],
 [118,'Güneşyele Kartal','fire',2,2,117,0,0,'',[[1,'Güneş Pençesi'],[2,'Kızıl Gökyüzü','splash']],'Yelesi gün batımının bütün renklerini taşır.'],
 [119,'Kor Kertenkele','fire',0,0,0,0,0,'',[[1,'Sıcak Isırık'],[2,'Kor Tükürüğü','burn']],'Sırtındaki pullar kor gibi kızarır.'],
 [120,'Lav Varanı','fire',1,1,119,10,0,'',[[1,'Lav Kuyruğu'],[2,'Erimiş Isırık','burn']],'Geçtiği taşları yumuşatıp arkasında iz bırakır.'],
 [121,'Magma Basilisk','fire',2,2,120,20,0,'',[[1,'Magma Bakışı'],[2,'Lav Seli','recoil']],'Bakışı kayaları bile kızıl kora çevirir.'],
 [122,'Isıl Yavru','fire',0,0,0,10,0,'',[[1,'Toslama'],[2,'Sıcak Boynuz']],'Boynuzları çıkmadan önce bile alnı sıcacıktır.'],
 [123,'Kor Boğa','fire',1,1,122,20,0,'',[[1,'Kor Hücum'],[2,'Alev Toslaması','recoil']],'Burnundan çıkan duman köyleri uyarır.'],
 [124,'Cehennem Bizonu','fire',2,2,123,20,0,'',[[1,'Cehennem Boynuzu'],[2,'Kızgın Sürü','splash']],'Toynaklarının vurduğu yer günlerce soğumaz.'],
 [125,'Su Samurcuğu','water',0,0,0,0,0,'',[[1,'Su Sıçratma'],[2,'Oyunbaz Dalış','heal']],'Sırtüstü yüzerken karnında taş taşır.'],
 [126,'Akıntı Samuru','water',1,1,125,0,0,'',[[1,'Akıntı Darbesi'],[2,'Girdap Dansı','heal']],'Nehrin en hızlı akıntısında bile rahatça yüzer.'],
 [127,'Gelgit Samuru','water',2,2,126,10,0,'',[[1,'Gelgit Pençesi'],[2,'Dalga Çağrısı','splash']],'Ay doğduğunda denizi kıyıya çağırır.'],
 [128,'Kurbağacık','water',0,0,0,-10,0,'',[[1,'Dil Atışı'],[2,'Su Baloncuğu','coin']],'Nilüferin üstünde bütün gün yağmur bekler.'],
 [129,'Yağmur Kurbağası','water',1,1,128,0,0,'',[[1,'Yağmur Damlası'],[2,'Sıçrayan Dalga','heal']],'Vıraklamasıyla bulutları toplar.'],
 [130,'Sağanak Kurbağası','water',2,2,129,10,0,'',[[1,'Sağanak'],[2,'Fırtına Vıraklaması','splash']],'Sırtındaki küre içinde bir fırtına taşır.'],
 [131,'Mürekkep Yavrusu','water',0,0,0,-10,0,'',[[1,'Mürekkep'],[2,'Dokunaç Sarması','coin']],'Korkunca mor bir bulutun içinde kaybolur.'],
 [132,'Derin Kalamar','water',1,1,131,0,0,'',[[1,'Derin Dokunaç'],[2,'Mürekkep Bulutu','burn']],'Işığın ulaşmadığı yerde kendi ışığını yakar.'],
 [133,'Abis Krakeni','water',2,2,132,20,0,'',[[1,'Gemi Kıran'],[2,'Abis Girdabı','splash']],'Kolları batık gemilerin direklerini sarar.'],
 [134,'Timsahçık','water',0,0,0,0,0,'',[[1,'Küçük Isırık'],[2,'Kuyruk Şaplağı']],'Henüz dişleri çıkıyor ama çok hevesli.'],
 [135,'Nehir Timsahı','water',1,1,134,20,0,'',[[1,'Nehir Isırığı'],[2,'Ölüm Döngüsü','recoil']],'Nehrin dibinde saatlerce kımıldamadan bekler.'],
 [136,'Gelgit Timsahı','water',2,2,135,20,0,'',[[1,'Gelgit Çenesi'],[2,'Dev Dalga','splash']],'Sırtındaki pullar gelgitle birlikte parlar.'],
 [137,'Pırılbalık','water',0,0,0,-10,0,'',[[1,'Pul Parıltısı'],[2,'Kabarcık']],'Güneşli sularda gökkuşağı gibi parlar.'],
 [138,'Dalgabalık','water',1,1,137,0,0,'',[[1,'Dalga Yüzgeci'],[2,'Su Kılıcı','coin']],'Yüzgeçleri dalgaları ikiye böler.'],
 [139,'Okyanus Leviatanı','water',2,2,138,10,0,'',[[1,'Leviatan Yüzgeci'],[2,'Okyanus Gazabı','splash']],'Yüzeye çıktığında deniz bir anlığına susar.'],
 [140,'Buzpengu','water',0,0,0,0,0,'',[[1,'Kayma'],[2,'Buz Topu']],'Buzun üstünde karnı üstünde kaymaya bayılır.'],
 [141,'Kar Penguen','water',1,1,140,10,0,'',[[1,'Kar Fırtınası'],[2,'Buz Gagası','coin']],'Kanat çırptığında etrafı kar taneleri sarar.'],
 [142,'Buzul İmparatoru','water',2,2,141,20,0,'',[[1,'Buzul Kanadı'],[2,'Donduran Hüküm','splash']],'Buzulların kralı, tacı hiç erimeyen buzdandır.'],
 [143,'Kutup Yavrusu','water',0,0,0,10,0,'',[[1,'Pofuduk Pati'],[2,'Kar Yuvarlama','heal']],'Kar yığınlarına atlayıp saklambaç oynar.'],
 [144,'Aurora Ayısı','water',1,1,143,20,0,'',[[1,'Buz Pençesi'],[2,'Aurora Işıltısı','heal']],'Kürkü kutup ışıklarını yansıtır.'],
 [145,'Kuzey Işığı Ayısı','water',2,2,144,20,0,'',[[1,'Kuzey Pençesi'],[2,'Gökyüzü Perdesi','splash']],'Uyandığında gökyüzü yeşile ve mora boyanır.'],
 [146,'Kayakaplumbağa','earth',0,0,0,20,0,'',[[1,'Kabuk Darbesi'],[2,'Filiz Kalkanı','heal']],'Kabuğunun üstünde küçük bir fidan büyütür.'],
 [147,'Dağ Kaplumbağası','earth',1,1,146,20,0,'',[[1,'Kaya Kabuk'],[2,'Dağ Sarsıntısı','heal']],'Sırtındaki ağaçlarda kuşlar yuva yapar.'],
 [148,'Kıta Kaplumbağası','earth',2,2,147,20,0,'',[[1,'Kıta Darbesi'],[2,'Yer Sarsıntısı','splash']],'Sırtında koca bir ormanla yavaşça yürür.'],
 [149,'Kök Kirpi','earth',0,0,0,0,0,'',[[1,'Yaprak Diken'],[2,'Yuvarlanma','coin']],'Dikenlerinin arasından yapraklar fışkırır.'],
 [150,'Diken Kirpi','earth',1,1,149,0,0,'',[[1,'Diken Yağmuru'],[2,'Kök Kalkanı','heal']],'Korkunca dikenleri ağaç dalları gibi uzar.'],
 [151,'Ormantaşı Kirpisi','earth',2,2,150,10,0,'',[[1,'Taş Diken'],[2,'Orman Fırtınası','splash']],'Dikenleri kristalleşmiş ağaç kökleridir.'],
 [152,'Kılkeçi','earth',0,0,0,0,0,'',[[1,'Toslama'],[2,'Boynuz Sıçrayışı']],'Kayalıklarda hiç düşmeden zıplar.'],
 [153,'Kayakeçisi','earth',1,1,152,10,0,'',[[1,'Kaya Boynuz'],[2,'Uçurum Atlayışı','coin']],'Dik yamaçlarda yaşar, yosunla beslenir.'],
 [154,'Zirve Koçu','earth',2,2,153,20,0,'',[[1,'Zirve Boynuzu'],[2,'Çığ Hücumu','recoil']],'Dağın zirvesinde yalnız başına nöbet tutar.'],
 [155,'Taşpalamut','earth',0,0,0,10,0,'',[[1,'Burun Darbesi'],[2,'Toprak Eşme']],'Palamut ararken toprağı karış karış eşer.'],
 [156,'Dağ Domuzu','earth',1,1,155,20,0,'',[[1,'Diş Hücumu'],[2,'Kaya Kırma','recoil']],'Yolundaki ağaçları devirerek ilerler.'],
 [157,'Granit Yaban Domuzu','earth',2,2,156,20,0,'',[[1,'Granit Diş'],[2,'Heyelan','splash']],'Derisi granit kadar serttir.'],
 [158,'Kumcuk Akrep','earth',0,0,0,0,0,'',[[1,'Kıskaç'],[2,'Kum Sokması','burn']],'Kumun altına gömülüp sadece gözlerini çıkarır.'],
 [159,'Kumfırtına Akrebi','earth',1,1,158,0,0,'',[[1,'Kum Kıskacı'],[2,'Kum Fırtınası','splash']],'Kuyruğunu döndürünce küçük bir kum fırtınası kopar.'],
 [160,'Çöl Akrebi','earth',2,2,159,10,0,'',[[1,'Çöl İğnesi'],[2,'Kavurucu Sokma','burn']],'Çölün en sıcak saatinde avlanır.'],
 [161,'Toprakfare','earth',0,0,0,-10,0,'',[[1,'Kemirme'],[2,'Tünel Kazma','coin']],'Mağarada parlayan kristalleri biriktirir.'],
 [162,'Kaya Sıçanı','earth',1,1,161,0,0,'',[[1,'Kristal Diş'],[2,'Taş Atışı']],'Dişleriyle kayaları bile oyabilir.'],
 [163,'Dağ Sıçanı','earth',2,2,162,10,0,'',[[1,'Kristal Pençe'],[2,'Mağara Çöküşü','splash']],'Sırtında büyüyen kristaller mağarayı aydınlatır.'],
 [164,'Esintikuş','air',0,0,0,-10,0,'',[[1,'Gagala'],[2,'Esinti','heal']],'Rüzgârın estiği yöne neşeyle uçar.'],
 [165,'Rüzgâr Kırlangıcı','air',1,1,164,-10,0,'',[[1,'Hızlı Dalış'],[2,'Rüzgâr Kesiği','coin']],'Fırtınadan önce alçaktan uçar.'],
 [166,'Kasırga Kırlangıcı','air',2,2,165,0,0,'',[[1,'Kasırga Kanat'],[2,'Bıçak Rüzgârı','splash']],'Kanatlarının arkasında kasırgalar doğar.'],
 [167,'Yusufçuk','air',0,0,0,-10,0,'',[[1,'Kanat Vızıltısı'],[2,'Hızlı Dokunuş']],'Çiçeklerin arasında havada asılı kalır.'],
 [168,'Rüzgâr Yusufçuğu','air',1,1,167,-10,0,'',[[1,'Kanat Kesiği'],[2,'Rüzgâr Girdabı','coin']],'Kanatları gün ışığında cam gibi parlar.'],
 [169,'Gök Yusufçuk','air',2,2,168,0,0,'',[[1,'Gök Kanadı'],[2,'Işıltılı Fırtına','splash']],'Uçtuğu yerde gökyüzünde altın çizgiler kalır.'],
 [170,'Uçurtma Balığı','air',0,0,0,0,0,'',[[1,'Süzülme'],[2,'Bulut Sıçrayışı','heal']],'Bulutların arasında denizdeymiş gibi yüzer.'],
 [171,'Bulut Vatozu','air',1,1,170,0,0,'',[[1,'Bulut Kanadı'],[2,'Şimşek Kuyruk','coin']],'Kanatlarının altında küçük bulutlar taşır.'],
 [172,'Gök Vatozu','air',2,2,171,10,0,'',[[1,'Gök Süzülüşü'],[2,'Gökyüzü Dalgası','splash']],'Gün batımında gökyüzünü bir uçtan bir uca geçer.'],
 [173,'Kuğucuk','light',0,0,0,0,0,'',[[1,'Parıltı'],[2,'Işık Tüyü','heal']],'Başının üstünde küçük bir ışık halesi taşır.'],
 [174,'Işık Kuğusu','light',1,1,173,0,0,'',[[1,'Işık Kanadı'],[2,'Kutsal Dalga','heal']],'Gölde yüzdüğünde su altın rengine döner.'],
 [175,'Gökkuşağı Kuğusu','light',2,2,174,10,0,'',[[1,'Gökkuşağı Kanadı'],[2,'Renk Selası','splash']],'Kanatlarını açınca yedi renk birden doğar.'],
 [176,'Yıldız Tayı','light',0,0,0,0,0,'',[[1,'Toynak'],[2,'Yıldız Tozu','heal']],'Yelesinde küçük yıldızlar parlar.'],
 [177,'Işık Atı','light',1,1,176,10,0,'',[[1,'Işık Toynağı'],[2,'Parlak Hücum','coin']],'Gece koştuğunda arkasında ışıklı bir yol kalır.'],
 [178,'Güneş Aygırı','light',2,2,177,20,0,'',[[1,'Güneş Toynağı'],[2,'Güneş Patlaması','splash']],'Kanatlarını açtığında şafak söker.'],
 [179,'Altıntavşan','light',0,0,0,-10,0,'',[[1,'Zıplama'],[2,'Altın Kulak','coin']],'Buğday tarlalarında güneşle birlikte uyanır.'],
 [180,'Gündoğumu Tavşanı','light',1,1,179,0,0,'',[[1,'Gündoğumu Tekmesi'],[2,'Şafak Işını','heal']],'Her sabah güneşi ilk o selamlar.'],
 [181,'Güneş Tavşanı','light',2,2,180,10,0,'',[[1,'Güneş Sıçrayışı'],[2,'Altın Hale','splash']],'Kulaklarındaki ışık bütün vadiyi aydınlatır.'],
 [182,'Işıkböceği','light',0,0,0,-10,0,'',[[1,'Işık Yanıp Sönme'],[2,'Parlak Toz']],'Yaprakların üstünde yavaşça ama mutlu ilerler.'],
 [183,'Parıltı Kelebeği','light',1,1,182,-10,0,'',[[1,'Pul Işığı'],[2,'Göz Kamaştıran','coin']],'Kanatlarının tozu dokunduğu yeri parlatır.'],
 [184,'Şafak Kelebeği','light',2,2,183,0,0,'',[[1,'Şafak Kanadı'],[2,'Işık Fırtınası','heal']],'Kanatlarını açtığında gece biter.'],
 [185,'Kristal Kertenkele','light',0,0,0,0,0,'',[[1,'Kristal Isırık'],[2,'Prizma Işını','coin']],'Pulları ışığı yedi renge böler.'],
 [186,'Prizma Kertenkele','light',1,1,185,10,0,'',[[1,'Prizma Pençesi'],[2,'Kırılan Işık','splash']],'Sırtındaki kristaller güneşte şarkı söyler.'],
 [187,'Gökkuşağı Ejderi','light',2,2,186,10,0,'',[[1,'Renk Pençesi'],[2,'Gökkuşağı Nefesi','splash']],'Nefesi şelaleleri gökkuşağına çevirir.'],
 [188,'Gölge Pumacık','shadow',0,0,0,0,0,'',[[1,'Sinsi Pati'],[2,'Gölge Atılışı','coin']],'Ay ışığında gözleri iki mor yıldız gibi parlar.'],
 [189,'Gece Puması','shadow',1,1,188,0,0,'',[[1,'Gece Pençesi'],[2,'Karanlık Sıçrayış','burn']],'Harabelerin arasında sessizce avlanır.'],
 [190,'Tutulma Puması','shadow',2,2,189,10,0,'',[[1,'Tutulma Pençesi'],[2,'Kâbus Kükremesi','splash']],'Kükrediğinde ay bir anlığına kararır.'],
 [191,'Kâbus Tayı','shadow',0,0,0,0,0,'',[[1,'Ürkek Toynak'],[2,'Gölge Kişnemesi','coin']],'Kızıl ay doğunca harabelerde dolaşır.'],
 [192,'Kâbus Atı','shadow',1,1,191,10,0,'',[[1,'Kâbus Toynağı'],[2,'Karanlık Dörtnal','burn']],'Toynak sesleri uyuyanların rüyasına girer.'],
 [193,'Karabasan Aygırı','shadow',2,2,192,20,0,'',[[1,'Karabasan'],[2,'Kara Kanat Hücumu','recoil']],'Göğsünün üstüne oturduğu kişi sabaha kadar uyanamaz.'],
 [194,'Yarasacık','shadow',0,0,0,-10,0,'',[[1,'Çığlık'],[2,'Gece Isırığı','coin']],'Mağaranın tavanında baş aşağı uyur.'],
 [195,'Gece Yarasası','shadow',1,1,194,-10,0,'',[[1,'Gölge Kanat'],[2,'Kan Ayı','burn']],'Kızıl ay gecelerinde sürüsünü yönetir.'],
 [196,'Tutulma Yarasası','shadow',2,2,195,0,0,'',[[1,'Tutulma Kanadı'],[2,'Karanlık Çığlık','splash']],'Kanatlarını açtığında güneş tutulur.'],
 [197,'Örümcekçik','shadow',0,0,0,-10,0,'',[[1,'Ağ At'],[2,'Zehirli Diş','burn']],'Ağlarını mor çiçeklerin arasına örer.'],
 [198,'Gölge Örümceği','shadow',1,1,197,0,0,'',[[1,'Gölge Ağı'],[2,'Pençe Bacak','splash']],'Ağları ay ışığında bile görünmez.'],
 [199,'Karanlık Dokuyucu','shadow',2,2,198,10,0,'',[[1,'Karanlık Ağ'],[2,'Kâbus Dokuması','burn']],'Bütün ormanı tek bir ağla sarabilir.'],
 [200,'Kuzguncuk','shadow',0,0,0,-10,0,'',[[1,'Gaga Darbesi'],[2,'Uğursuz Bakış','coin']],'Mezar taşlarının üstünde meraklı meraklı bekler.'],
 [201,'Sis Kuzgunu','shadow',1,1,200,0,0,'',[[1,'Sis Kanadı'],[2,'Kara Tüyler','burn']],'Uçtuğu yerde sis yoğunlaşır.'],
 [202,'Kara Fırtına Kuzgunu','shadow',2,2,201,10,0,'',[[1,'Fırtına Gagası'],[2,'Kara Fırtına','splash']],'Kanat çırptığında gökyüzü kararır ve şimşek çakar.'],
 [203,'Sis Yılanı','shadow',0,0,0,-10,0,'',[[1,'Sinsi Isırık'],[2,'Sis Sarması','burn']],'Bataklık sisinin içinde görünmeden süzülür.'],
 [204,'Gölge Engereği','shadow',1,1,203,0,0,'',[[1,'Gölge Dişi'],[2,'Karanlık Zehir','burn']],'Pulları mor alevler gibi titrer.'],
 [205,'Boşluk Yılanı','shadow',2,2,204,10,0,'',[[1,'Boşluk Isırığı'],[2,'Hiçlik Girdabı','splash']],'Kıvrıldığı yerde ışık bile kaybolur.'],
 // Seri 3 Efsanevileri
 [206,'Kor Grifon','fire',3,0,0,0,1,'',[[2,'Alev Pençesi'],[4,'Kor Fırtınası','burn']],'Kanatlarını açtığında volkanlar uyanır.'],
 [207,'Fenerli Abis Ejderi','water',3,0,0,10,1,'',[[3,'Fener Işığı'],[4,'Abis Dalgası','splash']],'Karanlık derinlikte tek ışık onun fenerinden gelir.'],
 [208,'Granit Goril','earth',3,0,0,10,2,'',[[3,'Kaya Yumruğu','splash'],[4,'Granit Çığ']],'Göğsüne vurduğunda dağlar yankılanır.'],
 [209,'Kasırga Tüylüyılanı','air',3,0,0,0,1,'',[[2,'Tüy Fırtınası'],[4,'Kasırga Kıvrımı','coin']],'Kıvrıldığı yerde gökyüzü dönmeye başlar.'],
 [210,'Işık Balinası','light',3,0,0,0,1,'',[[3,'Yıldız Şarkısı'],[4,'Göksel Dalga','heal']],'Şarkısı duyulduğunda bulutlar altına boyanır.'],
 [211,'Kâbus Kimerası','shadow',3,0,0,0,1,'',[[2,'Üçlü Isırık'],[4,'Kâbus Kükremesi','coin']],'Üç başı aynı anda uyumaz.'],
 [218,'Çelik Mantikor','metal',3,0,0,10,1,'',[[3,'Çelik Pençe'],[4,'Demir İğne','splash']],'Kanatları dövülmüş çelikten, iğnesi kalkan deler.'],
 [219,'Asit Wyverni','poison',3,0,0,0,1,'',[[2,'Asit Isırığı'],[4,'Zehir Bulutu','burn']],'Dokunduğu dal bir gecede kurur.'],
];
const E1=[1,2,2,3],E2=[2,3,4,4];   // Yaygın, Nadir, Destansı, Efsanevi
const CARDS=RAW.map(([id,name,el,r,stage,from,hpMod,b,f,atks,flv])=>({id,name,el,r,stage,from,b,f,flv,
  hp:RAR[r].hp+TYPE_HP[el]+hpMod*2+(atks.length<2?30:0),   // tek saldırılı kart doldurma yapamaz: +20 can
  ret:Math.max(0,RAR[r].ret+TYPE_RET[el]),
  // enerji nadirlikten gelir: ilk saldırı E1, ikinci (güçlü) saldırı E2 → evrimli kart her zaman daha sert vurur
  atks:atks.map(([e0,n,fx],i)=>{const e=i===0?E1[r]:E2[r];return{e,name:n,fx,dmg:atkDmg(r,i,fx)}})}));
const BY=Object.fromEntries(CARDS.map(c=>[c.id,c]));
const rootOf=c=>c.from?rootOf(BY[c.from]):c;
const N=CARDS.length;
const pad=n=>String(n).padStart(3,'0');
// Seri 1: ilk 6 tür + Metal/Zehir kartları (eski Seri 2, 86-109) · Seri 2: eski Seri 3 (110+)
const setOf=c=>c.id>=110&&c.id<1000?2:1;
const SETS=[1,2];
const setCards=n=>CARDS.filter(c=>setOf(c)===n);
const cno=c=>{const i=setCards(setOf(c)).indexOf(c);return pad(i>=0?i+1:c.id)};
const setN=c=>setCards(setOf(c)).length;   // kart numarası: seri içindeki sıra (yeni eklenenler sona)

const EXA={blast:'Sahaya inince bütün rakiplere 50 hasar',heal:'Sahaya inince kendi kartlarına +70 can, kötü etkileri siler',stand:'Yenilmeden önce bir kez canının yarısıyla ayağa kalkar'};
const EXCOST={copies:3,dust:1500};
const EXD=[[65,7,'Buz Ankası','water','blast',['Buz Tüyü'],['Donduran Fırtına','splash'],'Alevleri söndüğünde buzdan yeniden doğdu.'],
 [66,14,'Altın Deniz Ejderi','light','heal',['Altın Dalga'],['Güneş Gelgiti','heal'],'Gün batımında denizi altına boyar.'],
 [67,21,'Kristal Dev','shadow','stand',['Kristal Yumruk'],['Ametist Çığ','burn'],'Dağın kalbindeki kristaller onu uyandırdı.'],
 [68,28,'Fırtına Ejderi','air','blast',['Şimşek Pençe'],['Gök Gürültüsü','splash'],'Kanat çırptığında gök yarılır.'],
 [69,33,'Gül Geyiği','light','heal',['Çiçek Işığı'],['Gül Aurorası','heal'],'Geçtiği yerde karın üstünde çiçekler açar.'],
 [70,38,'Kızıl Ay Kurdu','fire','stand',['Kor Diş'],['Kızıl Tutulma','burn'],'Kızıl ay doğduğunda uluması dağları titretir.'],
 // Seri 3 EX
 [212,206,'Güneş Grifonu','light','blast',['Işık Pençesi'],['Güneş Patlaması','splash'],'Uyandığında alevleri saf ışığa dönüştü.'],
 [213,207,'Gölge Fener Ejderi','shadow','stand',['Gölge Feneri'],['Hiçlik Dalgası','burn'],'Feneri artık ışık değil karanlık saçar.'],
 [214,208,'Buzul Goril','water','heal',['Buz Yumruğu'],['Buzul Şifası','heal'],'Buzulların kalbinde binlerce yıl uyudu.'],
 [215,209,'Alev Tüylüyılanı','fire','blast',['Alev Tüyü'],['Ateş Kasırgası','splash'],'Tüyleri tutuştuğunda kasırga ateşe döndü.'],
 [216,210,'Ada Balinası','earth','heal',['Orman Şarkısı'],['Yaşam Pınarı','heal'],'Sırtındaki orman yüzyıllar boyunca büyüdü.'],
 [217,211,'Fırtına Kimerası','air','stand',['Şimşek Isırığı'],['Fırtına Kükremesi','splash'],'Üç başı aynı anda şimşek çaktırır.'],
 [220,218,'Veba Mantikoru','poison','blast',['Veba Pençesi'],['Asit İğnesi','burn'],'Çeliği paslanınca zehir damarlarına yayıldı.'],
 [221,219,'Demir Wyvern','metal','stand',['Demir Diş'],['Çelik Topuz','splash'],'Asidi soğuyunca pullarını demir kapladı.']];
const EXC=EXD.map(([id,base,name,el,exa,a1,a2,flv])=>{const B0=BY[base];return{id,base,name,el,exa,flv,ex:1,r:3,stage:0,from:0,b:B0.b,f:B0.f,ret:B0.ret,hp:400,
  atks:[{e:E1[3],name:a1[0],fx:a1[1],dmg:Math.max(10,round5(105-(a1[1]?FX[a1[1]].cost:0)))},{e:E2[3],name:a2[0],fx:a2[1],dmg:Math.max(10,round5(190-(a2[1]?FX[a2[1]].cost:0)))}]}});
EXC.forEach(c=>BY[c.id]=c);
const exOf=c=>EXC.find(x=>x.base===c.id);

// PARLAK KARTLAR: yaratığın kendisi de parlar; normal kartla aynı sayılmaz, ayrı kart ve ayrı evrim çizgisidir.
// Sadece ödüllerden gelir (paketten çıkmaz), normal sürümden %7 güçlüdür. Görsel: img/<id>.jpg ve img/t/<id>.webp (id = 10000 + normal kart no)
const PRL_OFF=10000,PRL_MUL=1.07;
const PRL_SRC=CARDS.filter(c=>setOf(c)===2&&c.r<3).map(c=>c.id);   // Efsanevilerin Parlak görselleri henüz yok   // Parlak sürümü olan kartlar: Seri 3 (eski serilerin Parlak'ları sonra)
const PRL_PACK=.02;   // Seri 3 paketinde en nadir kartın Parlak çıkma şansı (asıl kaynak kuleler)
const PRL=PRL_SRC.map(id=>{const c=BY[id];return{...c,id:PRL_OFF+id,of:id,prl:1,from:c.from?PRL_OFF+c.from:0,
  hp:Math.round(c.hp*PRL_MUL),atks:c.atks.map(a=>({...a,dmg:Math.round(a.dmg*PRL_MUL)}))}});
PRL.forEach(c=>BY[c.id]=c);
const prlOf=c=>BY[PRL_OFF+c.id]||null;

// Ezeli yetenekleri: her birinin kendi oyun tarzı (eski ortak 'can çekme' kaldırıldı)
const EZA={devour:'Tür Yutucu: rakip sahadaki her farklı tür için +%10 güç; vurduğu kartın tür yeteneği 2 tur çalışmaz',
  harvest:'Ruh Hasadı: sahadayken yenilen her kart ona +40 can, yanındakilere +20 can verir; yenilince bir kez son düşen kartını yarı canla geri getirir',
  void:'Boşluk Bakışı: her tur rakibin bir kartını dondurur (o tur saldıramaz); rakibin oynadığı ilk destek kartı boşa gider',
  drain:'Sahadayken her tur rakibin bütün kartlarından 50 can çeker ve kendini iyileştirir',
  mill:'Zamanı Yut: sahaya inince rakibin destesinin en üstündeki 2 kartı yok eder; dolu saldırısı rakibin elinden rastgele 1 kartı desteye geri gönderir',
  leech:'Kan Bağı: vurduğu hasarın yarısı kadar iyileşir; bir kartı yenince en yüksek canı kalıcı olarak +50 artar',
  hush:'Hükümsüz: sahaya inince rakip sahadaki bütün kartların tür yeteneği 2 tur çalışmaz'};const EZDR=50;
const EZC=[[83,'Ezelhan','blood','devour',['Kıyamet Pençesi'],['Tutulma Nefesi','burn'],'Dünyanın başlangıcından önce vardı; altı türü yuttu ve gökyüzünü kararttı.',0,'whts'],
 [84,'Ölüağaç','blood','harvest',['Kemik Dal'],['Çürüyen Orman','splash'],'Bastığı yerde orman küle döner; boynuzlarındaki fenerler kayıp ruhları taşır.',1,'l'],
 [85,'Boşgöz','blood','void',['Boşluk Bakışı'],['Göğün Yarığı','splash'],'Gökyüzündeki yarığın ardından dünyayı izleyen tek göz.',0,'c'],
 [222,'Zamanyiyen','blood','mill',['Kum Dişi'],['Son Saat',''],'Kendi kuyruğunu yutar; her lokmada dünyanın bir saati daha kaybolur.',0,'c'],
 [223,'Kanemici','blood','leech',['Kan Emme'],['Kızıl Girdap','burn'],'Göğsündeki girdap, düşen her savaşçının kanını içine çeker.',0,'c'],
 [224,'Ölüm Süvarisi','blood','hush',['Kara Mızrak'],['Dört Atlının Hücumu','splash'],'Kanlı ay doğduğunda gelir; geçtiği yerde hiçbir güç ayakta kalmaz.',0,'c']].map(([id,name,el,exa,a1,a2,flv,b,f])=>({id,name,el,exa,flv,ex:1,ez:1,r:3,stage:0,from:0,b,f,ret:2,hp:500,
  atks:[{e:E1[3],name:a1[0],dmg:250},{e:E2[3],name:a2[0],...(a2[1]?{fx:a2[1]}:{}),dmg:400}]}));
EZC.forEach(c=>BY[c.id]=c);

const POOL=[0,1,2,3].map(r=>CARDS.filter(c=>c.r===r));
const POOLS=Object.fromEntries(SETS.map(n=>[n,[0,1,2,3].map(r=>CARDS.filter(c=>c.r===r&&setOf(c)===n))]));
const EVO_NEED={1:10,2:20};               // evrim bedeli: temel karttan kaç kopya
const STAGE_W=[1,0.08,0.02];               // paketten çıkma ağırlığı: Temel 1, Evrim 1 çok nadir, Evrim 2 aşırı nadir
const cw=c=>c.r===3?1:STAGE_W[c.stage];

const SHINY={chance:.015};

const LEAGUES=[   // top: bot kart seçimi (havuzun en güçlü yüzde kaçından seçer; 1 = rastgele)
  {n:'Bronz',  min:0,   col:'#c98a54',up:0,   down:.35,mis:.45,gold:0,  reward:0, top:1},
  {n:'Gümüş',  min:200, col:'#c7d2da',up:0,   down:.15,mis:.30,gold:10, reward:1, top:1},
  {n:'Altın',  min:500, col:'#f5c451',up:.10, down:0,  mis:.18,gold:20, reward:2, top:1},
  {n:'Elmas',  min:900, col:'#7fd8ff',up:.25, down:0,  mis:.10,gold:35, reward:3, top:1},
  {n:'Usta',   min:1400,col:'#c27bff',up:.50, down:0,  mis:.03,gold:50, reward:4, top:0.5},
  {n:'Efsane', min:2000,col:'#ff6a5a',up:.65, down:0,  mis:0,  gold:70, reward:5, top:0.35, ex:1},
  {n:'Mitik',  min:2700,col:'#3ee6b5',up:.75, down:0,  mis:0,  gold:90, reward:6, top:0.25, ex:2},
  {n:'Titan',  min:3500,col:'#ffb340',up:.85, down:0,  mis:0,  gold:110,reward:7, top:0.18, ex:3},
  {n:'Ölümsüz',min:4500,col:'#ff3d7f',up:1,   down:0,  mis:0,  gold:140,reward:8, top:0.12, ex:4}
];
const TROPHY={win:30,loss:-18,floorStep:true};   // lig tabanının altına düşülmez
// galibiyet serisi: 2. galibiyetten itibaren ek kupa/altın (4'te sabitlenir)
const STREAK={tr:[0,0,5,10,15],gold:[0,0,10,20,30]};
const strkB=n=>{const k=Math.min(n,4);return{tr:STREAK.tr[k],g:STREAK.gold[k]}};
// zafer sandığı: her 3 galibiyette 1 sandık; içerik lige göre artar
const CHEST={prl:.02,need:3,gold:l=>50+l*15,dust:l=>10+l*5,card:[70,25,4.6,0.4],pack:.10};

const lgOf=t=>{let i=0;LEAGUES.forEach((l,k)=>{if(t>=l.min)i=k});return i};

const GIFT={every:6*3600e3,max:2};

const DQP=[
  {t:'pack',n:2,g:60,d:0},
  {t:'battle',n:3,g:50,d:0},
  {t:'win',n:2,g:80,d:0},
  {t:'hit',n:8,g:60,d:0,el:1},
  {t:'weak',n:5,g:50,d:15},
  {t:'ko',n:8,g:60,d:0},
  {t:'adv',n:1,g:70,d:10}];
const DQB={free:1};

function srnd(seed){let a=seed>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

const SUPK=['fire','water','earth','air','light','shadow','metal','poison','evo','will','feda','bedel'];   // will = İrade: rakip bir tur oynayamaz

const ADV_CH=[['fire','Kor Dağları'],['water','Mercan Denizi'],['earth','Zümrüt Orman'],['air','Bulut Zirvesi'],['light','Işık Tapınağı'],['shadow','Gece Diyarı'],['metal','Demir Kale'],['poison','Zehir Bataklığı']];
const ADV_RULE={none:['Normal savaş',''],hp:['Dayanıklı rakip','Rakip kartları %20 fazla canla başlar'],first:['Pusu','Rakip ilk saldırır'],charged:['Hazırlıklı rakip','Rakip kartları dolu başlar'],burn:['Kızgın zemin','Senin kartların yanık başlar'],boss:['BOSS','Boss %50 fazla canla ve dolu başlar']};
const ADV_P=10;                       // her diyardaki bölüm sayısı (son bölüm boss)
const ADV_N=ADV_CH.length*ADV_P;
const ADV_D=59;   // zorluk eğrisi ilk 6 diyara göre sabit (eski bölümler değişmesin); Demir Kale ve Zehir Bataklığı en zor seviyede
// her diyarın uyanmış boss'u: ilk 6 diyar Seri 1 EX'leri, Demir Kale Demir Wyvern, Zehir Bataklığı Veba Mantikoru
const advEX=ch=>ch<6?EXC[ch]:BY[[220,221][ch-6]];   // diyarın boss'u, o diyarın efsanevisinin uyanmış hali (Demir Kale→Çelik Mantikor'un EX'i)
function advStageX(i){const ch=i-100,[el,cn]=ADV_CH[ch],X=advEX(ch),r=srnd(5000+ch*31);
  const pool=CARDS.filter(c=>c.el===el&&c.r>=1&&c.r<3&&setOf(c)===1);const deck=[];for(let k=0;k<7;k++)deck.push(pool[Math.floor(r()*pool.length)]);deck[1]=X;deck[4]=BY[X.base];
  return{i,ch,p:ADV_P,el,cn,name:`Kadim ${X.name}`,rule:'boss',deck,boss:X,mis:.04,gold:1200,dust:120,pack:2,x:1}}
/* ---------- KÂBUS MODU ----------
   Bitirilen her diyarın 10 bölümünün zor hali (bölüm no 200+). Rakip kartları bir üst evrimde ve daha canlı, son bölümde diyarın Kadim boss'u,
   her diyarda kendine özgü bir kural. Her bölümde 3 yıldız: kazan · hiç kalp kaybetmeden kazan · 90 sn içinde kazan.
   Diyar başına yıldız ödülleri: 10★ 3 paket, 20★ 3 kadim taş, 30★ o türden bir Parlak kart. */
const NM0=200,NM_FAST=90e3;
const NM_RULE={fire:['burn','Kor Yağmuru','Kartların savaşa yanık başlar, rakip %50 fazla canlı'],water:['regen','Gelgit','Rakip kartları her tur başında 15 can yeniler'],
  earth:['hp','Taş Deri','Rakip kartları %60 fazla canla başlar'],air:['storm','Fırtına','Rakip ilk saldırır ve kartları dolu başlar'],
  light:['pure','Kutsal Kalkan','Rakip kartları kötü etki almaz (yanık, zehir, kanama, savunmasız)'],shadow:['nosup','Karanlık','Bu bölümde destek kartı oynayamazsın'],
  metal:['armor','Çelik Zırh','Rakip kartlarına gelen her darbe 15 azalır'],poison:['poison','Zehirli Hava','Kartların savaşa 3 tur zehirli başlar (her tur 10)']};
const NM_MS=[{s:10,pk:3},{s:20,ks:3},{s:30,prl:1}];
const nmUp=c=>{if(!c||c.r>=3)return c;const e=CARDS.find(x=>x.from===c.id);return e||c};
function nmStage(i){const j=i-NM0,b=advStage(j),ch=b.ch,p=b.p,el=b.el,last=p===ADV_P-1,R=NM_RULE[el],X=advEX(ch);
  const deck=b.deck.map(nmUp);let boss=null;if(last){boss=X;deck[1]=X;deck[4]=BY[X.base]}
  return{i,ch,p,el,cn:b.cn,name:last?`Kâbus · Kadim ${X.name}`:`Kâbus · ${b.cn} ${p+1}`,rule:last?'boss':'none',nm:1,nmk:R[0],nmn:R[1],nmd:R[2],
    hpk:R[0]==='hp'?1.6:R[0]==='burn'?1.5:1.25,deck,boss,fld:b.fld,mis:Math.max(.02,b.mis*.4),gold:Math.round((600+90*p)/10)*10,dust:40+6*p,pack:last?2:0,ks:last||p===4?1:0}}
const nmStars=(st,ch)=>{let n=0;for(let p=0;p<ADV_P;p++){const v=(st.nm||{})[ch*ADV_P+p]||0;n+=(v&1)+(v>>1&1)+(v>>2&1)}return n};
const nmOpen=(st,j)=>{const ch=Math.floor(j/ADV_P),p=j%ADV_P;return j>=0&&j<ADV_N&&(st.advC||0)>=(ch+1)*ADV_P&&(p===0||((st.nm||{})[j-1]&1))};
function advStage(i){if(i>=NM0)return nmStage(i);if(i>=100)return advStageX(i);const ch=Math.floor(i/ADV_P),p=i%ADV_P,[el,cn]=ADV_CH[ch],d=Math.min(1,i/ADV_D),r=srnd(1000+i*97),last=p===ADV_P-1;
  const rule=last?'boss':['none','hp','first',ch%2?'burn':'charged','none','charged','hp','first',ch%2?'charged':'burn'][p];
  const pool=CARDS.filter(c=>c.el===el&&c.r<3&&setOf(c)===1),pk=rr=>{const L=pool.filter(c=>c.r===rr);return (L.length?L:pool)[Math.floor(r()*(L.length||pool.length))]};
  const w=[Math.max(.1,.85-1.1*d),.15+.45*d,Math.max(0,.6*d-.05)];
  const deck=[];for(let k=0;k<7;k++){let x=r()*(w[0]+w[1]+w[2]),rr=x<w[0]?0:x<w[0]+w[1]?1:2;if(p===0&&ch===0)rr=0;deck.push(pk(rr))}
  {const n={};deck.forEach((c,k)=>{if((n[c.id]||0)>=2){const free=x=>(n[x.id]||0)<1;let alt=[];for(const rr of [c.r,c.r+1,c.r-1])if(!alt.length)alt=pool.filter(x=>x.r===rr&&free(x));if(alt.length)deck[k]=c=alt[Math.floor(r()*alt.length)]}n[c.id]=(n[c.id]||0)+1})}   // bir kart en fazla 2 kez
  let boss=null;if(last){boss=CARDS.find(c=>c.el===el&&c.r===3)||pool.sort((a,b)=>b.hp-a.hp)[0];deck[1]=boss}
  // ilk geçiş altını 200'den ~1000'e çıkar; diyar ortasında ve sonunda (boss) 1 paket
  return{i,ch,p,el,cn,name:last?`${boss.name}`:`${cn} ${p+1}`,rule,deck,boss,fld:!last&&p%3===2?fldOf(el):null,mis:Math.max(.05,.45-.42*d)-(last?.05:0),gold:Math.round((200+800*d)/10)*10,dust:10+i,pack:last||p===4?1:0}}

const TUT={card:4,evo:5,start:5,perPack:2,packs:3};

const fresh=()=>({gold:ECON.startGold,dust:0,free:ECON.freePacks,owned:{},pity:0,lvl:1,xp:0,trophy:0,bestLg:0,wins:0,losses:0,opened:0,t:0});

/* =====================================================================
   EKONOMİ — sadece bu fonksiyonlar altın, kart, toz, paket vb. değiştirir.
   ===================================================================== */
// Sunucunun sahip olduğu alanlar: istemcinin kaydetme isteği bunları DEĞİŞTİREMEZ.
const ECON_KEYS=['gold','dust','free','owned','shiny','sup','supV','supV2','pity','xp','lvl','opened','trophy','bestLg','topLg','topTr','ls','lsPk','lsR','nm','nmc','wins','losses',
  'streak','lstreak','chest','chests','hist','gift','gt','advC','advV','exB','rqT','dn','dq','rare','tp','uidN','tut','bt','bl',
  'av','bestStk','dnTot','evoN','awkN','ssBest','ach','achC','rq','lgn','lv','ss','ks','tw','twd','dr','drN','drBest','ev','pz','pzN','cbd','mer'];
// İstemcinin değiştirebildiği zararsız alanlar (ayarlar, deste seçimi, ipuçları).
const CLIENT_KEYS=['mv','sv','snd','deck','deck2','decks','dA','dM','dT','shOff','pset','th','sid','t'];
const TUT_CLIENT_MAX=2;            // istemci öğreticiyi en fazla bu adıma kendisi ilerletebilir (hoş geldin → paket aç)
const BATTLE_MIN_MS=20000;          // ödül için savaşın en kısa süresi (istemci hızlı biten savaşta sonucu bu süre dolana kadar bekletir)
const BATTLE_TUT_MIN_MS=8000;
const BATTLE_PER_HOUR=60;           // saatte tam ödüllü savaş sayısı; sonrası ödül oranlı azalır (120'de sıfır), kupa/ilerleme devam eder
const STAT_CAP={hit:40,weak:30,ko:20};
const TZ_OFF=3*3600e3;              // günlük görevler Türkiye saatine göre yenilenir

function uerr(msg){const e=new Error(msg);e.user=true;return e}
const own=(st,id)=>(st.owned&&st.owned[id])||0;
const tutOn=st=>st.tut>0&&st.tut<8;
function roll(odds,rng){let x=rng()*100;for(let i=0;i<4;i++){if((x-=odds[i])<0)return i}return 0}
function drawCard(r,set,rng){const S0=POOLS[POOLS[set]?set:1];while(r>0&&!S0[r].length)r--;const P=S0[r],tot=P.reduce((t,c)=>t+cw(c),0);let x=rng()*tot;for(const c of P){if((x-=cw(c))<0)return c}return P[P.length-1]}
function rollPack(pity,set,rng){
  // Nadir ve Destansı kartların hepsi evrim kartı: çoğu zaman yerine Yaygın (temel) kart gelir
  const out=PACK.slots.map(o=>{const c=drawCard(roll(o,rng),set,rng);return c.stage>0&&rng()>STAGE_W[c.stage]?drawCard(0,set,rng):c});
  let hasL=out.some(c=>c.r===3);const legOk=POOLS[POOLS[set]?set:1][3].length>0;
  if(!legOk)return{out,pity};   // bu seride henüz Efsanevi yok: garanti sayacı değişmez
  if(!hasL&&pity+1>=PACK.pity){out[out.length-1]=drawCard(3,set,rng);hasL=true}
  return{out,pity:hasL?0:pity+1};
}
const copies=(st,c)=>Math.max(0,own(st,rootOf(c).id)-1);   // koleksiyondaki 1 tane hariç fazla kopyalar
function canEvo(st,t){return !!t&&t.stage>0&&!t.ex&&copies(st,t)>=EVO_NEED[t.stage]&&(t.stage<2||own(st,t.from)>0)}
function canAwaken(st,c){const X=c&&exOf(c),ch=c?ADV_CH.findIndex(x=>x[0]===c.el):-1;
  return !!(X&&!own(st,X.id)&&own(st,c.id)>=1+EXCOST.copies&&(st.dust||0)>=EXCOST.dust&&(st.exB||{})[ch])}
function giveSup(st,k,n=1){st.sup=st.sup||{};st.sup[k]=(st.sup[k]||0)+n}
const rndSup=rng=>{const r=rng();return r<.06?'will':r<.11?'feda':r<.18?'bedel':r<.34?'evo':ELS[Math.floor(rng()*ELS.length)]};   // İrade %6, Feda %5, Bedel %7, Evrim %16
function addXp(st,n){let ups=0;st.xp+=n;while(st.xp>=XP.need(st.lvl)){st.xp-=XP.need(st.lvl);st.lvl++;ups++;st.free+=XP.reward.free;st.gold+=XP.reward.gold}return ups}
function noteRare(st,c,now){if(c.r<2)return;st.rare=[{id:c.id,t:now},...(st.rare||[])].slice(0,3)}
function shinyRoll(st,c,rng){const sh=rng()<SHINY.chance,newSh=sh&&!((st.shiny||{})[c.id]>0);if(sh){st.shiny=st.shiny||{};st.shiny[c.id]=(st.shiny[c.id]||0)+1}return{sh,newSh}}
function giftTick(st,now){if(st.gift==null){st.gift=1;st.gt=now}
  if(st.gift>=GIFT.max){st.gt=now;return}
  const n=Math.floor((now-(st.gt||now))/GIFT.every);if(n>0){const add=Math.min(n,GIFT.max-st.gift);st.gift+=add;st.gt+=add*GIFT.every;if(st.gift>=GIFT.max)st.gt=now}}
const dayKey=now=>{const d=new Date(now+TZ_OFF);return d.getUTCFullYear()+'-'+(d.getUTCMonth()+1)+'-'+d.getUTCDate()};
// günlük görevler: gün ve oyuncu numarasından belirlenir (sunucu ve oyun aynı listeyi üretir)
function dqList(st,now){const k=dayKey(now);if(!st.dq||st.dq.day!==k){
    const r=srnd([...k].reduce((a,c)=>a*31+c.charCodeAt(0),7)+(st.uidN||0));
    const idx=[...DQP.keys()].sort(()=>r()-.5).slice(0,3);
    const els=[...new Set(CARDS.filter(c=>own(st,c.id)>0).map(c=>c.el))].sort();
    st.dq={day:k,bonus:0,l:idx.map(i=>({i,p:0,c:0,el:DQP[i].el?els[Math.floor(r()*els.length)]||'fire':null}))}}
  return st.dq}
function dqInc(st,t,el,inc,now){const q=dqList(st,now);q.l.forEach(m=>{const D=DQP[m.i];if(D.t!==t||m.p>=D.n)return;if(D.el&&m.el!==el)return;m.p=Math.min(D.n,m.p+inc)})}
function tutRig(st,out){if(!(st.tut>=2&&st.tut<5&&(st.tp||0)<TUT.packs))return out;for(let k=0;k<TUT.perPack;k++)out[k]=BY[TUT.card];st.tp=(st.tp||0)+1;if(st.tp>=TUT.packs)st.tut=5;return out}

// Eksik alanları tamamlar, zamanla gelen şeyleri (hediye, günlük görev) günceller. Her işlemden önce çalışır.
function normalize(st,ctx){const F=fresh();for(const k in F)if(st[k]==null)st[k]=F[k];
  if(typeof st.owned!=='object'||!st.owned)st.owned={};
  // macera diyar başına 5'ten 10 bölüme çıktı: eski ilerleme yeni numaralandırmaya taşınır
  if(st.advV!==2){const c=st.advC||0;st.advC=Math.min(ADV_N,Math.floor(c/5)*ADV_P+(c%5)*2);st.advV=2}
  if(st.uidN==null)st.uidN=ctx.uid!=null?((ctx.uid*7919+13)%1e6):Math.floor(ctx.rng()*1e6);
  if(st.supV===1&&!st.supV2){giveSup(st,'metal',1);giveSup(st,'poison',1);st.supV2=1}
  if(st.supV!==1){st.sup=st.sup||{};giveSup(st,'evo',2);ELS.forEach(e=>giveSup(st,e,1));st.supV=1}
  if(st.tut==null){if(!Object.keys(st.owned).length&&!st.opened){st.tut=1;st.tp=0;st.th=0;st.owned={[TUT.card]:TUT.start}}else st.tut=9}
  giftTick(st,ctx.now);dqList(st,ctx.now);return st}

// İstemci kaydını sunucudakine güvenli şekilde katar: sadece CLIENT_KEYS ve öğreticinin ilk adımları.
function mergeClient(st,data){for(const k of CLIENT_KEYS)if(data[k]!==undefined)st[k]=data[k];
  if(Number.isInteger(data.tut)&&data.tut>st.tut&&data.tut<=TUT_CLIENT_MAX)st.tut=data.tut;
  if(Array.isArray(st.deck2))st.deck2=st.deck2.slice(0,30);if(Array.isArray(st.deck))st.deck=st.deck.slice(0,30);
  if(st.decks!==undefined){st.decks=Array.isArray(st.decks)?st.decks.slice(0,8).map((d,i)=>({n:String(d&&d.n||('Deste '+(i+1))).slice(0,20),k:Array.isArray(d&&d.k)?d.k.slice(0,30).filter(x=>Number.isInteger(x)||(typeof x==='string'&&x.length<24)):[]})):[]}
  for(const f of ['dA','dM','dT'])if(st[f]!==undefined&&!(Number.isInteger(st[f])&&st[f]>=0&&st[f]<8))st[f]=0;
  return st}

function battleEnd(st,p,ctx){const bt=st.bt,now=ctx.now;
  if(!bt||bt.id!==p.id)throw uerr('Bu savaş sunucuda bulunamadı. Yeni bir savaş başlat.');
  st.bt=null;const win=!!p.win,el=now-bt.t0;
  if(bt.mode!=='cboss'&&el<(bt.tut?BATTLE_TUT_MIN_MS:BATTLE_MIN_MS))throw uerr('Savaş çok kısa sürdü, sonuç kaydedilmedi.');
  // vuruş / zayıf vuruş / KO sayıları oyundan gelir: makul sınırla kırpılır
  const S0=p.stats||{},hit=S0.hit&&typeof S0.hit==='object'?S0.hit:{};let ht=0;
  for(const e of Object.keys(hit)){if(!ELS.includes(e)&&e!=='blood')continue;const n=Math.max(0,Math.min(STAT_CAP.hit-ht,Math.floor(+hit[e]||0)));ht+=n;if(n)dqInc(st,'hit',e,n,now)}
  const wk=Math.max(0,Math.min(STAT_CAP.weak,Math.floor(+S0.weak||0))),ko=Math.max(0,Math.min(STAT_CAP.ko,Math.floor(+S0.ko||0)));
  if(wk)dqInc(st,'weak',null,wk,now);if(ko)dqInc(st,'ko',null,ko,now);
  dqInc(st,'battle',null,1,now);if(win)dqInc(st,'win',null,1,now);
  if(bt.mode!=='friend'){const hm={};for(const e of ELS)hm[e]=Math.max(0,Math.min(STAT_CAP.hit,Math.floor(+hit[e]||0)));evInc(st,now,hm,win,ko)}
  if(bt.mode==='friend')return{mode:'friend',win,opp:bt.fr||null};
  if(bt.mode==='draft'){const d=st.dr;if(!d||d.done)return{mode:'draft',win};if(win)d.w++;else d.l++;if(d.w>=DRAFT.maxW||d.l>=DRAFT.maxL)d.done=1;return{mode:'draft',win,w:d.w,l:d.l,done:d.done}}
  if(bt.mode==='cboss'){const dmg=Math.max(0,Math.min(CB.cap,300+Math.floor(el*.12),Math.floor(+p.dmg||0))),g=Math.round((30+dmg/20)/5)*5;st.gold+=g;return{mode:'cboss',win,dmg,g,cw:bt.cw}}
  st.bl=(st.bl||[]).filter(t=>now-t<3600e3);
  const nb=st.bl.length,rf=nb<BATTLE_PER_HOUR?1:Math.max(0,Math.round((1-(nb-BATTLE_PER_HOUR+1)/BATTLE_PER_HOUR)*100)/100);
  st.bl.push(now);if(st.bl.length>3*BATTLE_PER_HOUR)st.bl=st.bl.slice(-3*BATTLE_PER_HOUR);
  const sc=v=>Math.round(v*rf);
  if(bt.mode==='tower'&&bt.tw){const rng=ctx.rng,{el,f}=bt.tw,T0=towerStage(el,f),first=f>=twDone(st,el),R={mode:'tower',win,el,f,first:win&&first,ss:0,ks:0,g:0,pk:0,prl:0,rf,rep:0};
    if(!win){R.g=sc(10);st.gold+=R.g;return R}
    if(first){st.tw=st.tw||{};st.tw[el]=f+1;R.ss=sc(T0.ss);R.g=sc(T0.gold);R.ks=T0.ks?Math.max(1,sc(T0.ks)):0;
      if(T0.boss&&rf>=.5){R.prl=givePrlEl(st,rng,el)||givePrl(st,rng);if(!R.prl){R.pk=1;st.free++}}
      if(T0.pk){const n=Math.floor(T0.pk*rf+.5);R.pk+=n;st.free+=n}}
    else{const d=dayKey(now),left=twLeft(st,now);R.left=left;if(left>0){st.twd={day:d,n:(st.twd&&st.twd.day===d?st.twd.n:0)+1};R.rep=1;R.left=left-1;
      R.ss=sc(Math.ceil(T0.ss/3));R.g=sc(Math.round(T0.gold/4));if(T0.boss&&rng()<TOWER.ksRep*rf)R.ks=1;if(T0.boss&&rng()<TOWER.prlRep*rf)R.prl=givePrlEl(st,rng,el)}}
    if(R.ss)giveSS(st,el,R.ss);if(R.ks)giveKS(st,el,R.ks);st.gold+=R.g;return R}
  if(bt.mode==='adv'&&bt.adv>=NM0){const s0=nmStage(bt.adv),j=bt.adv-NM0,nm=st.nm=st.nm||{},had=nm[j]||0,first=win&&!(had&1);
    const stars=win?1|(p.nh?2:0)|(p.fast&&now-bt.t0<=NM_FAST+30e3?4:0):0,R={mode:'adv',nm:1,win,adv:bt.adv,first,stars,had,pk:0,du:0,ks:0,el:s0.el,rf,ms:[]};
    R.g=sc(win?(first?s0.gold:Math.round(s0.gold/4)):10);st.gold+=R.g;if(win)nm[j]=had|stars;
    if(first){R.du=sc(s0.dust);st.dust+=R.du;if(s0.pack){R.pk=Math.floor(s0.pack*rf+.5);st.free+=R.pk}if(s0.ks&&rf>=.5){R.ks=s0.ks;giveKS(st,s0.el,R.ks)}}
    const ch=s0.ch,tot=nmStars(st,ch);st.nmc=st.nmc||{};NM_MS.forEach((m,k)=>{if(tot>=m.s&&!((st.nmc[ch]||0)&(1<<k))){st.nmc[ch]=(st.nmc[ch]||0)|(1<<k);
      if(m.pk)st.free+=m.pk;if(m.ks)giveKS(st,s0.el,m.ks);const prl=m.prl?givePrlEl(st,ctx.rng||Math.random,s0.el):0;R.ms.push({s:m.s,pk:m.pk||0,ks:m.ks||0,prl})}});
    R.tot=tot;if(win)dqInc(st,'adv',null,1,now);return R}
  if(bt.mode==='adv'){const st0=advStage(bt.adv),first=st0.x?!(st.exB||{})[st0.ch]:bt.adv>=(st.advC||0),R={mode:'adv',win,adv:bt.adv,first:win&&first,pk:0,du:0,sup:null,rf};
    R.g=sc(win?(first?st0.gold:Math.round(st0.gold/4)):10);st.gold+=R.g;
    if(R.first){R.du=sc(st0.dust);st.dust+=R.du;if(st0.x){st.exB=st.exB||{};st.exB[st0.ch]=1}else st.advC=bt.adv+1;if(st0.pack){R.pk=Math.floor(st0.pack*rf+.5);st.free+=R.pk}if(rf>=.5){R.sup=st0.x||st0.p===ADV_P-1?'evo':st0.el;giveSup(st,R.sup)}}
    if(win)dqInc(st,'adv',null,1,now);return R}
  const R={mode:'arena',win,rf},lg0=lgOf(st.trophy||0),floor=LEAGUES[lg0].min;R.lg0=lg0;R.g=sc(win?ECON.win+LEAGUES[lg0].gold:ECON.loss);st.gold+=R.g;
  // Özel Kural / Yetenek Arenası: sadece altın; kupa, seri, sandık ve sezon puanı değişmez
  if(bt.sp){Object.assign(R,{sp:bt.sp,dt:0,sb:null,chest:0,lost:0,lg1:lg0,reward:0,trophy:st.trophy||0,streak:st.streak||0,chestP:st.chest||0});return R}
  R.dt=win?TROPHY.win:Math.max(TROPHY.loss,floor-(st.trophy||0));R.sb=null;R.chest=0;R.lost=0;
  if(win){st.streak=(st.streak||0)+1;if(st.streak>(st.bestStk||0))st.bestStk=st.streak;const sb=strkB(st.streak);if(sb.tr||sb.g){const sg=sc(sb.g);R.sb={n:st.streak,tr:sb.tr,g:sg};R.dt+=sb.tr;R.g+=sg;st.gold+=sg}
    if(rf>=1||Math.random()<rf)st.chest=(st.chest||0)+1;if(st.chest>=CHEST.need){st.chest-=CHEST.need;st.chests=(st.chests||0)+1;R.chest=1}}
  else{R.lost=st.streak||0;st.streak=0}
  st.lstreak=win?0:(st.lstreak||0)+1;   // üst üste arena yenilgisi: 3 ve üstünde sıradaki rakip kolaylaşır
  st.trophy=Math.max(0,(st.trophy||0)+R.dt);if(win)st.wins++;else st.losses++;
  st.hist=[...(st.hist||[]),{w:win?1:0,dt:R.dt}].slice(-5);
  R.tutEnd=0;if(st.tut===6){st.tut=8;st.free++;R.tutEnd=1}
  R.lg1=lgOf(st.trophy);R.reward=0;if(R.lg1>(st.bestLg||0)){for(let k=(st.bestLg||0)+1;k<=R.lg1;k++)R.reward+=LEAGUES[k].reward;st.free+=R.reward;st.bestLg=R.lg1}st.topTr=Math.max(st.topTr||0,st.trophy||0);st.lsPk=Math.max(st.lsPk||0,R.lg1);st.topLg=Math.max(st.topLg||0,R.lg1);
  R.trophy=st.trophy;R.streak=st.streak||0;R.chestP=st.chest||0;return R}

// Bitmeden terk edilen arena savaşı yenilgi sayılır (kaybedeceğini görünce sayfayı yenileyip kaçmayı önler).
function forfeit(st,now){const bt=st.bt;st.bt=null;if(bt&&bt.mode==='draft'&&st.dr&&!st.dr.done){st.dr.l++;if(st.dr.l>=DRAFT.maxL)st.dr.done=1;return{dr:1}}if(!bt||bt.mode!=='arena'||bt.tut||bt.sp)return null;
  const lg0=lgOf(st.trophy||0),floor=LEAGUES[lg0].min,dt=Math.max(TROPHY.loss,floor-(st.trophy||0));
  st.trophy=Math.max(0,(st.trophy||0)+dt);st.losses++;st.streak=0;st.lstreak=(st.lstreak||0)+1;st.hist=[...(st.hist||[]),{w:0,dt}].slice(-5);return{dt}}

// Tek giriş noktası: a = işlem adı, p = parametreler, ctx = {rng, now, uid?, friendOk?}
// ödülden Parlak kart: Temel basamaktan, nadirlik ağırlığı sandıkla aynı
function givePrl(st,rng){const P=PRL.filter(c=>c.stage===0);if(!P.length)return 0;const r=roll(CHEST.card,rng);let L=P.filter(c=>c.r===r);if(!L.length)L=P;
  const c=L[Math.floor(rng()*L.length)];st.owned[c.id]=own(st,c.id)+1;return c.id}
function givePrlEl(st,rng,el){const P=PRL.filter(c=>c.stage===0&&c.el===el);if(!P.length)return 0;const c=P[Math.floor(rng()*P.length)];st.owned[c.id]=own(st,c.id)+1;return c.id}

/* ---------- 30 GÜNLÜK GİRİŞ ÖDÜLLERİ ----------
   Her gün (Türkiye saatiyle) bir kez alınır. Kaçırılan gün sıfırlamaz, takvim kaldığı yerden devam eder.
   30. gün alınınca takvim baştan başlar. g altın · d toz · pk paket · sup destek ('rnd' rastgele) · ss ruh taşı · ks kadim taş (rastgele tür) */
const LOGIN=[{g:100},{d:30},{sup:'evo'},{g:150},{ss:3},{d:50},{pk:1},
  {g:200},{sup:'rnd'},{ss:5},{g:250},{d:80},{sup:'rnd'},{pk:2},
  {ks:1},{g:300},{d:100},{ss:8},{sup:'will'},{pk:2},{g:400},
  {d:120},{ss:10},{sup:'rnd'},{ks:2},{g:500},{pk:3},{d:150},{ss:15},
  {pk:5,g:1000,prl:1,big:1}];
const loginCan=(st,now)=>!st.lgn||st.lgn.k!==dayKey(now);
function loginClaim(st,rng,now){if(!loginCan(st,now))throw uerr('Bugünün giriş ödülünü zaten aldın.');
  const L=st.lgn||{d:0,c:0},day=L.d,R=LOGIN[day],out={day:day+1};
  if(R.g){st.gold+=R.g;out.g=R.g}if(R.d){st.dust+=R.d;out.d=R.d}if(R.pk){st.free+=R.pk;out.pk=R.pk}
  if(R.sup){const k=R.sup==='rnd'?rndSup(rng):R.sup;giveSup(st,k);out.sup=k}
  if(R.ss){const e=ELS[Math.floor(rng()*ELS.length)];giveSS(st,e,R.ss);out.ss={el:e,n:R.ss}}
  if(R.ks){const e=ELS[Math.floor(rng()*ELS.length)];giveKS(st,e,R.ks);out.ks={el:e,n:R.ks}}
  if(R.prl){const id=givePrl(st,rng);if(id)out.prl=id;else{const e=ELS[Math.floor(rng()*ELS.length)];giveKS(st,e,2);out.ks={el:e,n:2}}}
  st.lgn={d:day+1>=LOGIN.length?0:day+1,c:(L.c||0)+(day+1>=LOGIN.length?1:0),k:dayKey(now)};return out}

/* ---------- SEVİYE SİSTEMİ (son evrim kartları) ----------
   Evrimi olmayan kartlar (son evrimler, Efsanevi, EX, Parlak son evrimler) 10 seviyeye kadar yükselir.
   Her seviye +%3 hasar, +%2 can. Bedel: kartın türünden ruh taşı + altın; Efsanevi ve EX ayrıca kadim taş ister.
   Seviye sadece oyuncunun kendi kartlarına (ve arkadaş maçında arkadaşın kartlarına) uygulanır; botlar normal değerlerle oynar. */
const LV={max:10,dmg:.03,hp:.02,ss:[5,8,12,16,20,25,30,35,40,50],gold:[200,300,400,500,700,900,1100,1400,1700,2000],ks:[1,1,1,2,2,2,3,3,4,5]};
const hasEvo=new Set();CARDS.forEach(c=>{if(c.from)hasEvo.add(c.from)});PRL.forEach(c=>{if(c.from)hasEvo.add(c.from)});
const lvable=c=>!!c&&!c.ez&&!hasEvo.has(c.id);
const lvOf=(st,id)=>Math.max(0,Math.min(LV.max,Math.floor(+((st.lv||{})[id])||0)));
const lvCost=(c,L)=>L>=LV.max?null:{ss:LV.ss[L],g:LV.gold[L],ks:c.r>=3?LV.ks[L]:0};
const LVC={};
function lvCard(c,L){if(!c||!(L>0))return c;const k=c.id+'_'+L;if(LVC[k])return LVC[k];
  return LVC[k]={...c,lv:L,hp:round5(c.hp*(1+LV.hp*L)),atks:c.atks.map(a=>({...a,dmg:Math.round(a.dmg*(1+LV.dmg*L))}))}}
function giveSS(st,el,n){st.ss=st.ss||{};st.ss[el]=(st.ss[el]||0)+n}
function giveKS(st,el,n){st.ks=st.ks||{};st.ks[el]=(st.ks[el]||0)+n}
function canLv(st,c){if(!lvable(c)||!(own(st,c.id)>0))return false;const C=lvCost(c,lvOf(st,c.id));if(!C)return false;
  return ((st.ss||{})[c.el]||0)>=C.ss&&(st.gold||0)>=C.g&&((st.ks||{})[c.el]||0)>=C.ks}

/* ---------- TÜR KULELERİ ----------
   8 türün her biri için 30 katlı kule. Her 5. kat boss (o türün Efsanevisi), son kat o türün en güçlü bossu (varsa EX).
   Bot kartları oyuncununkilerle aynı değerdedir: zorluk sadece deste kalitesi ve yapay zekâdan gelir.
   İlk geçiş: ruh taşı + altın; boss katı: kadim taş ve Parlak kart (o türde Parlak yoksa paket).
   Geçilmiş katlar tekrar oynanabilir: günde TOWER.daily tekrar ödüllü (taşın üçte biri, altının dörtte biri, boss'ta küçük Parlak şansı). */
const TOWER={floors:100,boss:5,big:25,daily:10,prlRep:.08,ksRep:.25};
const twBoss=f=>f%TOWER.boss===TOWER.boss-1;          // her 5. kat: mini boss (o türün Seri 3 son evrimlerinden)
const twBig=f=>f%TOWER.big===TOWER.big-1;             // her 25. kat: güçlü boss (Efsanevi / EX)
const twMini=el=>{const L=CARDS.filter(c=>c.el===el&&setOf(c)===2&&c.stage===2);return L.length?L:CARDS.filter(c=>c.el===el&&c.stage===2)};
function towerStage(el,f){const d=f/(TOWER.floors-1),r=srnd(7000+ELS.indexOf(el)*131+f*17),last=f===TOWER.floors-1,bs=twBoss(f),big=twBig(f),tier=Math.floor(f/TOWER.big);
  const pool=CARDS.filter(c=>c.el===el&&c.r<3),pk=rr=>{const L=pool.filter(c=>c.r===rr);return (L.length?L:pool)[Math.floor(r()*(L.length||pool.length))]};
  const w=[Math.max(.03,.85-1.4*d),.15+.35*d,Math.max(0,.9*d-.05)];
  const deck=[];for(let k=0;k<7;k++){const x=r()*(w[0]+w[1]+w[2]);deck.push(pk(x<w[0]?0:x<w[0]+w[1]?1:2))}
  const leg=CARDS.find(c=>c.el===el&&c.r===3),X=EXC.filter(c=>c.el===el),mini=twMini(el);let boss=null,kind=null;
  if(big){kind='big';boss=(tier>=1&&X.length?X[(tier-1)%X.length]:leg)||mini[0];
    // güçlü boss: kart değerleri aynı, zorluk deste kalitesinden — yanında Efsanevi ve mini bosslar
    const ext=[...(boss!==leg&&leg?[leg]:[]),...mini.slice(0,2+tier),...(tier>=3?X.filter(x=>x!==boss):[])];
    deck[1]=boss;ext.forEach((c,k)=>{if(k+2<7)deck[(k+2)%7===1?6:(k+2)%7]=c});if(tier>=2)for(let k=0;k<7;k++)if(deck[k].r<2)deck[k]=pk(2)}
  else if(bs){kind='mini';boss=mini[Math.floor(f/TOWER.boss)%mini.length];deck[1]=boss}
  else if(f>=40&&leg&&r()<.35)deck[3]=leg;
  {const seen=new Set();deck.forEach((c,k)=>{if(seen.has(c.id)){const free=x=>!seen.has(x.id)&&!deck.includes(x);let alt=[];for(const rr of [c.r,c.r+1,c.r-1,c.r+2])if(!alt.length)alt=pool.filter(x=>x.r===rr&&free(x));if(!alt.length)alt=pool.filter(free);if(alt.length)deck[k]=c=alt[Math.floor(r()*alt.length)]}seen.add(c.id)})}   // aynı kart tekrar etmesin; o nadirlikte kart kalmadıysa yakın nadirlikten
  const rule=bs?'boss':['none','first',el==='fire'||el==='poison'?'burn':'charged','none','first','charged','none','burn'][f%8];
  const ss=3+Math.floor(f/6),gold=Math.round((100+10*f)/10)*10;
  const nm=big?(last?'Kule Zirvesi · ':'Güçlü Boss · ')+boss.name:bs?'Mini Boss · '+boss.name:`${T_N[el]} Kulesi ${f+1}`;
  return{tw:1,el,f,i:f,name:nm,rule,deck,boss,kind,big,fld:!bs&&!big&&f%4===2?fldOf(el):null,mis:big?0:Math.max(.02,.4-.4*d),ss:big?ss*2:ss,gold:big?gold*2:gold,ks:big?(last?6:3):bs?1:0,pk:big?(last?5:2):0,last}}
const T_N={fire:'Ateş',water:'Su',earth:'Toprak',air:'Hava',light:'Işık',shadow:'Gölge',metal:'Metal',poison:'Zehir'};


// ANAHTAR KELİMELER (sadece Yetenek Arenası'nda çalışır); evrim zincirine bağlı
const KW={kalkan:{n:'Kalkan',i:'🛡️',d:'Rakibin ilk saldırısının hasarını yarıya indirir (bir kez).'},
 nobet:{n:'Nöbetçi',i:'🏰',d:'Sahadayken rakip önce ona saldırmak zorunda.'},
 pusu:{n:'Pusu',i:'🐾',d:'Sahaya dolu saldırıyla iner.'},
 sonnefes:{n:'Son Nefes',i:'💀',d:'Saldırıyla yenilince rakibin rastgele bir yaratığına 40 hasar verir.'},
 cagir:{n:'Çağırma',i:'🥚',d:'Sahaya inince boş bir yere zincirinin ilk yaratığından yarım güçte bir kopya getirir (kopya yenilince can kaybettirmez).'},
 bag:{n:'Bağ',i:'🔗',d:'Sahadaki her dost yaratık için %12 daha fazla hasar verir.'},
 sessiz:{n:'Sessizlik',i:'🤫',d:'Vurduğu yaratığın tür yeteneğini 2 tur kapatır ve dolu saldırısını boşa çıkarır.'}};
const KWL={kalkan:[11,12,146,147,148,86,87,88,185,186,187],nobet:[122,123,124,143,144,145,92,93,94,155,156,157],pusu:[188,189,190,110,111,112,134,135,136,104,105,106],
 sonnefes:[116,117,118,107,108,64,82,27,74],cagir:[45,46,47,197,198,199,131,132,133,25,26],bag:[113,114,115,137,138,139,152,153,154,179,180,181],sessiz:[62,63,173,174,175,170,171,172,101,102,103]};
const KWB={};for(const k in KWL)KWL[k].forEach(id=>KWB[id]=k);
const kwOf=c=>c?(KWB[c.id]||(c.prl&&c.of?KWB[c.of]:null)||null):null;
const kwRoot=c=>{let x=BY[c.prl&&c.of?c.of:c.id];while(x&&x.from&&BY[x.from])x=BY[x.from];return x};

// KLAN BOSS'U: her pazartesi 03:00 (TSİ) yeni boss; klanın ortak canı; günde 3 deneme; hasar sunucuda toplanır
const CB={daily:3,cap:6000,hpFix:30000,hp0:4000,hpM:2500,bossHp:4,rw:{g:1500,free:3,ks:3},top:[{g:1500,free:3,leg:1},{g:1000,free:2,ks:2},{g:800,free:2,ks:1}]};
// Klan boss'una özel yaratıklar (koleksiyonda ve paketlerde yok); haftalar arasında sırayla gelir
const CBB=[{id:225,name:'Zincirli Kıyamet',el:'fire',flv:'Yerin altında zincirlerle bağlıydı; ay kızıla döndüğü gece zincirlerini kırdı.',atks:[{e:3,name:'Zincir Savuruşu',dmg:100},{e:4,name:'Kıyamet Alevi',fx:'burn',dmg:175}]},
 {id:226,name:'Ruhkemik',el:'poison',flv:'Göğüs kafesinde yuttuğu savaşçıların ruhları hâlâ çığlık atar.',atks:[{e:3,name:'Ruh Pençesi',dmg:95},{e:4,name:'Hapsolmuş Çığlıklar',fx:'splash',dmg:165}]}]
 .map(c=>({...c,cbb:1,ex:0,r:3,stage:0,from:0,b:0,f:'wkct',ret:2,hp:400}));
CBB.forEach(c=>BY[c.id]=c);
const cbWeek=t=>Math.floor((t/AW_DAY+3)/7),cbEnds=w=>(w*7+4)*AW_DAY;
const cbBoss=w=>CBB[((w%CBB.length)+CBB.length)%CBB.length];
const cbHp=n=>CB.hpFix;   // sabit ortak can (üye sayısından bağımsız)
const cbLeft=(st,now)=>{const d=dayKey(now);return CB.daily-(st.cbd&&st.cbd.day===d?st.cbd.n:0)};
function cbStage(w){const boss=cbBoss(w),el=boss.el,r=srnd(9100+w*37),pool=CARDS.filter(c=>c.el===el&&c.r===2),pool1=CARDS.filter(c=>c.el===el&&c.r===1);
  const B={...boss,hp:boss.hp*CB.bossHp},base=BY[boss.base]||CARDS.find(c=>c.el===el&&c.r===3);
  const deck=[B,base,...[0,1,2].map(()=>pool[Math.floor(r()*pool.length)]||base),...[0,1].map(()=>pool1[Math.floor(r()*pool1.length)]||base)];
  return{cb:1,w,el,boss:B,deck,name:'Klan Boss\'u · '+boss.name,rule:'boss',mis:.02,gold:0}}
// SAVAŞ ALANI ETKİLERİ: her türün kendi zemini (Macera her diyarın 3., 6. ve 9. bölümleri, Kule'de her 4 katta bir, Özel Kural sırasında)
const FLD={fire:{k:'lava',n:'Lav Akıntısı',d:'Her tur başında Ateş olmayan yaratıklar 10 hasar alır.'},
 water:{k:'spring',n:'Şifa Pınarı',d:'Her tur başında bütün yaratıklar 15 can yeniler.'},
 earth:{k:'stone',n:'Taş Zemin',d:'Bütün yaratıklar %15 daha az hasar alır.'},
 air:{k:'storm',n:'Fırtına',d:'Dolmuş güçlü saldırılar %25 daha fazla hasar verir.'},
 light:{k:'sanct',n:'Kutsal Zemin',d:'Yanık, zehir ve kanama yarı hasar verir.'},
 shadow:{k:'blood',n:'Kan Ayı',d:'Bütün saldırılar %20 daha fazla hasar verir. Su yaratıkları can yenileyemez.'},
 metal:{k:'iron',n:'Çelik Siper',d:'Sahaya çıkan her yaratık ilk darbenin hasarını yarıya indiren kalkanla gelir.'},
 poison:{k:'miasma',n:'Zehirli Sis',d:'Her vuruş hedefe 2 tur 10 zehir bırakır. Zehir yaratıkları bundan etkilenmez.'}};
const fldOf=el=>FLD[el]?{el,...FLD[el]}:null;
// SINIRLI SÜRELİ ETKİNLİK: her hafta Cuma 00:00 – Pazartesi 00:00 (TSİ), türü her hafta değişir; 3 görev + hepsini bitirme ödülü
const EV={len:3,start:4,goals:[{t:'hit',n:30,rw:{g:150}},{t:'win',n:8,rw:{free:1}},{t:'ko',n:20,rw:{g:200,ss:3}}],all:{free:1,ks:1}};
const evDay=t=>Math.floor((t+TZ_OFF)/AW_DAY);
function evOf(t){const d=evDay(t),wk=Math.floor((d+3)/7),wd=(d+3)%7,el=ELS[((wk%ELS.length)+ELS.length)%ELS.length],on=wd>=EV.start&&wd<EV.start+EV.len;
  const s0=(wk*7+EV.start-3)*AW_DAY-TZ_OFF;return{id:wk,el,on,n:T_N[el]+' Festivali',start:s0,end:s0+EV.len*AW_DAY,next:on?null:(wd<EV.start?s0:s0+7*AW_DAY)}}
function evState(st,t){const E=evOf(t);if(!st.ev||st.ev.id!==E.id)st.ev={id:E.id,p:[0,0,0],c:[0,0,0],all:0};return st.ev}
function evInc(st,now,hit,win,ko){const E=evOf(now);if(!E.on)return;const v=evState(st,now);v.p[0]=Math.min(EV.goals[0].n,v.p[0]+(hit[E.el]||0));if(win)v.p[1]=Math.min(EV.goals[1].n,v.p[1]+1);v.p[2]=Math.min(EV.goals[2].n,v.p[2]+ko)}
// RUH TAŞI TÜCCARI: biriken altını kart yükseltmeye akıtır; her alımda fiyat artar, gün başında sıfırlanır
const MER={pack:5,base:500,step:250,daily:8,ks:{g:5000,daily:1}};
const merDay=(st,now)=>{const d=dayKey(now);if(!st.mer||st.mer.day!==d)st.mer={day:d,n:0,k:0};return st.mer};
const merPrice=n=>MER.base+MER.step*n;
// GÜNLÜK BULMACA: çözüm istemcide doğrulanır (savaş motoru istemcide); sunucu günde bir ödül verir
const PZ={g:100,streak:7,free:1};
// DRAFT: koleksiyondan bağımsız; 3 karttan 1 seçerek 10 yaratık, destek kartları otomatik. 3 yenilgi ya da 7 galibiyete kadar sürer.
const DRAFT={cost:250,picks:10,maxW:7,maxL:3,rw:[{g:60},{g:120},{g:200},{g:280,free:1},{g:360,free:1},{g:450,free:2},{g:560,free:2},{g:700,free:3,ks:1}]};
const DR_W=[.45,.33,.17,.05];
const drPool=()=>CARDS.filter(c=>c.hp&&!c.ez&&!c.prl&&c.atks);
function drOpts(d,rng){const cnt={};d.deck.forEach(i=>cnt[i]=(cnt[i]||0)+1);let x=rng(),r=0;while(r<3&&x>DR_W[r]){x-=DR_W[r];r++}
  let L=r===3&&rng()<.25?EXC.filter(c=>!c.ez&&!cnt[c.id]):drPool().filter(c=>c.r===r&&(cnt[c.id]||0)<(r>=3?1:2));
  if(L.length<3)L=drPool().filter(c=>(cnt[c.id]||0)<(c.r>=3?1:2));
  const out=[];for(let k=0;k<3&&L.length;k++){const j=Math.floor(rng()*L.length);out.push(L[j].id);L.splice(j,1)}return out}
function drSup(deck){const n={};deck.forEach(i=>{const c=BY[i];if(c)n[c.el]=(n[c.el]||0)+1});const t=Object.entries(n).sort((a,b)=>b[1]-a[1]).map(x=>x[0]);const a=t[0],b=t[1]||a;return[a,a,a,b,b]}
// ARENA ÖZEL KURALI: 3 günde bir (TSİ 03:00) değişir; isteğe bağlı, sadece arena
const AWR=[{k:'tboost',n:'{T} Gücü',d:'{T} türü yaratıklar %20 daha fazla hasar verir.'},
 {k:'lowr',n:'Sade Güç',d:'Sadece Yaygın ve Nadir yaratıklar sahaya çıkar. Destendeki diğer yaratıklar bu hafta arenada oynanmaz.'},
 {k:'hp',n:'Devler Çağı',d:'Bütün yaratıkların canı %30 fazla. Maçlar daha uzun sürer.'},
 {k:'charge',n:'Hücum Vakti',d:'Sahaya çıkan her yaratık dolu saldırıyla başlar.'},
 {k:'noleg',n:'Efsanesiz Arena',d:'Efsanevi, Kadim ve Ezeli kartlar arenada sahaya çıkmaz.'},
 {k:'field',n:'{F}',d:'Savaş alanı: {D}'}];
const AW_DAY=86400000,AW_LEN=3,awWeek=t=>Math.floor(t/AW_DAY/AW_LEN);   // 3 günde bir, TSİ 03:00'te değişir
const AW_OFF=5;   // savaş alanı eklenince o anki kural değişmesin diye kaydırma
const arenaRule=(t=Date.now())=>{const w=awWeek(t),r=AWR[(w+AW_OFF)%AWR.length],el=r.k==='tboost'||r.k==='field'?ELS[Math.floor(w/AWR.length)%ELS.length]:null,F=r.k==='field'?fldOf(el):null,f=s=>s.split('{T}').join(el?T_N[el]:'').split('{F}').join(F?F.n:'').split('{D}').join(F?F.d:'');
  return{k:r.k,el,n:f(r.n),d:f(r.d),fld:F,ends:(w+1)*AW_LEN*AW_DAY}};
const awOk=(k,c)=>!c||!(k==='lowr'&&(c.r>1||c.ex||c.ez||c.prl&&BY[c.of]&&BY[c.of].r>1))&&!(k==='noleg'&&(c.r>=3||c.ex||c.ez));
const twDone=(st,el)=>Math.max(0,Math.min(TOWER.floors,Math.floor(+((st.tw||{})[el])||0)));
const twLeft=(st,now)=>{const d=dayKey(now);return st.twd&&st.twd.day===d?Math.max(0,TOWER.daily-st.twd.n):TOWER.daily};

// tek paket açma (act 'pack' ve toplu açma kullanır; normalize her pakette tekrar çalışmasın diye ayrı)
const setArg=v=>{v=+v;return v===3?2:SETS.includes(v)?v:1};   // eski istemci Seri 3 isterse yeni adı Seri 2
function openOne(st,p,rng,now){const set=tutOn(st)?1:setArg(p.set);
    const pc=packCost(set);if(st.free>0)st.free--;else if(st.gold>=pc)st.gold-=pc;else throw uerr('Yeterli altının yok.');
    const pityBefore=st.pity,r=rollPack(st.pity,set,rng);st.pity=r.pity;const out=tutRig(st,r.out);
    if(set===2&&rng()<PRL_PACK){let k=0;out.forEach((c,j)=>{if(c.r>=out[k].r)k=j});const P0=prlOf(out[k]);if(P0)out[k]=P0}
    let xpGain=0;dqInc(st,'pack',null,1,now);
    const res=out.map(c=>{const isNew=!own(st,c.id);st.owned[c.id]=own(st,c.id)+1;xpGain+=XP.card[c.r]*(isNew?XP.newMult:1);noteRare(st,c,now);
      const s=set===2||c.prl?{sh:false,newSh:false}:shinyRoll(st,c,rng);return{id:c.id,isNew,sh:s.sh,newSh:s.newSh,prl:c.prl?1:0}});
    res.sort((x,y)=>BY[x.id].r-BY[y.id].r||(x.isNew-y.isNew));   // en nadir en sona
    const from={lvl:st.lvl,xp:st.xp},ups=addXp(st,xpGain);st.opened++;
    return{res,xp:{from,gain:xpGain,ups},pityHit:pityBefore+1>=PACK.pity}}
function act(st,a,p,ctx){p=p||{};const rng=ctx.rng,now=ctx.now;normalize(st,ctx);lsTick(st,now,rng);
  switch(a){
  case 'ls_sync':return{lsR:st.lsR||null};
  case 'pack':return openOne(st,p,rng,now);
  // toplu açma: 20. seviye ve üstü; 5/10/20 paket tek istekte, altın biterse açılabildiği kadar
  case 'pack_multi':{const n=[5,10,20].includes(+p.n)?+p.n:0;if(!n)throw uerr('Geçersiz adet.');if((st.lvl||1)<MULTI_LVL)throw uerr(MULTI_LVL+'. seviyede açılır.');if(tutOn(st))throw uerr('Önce öğreticiyi bitir.');
    const set=setArg(p.set),all=[];let k=0,xp=0,ups=0,pity=false;const from={lvl:st.lvl,xp:st.xp};
    for(;k<n;k++){if(!(st.free>0||st.gold>=packCost(set)))break;const r=openOne(st,{set},rng,now);all.push(...r.res);xp+=r.xp.gain;ups+=(+r.xp.ups||0);if(r.pityHit)pity=true}
    if(!k)throw uerr('Yeterli altının yok.');return{res:all,n:k,xp:{from,gain:xp,ups},pityHit:pity}}
  case 'chest':{if(!(st.chests>0))throw uerr('Açılacak sandığın yok.');st.chests--;const lg=lgOf(st.trophy||0),g=CHEST.gold(lg),d=CHEST.dust(lg);
    let c=drawCard(roll(CHEST.card,rng),1,rng);if(c.stage>0&&rng()>STAGE_W[c.stage])c=drawCard(0,1,rng);
    const isNew=!own(st,c.id);st.owned[c.id]=own(st,c.id)+1;noteRare(st,c,now);const s=shinyRoll(st,c,rng),pk=rng()<CHEST.pack;
    st.gold+=g;st.dust+=d;if(pk)st.free++;const sup=rng()<.4?rndSup(rng):null;if(sup)giveSup(st,sup);addXp(st,XP.card[c.r]*(isNew?XP.newMult:1));
    const prl=rng()<CHEST.prl?givePrl(st,rng):0;
    return{g,d,id:c.id,isNew,sh:s.sh,pk,sup,prl}}
  case 'gift':{const n=st.gift||0;if(n<1)throw uerr('Henüz hediye paketi yok.');st.free+=n;st.gift=0;st.gt=now;return{n}}
  case 'evo':{const t=BY[p.id];if(!canEvo(st,t))throw uerr('Bu evrim için yeterli kopyan yok.');const root=rootOf(t);
    st.owned[root.id]-=EVO_NEED[t.stage];st.owned[t.id]=own(st,t.id)+1;st.evoN=(st.evoN||0)+1;if(st.tut===5&&t.id===TUT.evo)st.tut=6;return{id:t.id,from:root.id}}
  case 'awaken':{const c=BY[p.id];if(!canAwaken(st,c))throw uerr('Kadim şartları tamamlanmadı.');const X=exOf(c);
    st.owned[c.id]-=EXCOST.copies;st.dust-=EXCOST.dust;st.owned[X.id]=1;st.awkN=(st.awkN||0)+1;return{id:X.id}}
  case 'craft':{const c=BY[p.id];if(!c||c.ex||c.stage!==0||own(st,c.id))throw uerr('Bu kart üretilemez.');const R=RAR[c.r];
    if((st.dust||0)<R.craft)throw uerr('Yeterli tozun yok.');st.dust-=R.craft;st.owned[c.id]=1;return{id:c.id}}
  case 'todust':{const c=BY[p.id];if(!c||c.ex)throw uerr('Bu kart toza çevrilemez.');const extra=own(st,c.id)-1;if(extra<1)throw uerr('Fazla kopyan yok.');
    const g=extra*RAR[c.r].dust;st.dust+=g;st.owned[c.id]=1;return{dust:g}}
  case 'dq':{const q=dqList(st,now),j=p.j;
    if(j==='b'){if(q.bonus||!q.l.every(m=>m.c))throw uerr('Önce üç görevi de tamamla.');q.bonus=1;st.free+=DQB.free;const sk=rndSup(rng);giveSup(st,sk);return{bonus:1,free:DQB.free,sup:sk}}
    const m=q.l[+j];if(!m)throw uerr('Görev bulunamadı.');const D=DQP[m.i];if(m.c)throw uerr('Bu görevin ödülünü zaten aldın.');if(m.p<D.n)throw uerr('Görev henüz tamamlanmadı.');
    m.c=1;st.gold+=D.g;st.dust+=D.d;return{g:D.g,d:D.d}}
  case 'battle_start':{const mode=p.mode==='adv'?'adv':p.mode==='friend'?'friend':p.mode==='tower'?'tower':p.mode==='cboss'?'cboss':p.mode==='draft'?'draft':'arena';let adv=null,tw=null;
    if(mode==='draft'&&!(st.dr&&!st.dr.done&&st.dr.sup))throw uerr('Önce draft destesini tamamla.');
    if(mode==='cboss'){if(!ctx.clanOk)throw uerr('Klan boss\'una saldırmak için bir klanda olmalısın.');if(cbLeft(st,now)<=0)throw uerr('Bugünkü boss denemelerin bitti. Yarın tekrar gel.');if(tutOn(st))throw uerr('Önce öğreticiyi bitir.')}
    if(mode==='tower'){const el=String(p.el||''),f=Math.floor(+p.f);if(!ELS.includes(el)||!(f>=0&&f<TOWER.floors))throw uerr('Kule katı bulunamadı.');
      if(f>twDone(st,el))throw uerr('Bu kat henüz açılmadı.');if(tutOn(st))throw uerr('Önce öğreticiyi bitir.');tw={el,f}}
    if(mode==='adv'){adv=Math.floor(+p.adv);const c=st.advC||0;
      const ok=adv>=NM0?nmOpen(st,adv-NM0):adv>=0&&(adv<ADV_N?adv<=c:(adv>=100&&adv<100+ADV_CH.length&&c>=(adv-99)*ADV_P));if(!ok)throw uerr('Bu bölüm henüz açılmadı.')}
    if(mode==='friend'&&!ctx.friendOk)throw uerr('Sadece arkadaşlarının ya da klan üyelerinin destesiyle savaşabilirsin.');
    const fo=forfeit(st,now);
    const id=Math.floor(rng()*2**52).toString(36);st.bt={id,mode,adv,t0:now,tut:mode==='arena'&&st.tut===6?1:0};if(mode==='cboss'){const d=dayKey(now);st.cbd={day:d,n:(st.cbd&&st.cbd.day===d?st.cbd.n:0)+1};st.bt.cw=cbWeek(now)}if(tw)st.bt.tw=tw;if(mode==='arena'&&(p.sp==='aw'||p.sp==='kw')&&!st.bt.tut)st.bt.sp=p.sp;if(mode==='friend'&&typeof p.fr==='string')st.bt.fr=p.fr.slice(0,16);
    return{id,forfeit:fo}}
  case 'battle_end':return battleEnd(st,p,ctx);
  case 'ev_claim':{const E=evOf(now),v=evState(st,now);if(!E.on)throw uerr('Etkinlik şu an açık değil.');const j=p.j;
    if(j==='all'){if(v.all||!v.c.every(Boolean))throw uerr('Önce üç görevi de tamamla.');v.all=1;st.free+=EV.all.free;giveKS(st,E.el,EV.all.ks);return{free:EV.all.free,ks:EV.all.ks,el:E.el}}
    const k=Math.floor(+j),G=EV.goals[k];if(!G)throw uerr('Görev bulunamadı.');if(v.c[k])throw uerr('Bu ödülü zaten aldın.');if(v.p[k]<G.n)throw uerr('Görev henüz tamamlanmadı.');
    v.c[k]=1;const rw=G.rw;if(rw.g)st.gold+=rw.g;if(rw.free)st.free+=rw.free;if(rw.ss)giveSS(st,E.el,rw.ss);return{...rw,el:E.el}}
  case 'mer_buy':{if(!ELS.includes(p.el))throw uerr('Tür seçilmedi.');const m=merDay(st,now);
    if(p.k){if(m.k>=MER.ks.daily)throw uerr('Bugünkü kadim taş hakkın bitti.');if((st.gold||0)<MER.ks.g)throw uerr('Yeterli altının yok.');st.gold-=MER.ks.g;m.k++;giveKS(st,p.el,1);return{el:p.el,ks:1,g:MER.ks.g}}
    if(m.n>=MER.daily)throw uerr('Tüccarın bugünkü malı bitti, yarın gel.');const g=merPrice(m.n);if((st.gold||0)<g)throw uerr('Yeterli altının yok.');st.gold-=g;m.n++;giveSS(st,p.el,MER.pack);return{el:p.el,ss:MER.pack,g}}
  case 'pz_claim':{const d=dayKey(now);if(st.pz&&st.pz.day===d)throw uerr('Bugünün bulmacasını zaten çözdün.');const y=dayKey(now-AW_DAY),sk=st.pz&&st.pz.day===y?(st.pz.sk||0)+1:1;
    st.pz={day:d,sk};st.gold+=PZ.g;const R={g:PZ.g,sk,free:0};if(sk%PZ.streak===0){st.free+=PZ.free;R.free=PZ.free}st.pzN=(st.pzN||0)+1;return R}
  case 'draft_start':{if(st.dr&&!st.dr.done)throw uerr('Devam eden bir draft var.');if(tutOn(st))throw uerr('Önce öğreticiyi bitir.');if((st.gold||0)<DRAFT.cost)throw uerr('Draft için '+DRAFT.cost+' altın gerekli.');
    st.gold-=DRAFT.cost;st.dr={deck:[],opts:[],sup:null,w:0,l:0,t:now,done:0,all:[]};{const tmp={deck:[]};for(let k=0;k<DRAFT.picks;k++){const o=drOpts(tmp,rng);st.dr.all.push(o);tmp.deck.push(o[0])}}st.dr.opts=st.dr.all[0];st.drN=(st.drN||0)+1;return{dr:st.dr}}
  case 'draft_pick':{const d=st.dr;if(!d||!d.opts||!d.opts.length)throw uerr('Seçilecek kart yok.');const i=Math.floor(+p.i);if(!(i>=0&&i<d.opts.length))throw uerr('Geçersiz seçim.');
    if(p.n!=null&&+p.n!==d.deck.length)throw uerr('Seçim sırası uyuşmadı, yenileniyor.');
    d.deck.push(d.opts[i]);if(d.deck.length<DRAFT.picks)d.opts=d.all&&d.all[d.deck.length]?d.all[d.deck.length]:drOpts(d,rng);else{d.opts=[];d.sup=drSup(d.deck);delete d.all}return{dr:d}}
  case 'draft_claim':{const d=st.dr;if(!d)throw uerr('Aktif draft yok.');if(!d.done&&!p.quit)throw uerr('Draft henüz bitmedi.');if(st.bt&&st.bt.mode==='draft')throw uerr('Önce savaşı bitir.');
    const w=Math.min(DRAFT.maxW,d.w),rw=DRAFT.rw[w],R={w,l:d.l,g:rw.g,free:rw.free||0,ks:0,el:null};st.gold+=R.g;st.free+=R.free;
    if(rw.ks){R.el=ELS[Math.floor(rng()*ELS.length)];R.ks=rw.ks;giveKS(st,R.el,rw.ks)}st.drBest=Math.max(st.drBest||0,w);st.dr=null;return R}
  case 'cboss_claim':{const o=ctx.cbOk;if(!o)throw uerr('Bu ödül alınamaz.');const boss=cbBoss(o.w),T=o.rank>=1&&o.rank<=3?CB.top[o.rank-1]:null,R={g:CB.rw.g+(T?T.g:0),free:CB.rw.free+(T?T.free:0),ks:CB.rw.ks+(T&&T.ks||0),el:boss.el,top:!!T,rank:o.rank||0};st.gold+=R.g;st.free+=R.free;giveKS(st,boss.el,R.ks);
    if(T&&T.leg){const L=CARDS.filter(c=>c.r===3&&!c.ex&&!c.ez&&!c.prl&&!c.cbb),U=L.filter(c=>!own(st,c.id)),P=U.length?U:L,c=P[Math.floor(rng()*P.length)];if(c){R.isNew=!own(st,c.id);st.owned[c.id]=own(st,c.id)+1;noteRare(st,c,now);R.card=c.id}}return R}
  case 'ach_claim':{const id=String(p.id||''),rw=ACH_RW[id];
    if(!rw||!(st.ach||[]).includes(id))throw uerr('Bu başarım henüz tamamlanmadı.');
    if((st.achC||[]).includes(id))throw uerr('Bu ödülü zaten aldın.');
    st.achC=[...(st.achC||[]),id];st.gold=(st.gold||0)+(rw.g||0);st.free=(st.free||0)+(rw.f||0);return{g:rw.g||0,f:rw.f||0}}
  case 'login':return loginClaim(st,rng,now);
  case 'lvup':{const c=BY[Math.floor(+p.id)];if(!lvable(c))throw uerr('Sadece son evrim kartlarının seviyesi yükselir.');
    if(!(own(st,c.id)>0))throw uerr('Bu karta sahip değilsin.');const L=lvOf(st,c.id),C=lvCost(c,L);if(!C)throw uerr('Bu kart zaten en yüksek seviyede.');
    if(((st.ss||{})[c.el]||0)<C.ss)throw uerr('Yeterli ruh taşın yok.');if(((st.ks||{})[c.el]||0)<C.ks)throw uerr('Yeterli kadim taşın yok.');
    if((st.gold||0)<C.g)throw uerr('Yeterli altının yok.');
    st.ss[c.el]-=C.ss;if(C.ks)st.ks[c.el]-=C.ks;st.gold-=C.g;st.lv=st.lv||{};st.lv[c.id]=L+1;return{id:c.id,lv:L+1}}
  case 'avatar':{const id=Math.floor(+p.id),c=BY[id];if(!c||!(own(st,id)>0))throw uerr('Sadece sahip olduğun bir kartı profil resmi yapabilirsin.');st.av=id;return{av:id}}
  }
  throw uerr('Bilinmeyen işlem.');
}
/* ---------- HAFTALIK SEZON (arkadaşlar + klan arası) ----------
   Sezon her pazar 07:00 Türkiye saatinde (UTC+3) biter ve yenisi başlar. Sıralama kupaya göre (2026-12-04'ten beri; önceden net kupa puanıydı). */
const SEASON={week:604800e3,offset:3*86400e3+4*3600e3,   // 1970-01-04 pazar 07:00 UTC+3 (04:00 UTC)
  rewards:[{pk:5,g:600},{pk:3,g:400},{pk:2,g:200}],part:{pk:0,g:100},minPlayers:3,
  // genel (tüm oyuncular) sıralamasının küçük ödülü: önceki sezonda en az gMin oyuncu oynadıysa ilk 3
  gRewards:[{pk:1,g:150},{g:100},{g:50}],gMin:5};
const seasonOf=now=>Math.floor((now-SEASON.offset)/SEASON.week);
const seasonEnd=id=>(id+1)*SEASON.week+SEASON.offset;
// rows: [{me, pts, wins, losses}] → ödül (sıra + paket/altın) ya da null
function seasonRewardFor(rows){const P=rows.filter(r=>(r.wins||0)+(r.losses||0)>0).sort((a,b)=>(b.pts-a.pts)||((b.wins||0)-(a.wins||0)));
  const i=P.findIndex(r=>r.me);if(i<0)return null;const rank=i+1;
  const top=P.length>=SEASON.minPlayers&&rank<=3?SEASON.rewards[rank-1]:null;return{rank,n:P.length,...(top||SEASON.part),top:!!top}}
/* ---------- LİG SEZONU: her hafta (haftalık sezonla aynı anda, pazar 07:00 TSİ) yumuşak lig sıfırlaması ----------
   İlk lig sezonu 29 Kasım 2026 pazar 07:00'de bitti (haftalık sezon 2969 başı). Sıfırlamada: sezonda ulaşılan en yüksek lige göre ödül,
   900 kupanın üstü yarıya iner, 'ulaşılan en yüksek lig' yeni lige çekilir (lig atlama paketleri yeniden kazanılır). topLg: tüm zamanların en iyisi (profil/başarım). */
// 2026-12-04: haftalığa çevrildi (her pazar 07:00, haftalık sezonla birlikte); ödüller haftalık olduğu için küçültüldü
const LSN={weeks:1,anchor:2969,floor:900,
  rw:[{g:100},{g:150},{g:250},{g:400,pk:1},{g:500,pk:1},{g:700,pk:1,ks:1},{g:900,pk:2,ks:1},{g:1100,pk:2,ks:1},{g:1400,pk:3,ks:2}]};
const lsOf=now=>Math.floor((seasonOf(now)-LSN.anchor)/LSN.weeks);
const lsEnd=id=>seasonEnd(LSN.anchor+(id+1)*LSN.weeks-1);
const lsSoft=t=>t>LSN.floor?LSN.floor+Math.floor((t-LSN.floor)/2):t;
function lsTick(st,now,rng){const cur=lsOf(now);st.topLg=Math.max(st.topLg||0,st.bestLg||0);
  if(st.ls==null&&!(st.wins||0)&&!(st.losses||0)&&!(st.trophy||0)){st.ls=cur;st.lsPk=0;return null}   // yeni hesap: sıfırlama/ödül yok
  if(st.ls!=null&&st.ls>=cur)return null;
  st.topTr=Math.max(st.topTr||0,st.trophy||0);   // profilde görünen en yüksek kupa sıfırlamadan etkilenmez
  const pk=Math.min(LEAGUES.length-1,Math.max(st.lsPk!=null?st.lsPk:(st.bestLg||0),lgOf(st.trophy||0))),rw=LSN.rw[pk],from=st.trophy||0,to=lsSoft(from);
  st.gold=(st.gold||0)+(rw.g||0);st.free=(st.free||0)+(rw.pk||0);let el=null;if(rw.ks){el=ELS[Math.floor((rng||Math.random)()*ELS.length)];giveKS(st,el,rw.ks)}
  st.trophy=to;st.bestLg=lgOf(to);st.lsPk=st.bestLg;st.ls=cur;st.lsR={id:cur-1,lg:pk,g:rw.g||0,pk:rw.pk||0,ks:rw.ks||0,el,from,to};return st.lsR}
function seasonGive(st,rw){st.free+=rw.pk||0;st.gold+=rw.g||0;if(rw.rank&&(!st.ssBest||rw.rank<st.ssBest))st.ssBest=rw.rank;return rw}
/* ---------- KLAN VE KART İSTEME ---------- */
const CLAN={cost:500,max:30,nameMin:3,nameMax:20,descMax:80};
// kart isteği: 8 saatte bir, 24 saat açık; Yaygın 10, Nadir 4 kopya; bağışçının en az 2 kopyası olmalı
const REQ={every:8*3600e3,dur:24*3600e3,need:[10,4],donorMin:2,reward:[{g:5,xp:1},{g:15,xp:3}],daily:20};
const reqable=c=>!!c&&c.r<=1&&!c.ex&&!c.ez&&!c.prl;
function reqCheck(st,id,now){const c=BY[id];if(!reqable(c))throw uerr('Sadece Yaygın ve Nadir kartlar istenebilir.');
  if(!(own(st,id)>0))throw uerr('Sadece sahip olduğun bir kartı isteyebilirsin.');
  const wait=(st.rqT||0)+REQ.every-now;if(wait>0)throw uerr(`Yeni istek için ${Math.ceil(wait/6e4)} dakika beklemelisin.`);return c}
function reqOpen(st,id,now){const c=reqCheck(st,id,now);st.rqT=now;return{need:REQ.need[c.r]}}
const dnLeft=(st,now)=>{const d=dayKey(now);return st.dn&&st.dn.day===d?Math.max(0,REQ.daily-st.dn.n):REQ.daily};
function donateCheck(st,id,now){const c=BY[id];if(!reqable(c))throw uerr('Bu kart bağışlanamaz.');
  if(own(st,id)<REQ.donorMin)throw uerr(`Bağış için bu karttan en az ${REQ.donorMin} kopyan olmalı.`);
  if(dnLeft(st,now)<=0)throw uerr(`Bugünkü bağış sınırına ulaştın (${REQ.daily} kart).`);return c}
function donateGive(st,id,now){const c=donateCheck(st,id,now),R=REQ.reward[c.r],d=dayKey(now);
  st.owned[id]-=1;st.gold+=R.g;st.dnTot=(st.dnTot||0)+1;const ups=addXp(st,R.xp);st.dn=st.dn&&st.dn.day===d?{day:d,n:st.dn.n+1}:{day:d,n:1};return{g:R.g,xp:R.xp,ups}}
function donateGet(st,id){st.owned[id]=own(st,id)+1}
function clanPay(st){if((st.gold||0)<CLAN.cost)throw uerr(`Klan kurmak için ${CLAN.cost} altın gerekli.`);st.gold-=CLAN.cost}

// arkadaşların göreceği özet (sunucu hesaplar)
function pubStats(st){return{tr:st.trophy||0,ttr:Math.max(st.topTr||0,st.trophy||0),lg:lgOf(st.trophy||0),lvl:st.lvl||1,col:CARDS.filter(c=>own(st,c.id)>0).length,tot:N,w:st.wins||0,l:st.losses||0,av:avatarOf(st),lv:pubLv(st)}}
function pubLv(st){const o={};for(const k in (st.lv||{})){const L=lvOf(st,k);if(L>0&&own(st,+k)>0)o[k]=L}return o}

/* ---------- PROFİL: RESİM VE BAŞARIMLAR ---------- */
// Profil resmi: seçilen kart (hâlâ sahipse), yoksa en nadir/en yüksek aşamalı kartı, hiç yoksa öğretici kartı.
function avatarOf(st){if(st.av&&own(st,st.av)>0&&BY[st.av])return st.av;
  let b=null;for(const c of CARDS)if(own(st,c.id)>0&&(!b||c.r>b.r||(c.r===b.r&&(c.stage||0)>(b.stage||0))))b=c;return b?b.id:TUT.card}
// Başarımlar: sadece rozet ve ilerleme (ödül yok). x = {inClan} sunucudan gelir.
const ACH=[
  {id:'w1',n:'İlk Zafer',d:'Arenada ilk galibiyetini al',g:1,v:s=>s.wins||0},
  {id:'w10',n:'Çaylak Savaşçı',d:'Arenada 10 galibiyet',g:10,v:s=>s.wins||0},
  {id:'w50',n:'Arena Gazisi',d:'Arenada 50 galibiyet',g:50,v:s=>s.wins||0},
  {id:'w200',n:'Arena Efsanesi',d:'Arenada 200 galibiyet',g:200,v:s=>s.wins||0},
  {id:'s5',n:'Seri Avcısı',d:'Üst üste 5 galibiyet',g:5,v:s=>s.bestStk||0},
  {id:'s10',n:'Durdurulamaz',d:'Üst üste 10 galibiyet',g:10,v:s=>s.bestStk||0},
  ...[1,2,3,4,5,6,7,8].map(k=>({id:'lg'+k,n:LEAGUES[k].n+' Lig',d:LEAGUES[k].n+' lige yüksel',g:1,v:s=>Math.max(s.bestLg||0,s.topLg||0)>=k?1:0,lg:k})),
  {id:'p10',n:'Paket Meraklısı',d:'10 paket aç',g:10,v:s=>s.opened||0},
  {id:'p50',n:'Paket Avcısı',d:'50 paket aç',g:50,v:s=>s.opened||0},
  {id:'p200',n:'Paket Ustası',d:'200 paket aç',g:200,v:s=>s.opened||0},
  {id:'c25',n:'Koleksiyoncu',d:'Koleksiyonun %25\'ini topla',g:Math.ceil(N*.25),v:s=>CARDS.filter(c=>own(s,c.id)>0).length},
  {id:'c50',n:'Büyük Koleksiyoncu',d:'Koleksiyonun %50\'sini topla',g:Math.ceil(N*.5),v:s=>CARDS.filter(c=>own(s,c.id)>0).length},
  {id:'c100',n:'Tam Koleksiyon',d:'Bütün kartları topla',g:N,v:s=>CARDS.filter(c=>own(s,c.id)>0).length},
  {id:'evo',n:'İlk Evrim',d:'Bir kartı evrimleştir',g:1,v:s=>s.evoN||0},
  {id:'awk',n:'Kadim',d:'Bir Kadim kart aç',g:1,v:s=>Math.max(s.awkN||0,EXC.some(c=>own(s,c.id)>0)?1:0)},
  {id:'adv',n:'Diyarların Fatihi',d:'Maceradaki bütün bölümleri bitir',g:ADV_N,v:s=>Math.min(ADV_N,s.advC||0)},
  {id:'clan',n:'Klan Kardeşliği',d:'Bir klana katıl',g:1,v:(s,x)=>x&&x.inClan?1:0},
  {id:'d10',n:'Yardımsever',d:'10 kart bağışla',g:10,v:s=>s.dnTot||0},
  {id:'d100',n:'Cömert Kalp',d:'100 kart bağışla',g:100,v:s=>s.dnTot||0},
  {id:'tw1',n:'Kule Fatihi',d:'Bir kulenin zirvesine çık',g:1,v:s=>ELS.some(e=>twDone(s,e)>=TOWER.floors)?1:0},
  {id:'lv10',n:'Usta Terbiyeci',d:'Bir kartı 10. seviyeye çıkar',g:1,v:s=>Object.keys(s.lv||{}).some(k=>lvOf(s,k)>=LV.max)?1:0},
  {id:'ss3',n:'Sezon Şampiyonu',d:'Haftalık sezonu ilk 3\'te bitir',g:1,v:s=>s.ssBest&&s.ssBest<=3?1:0}];
// başarım ödülleri: g = altın, f = ücretsiz paket (ödül 'Ödülü al' ile bir kez alınır)
const ACH_RW={w1:{g:100},w10:{g:300},w50:{f:2},w200:{f:5,g:1000},s5:{g:300},s10:{f:2},
  lg1:{g:200},lg2:{f:1},lg3:{f:2},lg4:{f:3},lg5:{f:5},lg6:{f:6,g:500},lg7:{f:8,g:1000},lg8:{f:10,g:2000},p10:{g:100},p50:{f:1},p200:{f:3},
  c25:{f:1},c50:{f:3},c100:{f:5,g:1000},evo:{g:200},awk:{f:1},adv:{f:5,g:1000},clan:{g:200},d10:{g:200},d100:{f:2},ss3:{f:2},tw1:{f:3,g:1000},lv10:{f:2,g:500}};
function achList(st,x){const done=new Set(st.ach||[]),cl=new Set(st.achC||[]);return ACH.map(a=>{const v=Math.min(a.g,a.v(st,x)||0);
  return{id:a.id,n:a.n,d:a.d,g:a.g,v,done:done.has(a.id)||v>=a.g,lg:a.lg,rw:ACH_RW[a.id]||{},cl:cl.has(a.id)}})}
// alınmamış ödülü olan tamamlanmış başarım sayısı (rozet için)
const achUnclaimed=st=>{const cl=new Set(st.achC||[]);return(st.ach||[]).filter(id=>ACH_RW[id]&&!cl.has(id)).length};
// Yeni tamamlananları st.ach'a ekler (bir kez kazanılan rozet geri gitmez), yeni olanların adlarını döner.
// x verilmezse (klan bilinmiyorsa) klan başarımı bu turda değerlendirilmez.
function achSync(st,x){const have=new Set(st.ach||[]),nw=[];
  for(const a of ACH){if(have.has(a.id))continue;if(a.id==='clan'&&!x)continue;if((a.v(st,x)||0)>=a.g){have.add(a.id);nw.push(a.n)}}
  if(nw.length)st.ach=[...have];return nw}

const MR={ELS,round5,round10,RAR,TYPE_HP,TYPE_RET,DMG,ATK,FXV,FX,atkDmg,PACK,packCost,XP,ECON,RAW,E1,E2,CARDS,BY,rootOf,N,pad,setOf,setCards,cno,setN,
  EXA,EXCOST,EXD,EXC,exOf,FLD,fldOf,MER,merPrice,MULTI_LVL,DRAFT,drSup,EV,evOf,evState,PZ,dayKey,AWR,arenaRule,awOk,KW,KWL,kwOf,kwRoot,CB,cbWeek,cbEnds,cbBoss,cbHp,cbLeft,cbStage,EZA,EZDR,EZC,POOL,POOLS,EVO_NEED,STAGE_W,cw,SHINY,LEAGUES,lgOf,TROPHY,STREAK,strkB,CHEST,GIFT,DQP,DQB,srnd,SUPK,
  ADV_CH,ADV_RULE,ADV_N,ADV_P,advStage,advStageX,advEX,NM0,NM_FAST,NM_RULE,NM_MS,nmStage,nmStars,nmOpen,TUT,fresh,
  PRL,PRL_OFF,PRL_MUL,PRL_PACK,SETS,prlOf,givePrl,ECON_KEYS,CLIENT_KEYS,BATTLE_MIN_MS,BATTLE_PER_HOUR,own,tutOn,roll,drawCard,rollPack,copies,canEvo,canAwaken,giveSup,rndSup,addXp,
  giftTick,dayKey,dqList,dqInc,normalize,mergeClient,act,pubStats,avatarOf,ACH,ACH_RW,achList,achSync,achUnclaimed,
  SEASON,seasonOf,seasonEnd,seasonRewardFor,seasonGive,LSN,lsOf,lsEnd,lsSoft,lsTick,
  LOGIN,loginCan,loginClaim,LV,lvable,lvOf,lvCost,lvCard,canLv,giveSS,giveKS,TOWER,twBoss,twBig,twMini,towerStage,twDone,twLeft,T_N,givePrlEl,pubLv,
  CLAN,REQ,reqable,reqCheck,reqOpen,dnLeft,donateCheck,donateGive,donateGet,clanPay};
G.MR=MR;
})(typeof globalThis!=='undefined'?globalThis:this);
