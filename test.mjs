import fs from 'fs';import assert from 'assert';
const src=fs.readFileSync(new URL('./index.html',import.meta.url),'utf8').split('/*core*/')[1].split('/*end*/')[0];
const {frames,reply,bits,decode,codes,Elm,simReply,simCar,simPast,Analiz,newTrip,turbo,ozet,clean,merge,yakit,csvRows,Rolanti,ustaMetni,testBulgu,testTrim,cleanTests,mergeTests}=new Function(src+';return {frames,reply,bits,decode,codes,Elm,simReply,simCar,simPast,Analiz,newTrip,turbo,ozet,clean,merge,yakit,csvRows,Rolanti,ustaMetni,testBulgu,testTrim,cleanTests,mergeTests}')();
const eq=assert.deepStrictEqual;
eq(reply('SEARCHING...\r7E8064100BE3FA813\r7E9064100980C0001',0).map(x=>x[0]),['7E8','7E9']); // iki beyin
eq(decode(0x0C,reply('18DAF11004410C1AF8',0x0C)[0][1]),1726);
eq(decode(5,reply('7E8 03 41 05 83 AA AA AA AA',5)[0][1]),91); // boşluk + dolgu
eq(bits(0,[0xBE,0x3F,0xA8,0x13]).includes(0x0C),true);
eq(reply('NO DATA',5),[]);eq(reply('7E803410583',0x0C),[]); // geç gelen başka yanıt kabul edilmez
eq(codes(frames('7E8100A4304030001710171\r7E82103000420AAAAAA')[0][1]).length,4); // çok parçalı
eq(codes(frames('7E804430103 01'.replace(' ',''))[0][1]),['P0301']);
eq(frames('7E8100A430403000171'),[]); // yarım mesaj atılır
const e=new Elm(async s=>setTimeout(()=>{e.feed('41');e.feed(simReply(s.trim(),1)+'\r>')},1),()=>{});
for(const bad of ['04','2F1234','3101FF00','1003','ATZ\r04'])await assert.rejects(e.send(bad)); // salt okunur
eq((await Promise.all([e.send('ATI'),e.send('ATDPN')])).map(x=>x.slice(2)),['ELM327 v1.5','A7']); // sıra bozulmaz
const d=new Elm(async()=>{},()=>{});await assert.rejects(d.send('010C',20),/yanıtsız/);
// --- analiz
const drive=(sec,car,ex={},T=newTrip(1e12),past=[],dt=600)=>{const a=new Analiz(T,past);for(let t=0;t<sec*1000;t+=dt){const c=car(t/1000),m={0x0D:Math.round(c.v),0x0C:c.r,4:c.load,0x49:c.ped,0x0B:c.map,0x33:101,5:91,0x1F:900,0x46:14,0x42:14.1,...ex};a.add(1e12+t,p=>m[p]??null)}return a};
const fren=drive(120,()=>({v:0,r:800,ped:15,load:25}));assert(fren.T.heat<.01&&fren.T.idle>115); // frende bekleme ısıtmaz
const yol=drive(120,()=>({v:70,r:2380,ped:25,load:60}));assert(yol.T.heat<.01);assert(Math.abs(yol.T.km-70/30)<.05); // yolda kaydırma yok
const yokus=drive(20,()=>({v:2,r:1800,ped:35,load:60}));assert.equal(yokus.lvl,2);assert(yokus.T.warn>=1); // yokuşta gazla tutma
const mola=drive(150,()=>({v:0,r:800,ped:15,load:20}),{},yokus.T);assert(mola.pct()<70); // mola sonrası uyarı iner
const demo=drive(160,simCar);assert(demo.T.hmax>30&&demo.T.hmax<100);console.log('demo ısı %',demo.T.hmax.toFixed(0),'uyarı',demo.T.warn);
eq(drive(20,()=>({v:2,r:1800,ped:35})).why!=='',true); // yük yoksa uydurma
eq(demo.T.pulls.length,2);assert(Math.abs(demo.T.pulls[0].sec-3.66)<.3); // 19,2 km/sa / 5,25
eq(drive(20,t=>({v:20+t*4,r:(t<5?143:78)*(20+t*4)*.6,ped:80,load:90})).T.pulls.length,0); // vites değişimi ölçüm sayılmaz
const past=simPast(1e12),sicak=drive(200,()=>({v:70,r:2380,ped:25,load:35}),{5:98},newTrip(1e12),past);
eq(sicak.cur[5].state,'high');assert(ozet(sicak.T,null).izle.some(x=>x.includes('normalin 91')));
eq(drive(200,()=>({v:70,r:2380,ped:25,load:35}),{5:93},newTrip(1e12),past).cur[5].state,'ok');
eq(drive(60,()=>({v:70,r:2380,ped:25,load:35})).cur[5].state,'learn');
eq(drive(60,()=>({v:70,r:2380,ped:25,load:35}),{5:115}).cur[5].state,'high'); // öğrenirken de mutlak sınır
eq(drive(60,()=>({v:70,r:2380,ped:25,load:35}),{5:115,0x1F:100}).cur,{});
assert(turbo([...past,demo.T]).diff>5);eq(turbo([]),null);eq(turbo([demo.T]).diff,undefined);
eq(clean(JSON.parse(JSON.stringify([...past,demo.T]))),[...past,demo.T].sort((a,b)=>a.id-b.id)); // kaydet-yükle kayıpsız
eq(clean([{id:'<img>',end:1},null,5]),[]);eq(clean([{id:1,end:2,b:{'<b>':[1,2]},pulls:[{t:1,k:0,sec:1}]}])[0].b,{});
eq(merge([{id:1,end:5}],[{id:1,end:3},{id:2,end:2}]).map(x=>x.end),[5,2]);
// --- yakıt düzeltmesi, boşluk, boşta gaz
const F=(sec,rpm,stft,ltft,T,ex={})=>{const s=T.end>T.id?T.end+600:T.id,a=new Analiz(T,[]);for(let t=0;t<sec*1000;t+=600){const m={0x0D:0,0x0C:rpm,4:2,0x49:20,5:94,6:stft,7:ltft,0x1F:1500,3:2,...ex};a.add(s+t,p=>m[p]??null)}return T};
const kacak=newTrip(1e12);F(30,752,-2.3,24.2,kacak);F(30,2500,0,-3.1,kacak);F(30,752,-2.3,24.2,kacak);
assert(Math.abs(yakit(kacak).r-21.9)<.01&&Math.abs(yakit(kacak).y+3.1)<.01);
const oz=ozet(kacak,null);assert(oz.izle.some(x=>x.includes('hava kaçağı')));assert(!oz.izle.some(x=>x.startsWith('Uzun vadeli')));assert(!oz.ok.some(x=>x.includes('Kavrama')));
eq(F(30,2500,0,0,newTrip(1e12),{3:4}).y.y[1],0); // açık çevrim sayılmaz
eq(clean(JSON.parse(JSON.stringify([kacak])))[0],kacak);
const eski=JSON.parse(JSON.stringify(kacak));delete eski.y;delete eski.gap;eq(clean([eski])[0].y,{r:[0,0],y:[0,0]}); // eski kayıt açılır
const bos=drive(30,t=>({v:0,r:t%10<1?3486:752,ped:t%10<1?35:20,load:t%10<1?45:2}));eq(bos.T.heat,0); // boşta kısa gaz ısıtmaz
assert(drive(15,t=>t<1?{v:0,r:800,ped:15,load:20}:{v:0,r:1800,ped:35,load:60}).T.heat>20); // yokuşta v=0 gazla tutma hâlâ sayılır
const ara=new Analiz(newTrip(1e12),[]);for(const t of [0,600,1200,301200,301800])ara.add(1e12+t,p=>({0x0D:50,0x0C:2000})[p]??null);
eq(ara.T.gap,300);assert(Math.abs(ara.T.sec-1.8)<.01&&ara.T.km<.03);
eq(decode(0x44,[0,1]),null);eq(decode(0x34,[0x80,0,0x80,0]),1);
eq(csvRows([[1000,5,94],[9000,5,95]])[0].split('\n')[1],'1000;;BOŞLUK;8.0;sn');
// --- işaret, akü, usta testi
eq(csvRows([[1000,5,94],[1100,0,1]])[0].split('\n')[1],'1100;;İŞARET;1;');
eq(demo.isaret(5,p=>p===0x0D?40:null).slice(0,3),[5,40,null]);eq(clean(JSON.parse(JSON.stringify([demo.T])))[0],demo.T);
eq(clean([{id:1,end:2,marks:[['<b>',1,1,1],[1,2,3,null],[1,2]]}])[0].marks,[[1,2,3,null]]);
const mars=(dip,bekle=20)=>{const a=new Analiz(newTrip(1e12),[]);let t=1e12;const g=r=>p=>({0x0D:0,0x0C:r})[p]??null;for(let i=0;i<bekle;i++){a.volt(t,12.4);a.add(t,g(0));t+=500}for(const x of dip){a.volt(t,x);t+=200}a.add(t,g(900));return a.T};
eq([mars([9.1,10.2]).rest,mars([9.1,10.2]).crank],[12.4,9.1]);eq(mars([12.4]).crank,null);eq(mars([9],1).rest,null); // kaçan marş ve az örnek uydurulmaz
assert(ozet(mars([9.1]),null).izle.some(x=>x.includes('Marşta')));
const T3=(tr,ty,ex={},sn=200)=>{const q=new Rolanti();let t=1e12;for(let i=0;i<sn/.7&&!q.R&&!q.iptal;i++,t+=700){const y=q.i===1,m={0x0D:0,0x0C:y?2500:760,5:92,6:0,7:y?ty:tr,3:2,0x0B:40,4:2,0x42:14.1,...ex};q.add(t,p=>m[p]??null)}return q};
const k1=T3(22,-3);assert(k1.R);eq(testTrim(k1.R),{r:22,y:-3});assert(testBulgu(k1.R).includes('duman testi'));
assert(testBulgu(T3(20,18).R).includes('fakir'));assert(testBulgu(T3(-20,-18).R).includes('zengin'));assert(testBulgu(T3(2,1).R).includes('içinde'));
eq(T3(22,-3,{5:50}).R,null);{const h=T3(22,-3,{0x0D:20});assert(!h.iptal&&h.msg.includes('dur'));const j=T3(22,-3,{},20);j.add(2e12,p=>({0x0D:20,0x0C:1500})[p]??null);assert(j.iptal)}eq(T3(22,-3,{0x0C:1500}).R,null); // soğuk, hareketli, yanlış devir
const yok=T3(0,0,{6:null},600);assert(yok.R&&testBulgu(yok.R).includes('okunamadı')); // düzeltme yoksa sonuç uydurma
eq(cleanTests(JSON.parse(JSON.stringify([k1.R,{t:1},null]))),[k1.R]);eq(mergeTests([k1.R],[k1.R]).length,1);
const mt=ustaMetni({...k1.R,kod:['P0171']},T3(2,1).R,true);assert(mt.startsWith('ÖRNEK VERİ')&&mt.includes('P0171')&&mt.includes('Önceki test')&&!/undefined|NaN|null/.test(mt));
const P=new Analiz(newTrip(1e12),[]);P.park=true;for(let t=0;t<30000;t+=600)P.add(1e12+t,p=>({0x0D:0,0x0C:2500,4:60,0x49:30})[p]??null);eq(P.T.heat,0); // P'de test kavramayı ısıtmış sayılmaz
// Renegade 1.4: rölanti yükü %2 bildirilir; ılımlı kalkışlar yine de sayılmalı
const kalkis=lo=>t=>{const q=t%20;return q<5?{v:0,r:750,ped:20,load:lo}:q<7.5?{v:(q-5)*4,r:1400,ped:35,load:lo+16}:{v:30,r:1500,ped:28,load:lo+8}};
const dusuk=drive(120,kalkis(2)),normal=drive(120,kalkis(20));
assert(dusuk.T.hmax>1&&dusuk.T.hmax<40);assert(Math.abs(dusuk.T.hmax-normal.T.hmax)<.5);console.log('6 ılımlı kalkış %',dusuk.T.hmax.toFixed(1));
eq(drive(60,()=>({v:0,r:750,ped:20,load:2})).T.heat,0);
assert(Math.abs(drive(10,()=>({v:50,r:2000,ped:40,load:60,map:161})).T.bmax-.6)<.001);
// termostat: yolda soğuyan motor uyarılır; normal, yeni çalışmış ve kısa sürüş uyarılmaz
const yolda=(c,up=5900,sec=600)=>drive(sec,()=>({v:56,r:1884,ped:25,load:10}),{5:c,0x1F:up}).T,uy=T=>ozet(T,null).izle.some(x=>x.includes('Termostat'));
const acik=yolda(59);assert(uy(acik)&&!ozet(acik,null).ok.some(x=>x.startsWith('Motor suyu')));eq(acik.smin,59);
eq([yolda(90),yolda(59,300),yolda(59,5900,120)].map(uy),[false,false,false]);
eq(acik.b['5|2|1'][0]/acik.b['5|2|1'][1],59);eq(acik.b['7|2|1'],undefined);
eq(clean(JSON.parse(JSON.stringify([acik])))[0],acik);
console.log('tamam');
