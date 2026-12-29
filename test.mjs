import fs from 'fs';import assert from 'assert';
const src=fs.readFileSync(new URL('./index.html',import.meta.url),'utf8').split('/*core*/')[1].split('/*end*/')[0];
const {frames,reply,bits,decode,codes,Elm,simReply,simCar,simPast,Analiz,newTrip,turbo,ozet,clean,merge}=new Function(src+';return {frames,reply,bits,decode,codes,Elm,simReply,simCar,simPast,Analiz,newTrip,turbo,ozet,clean,merge}')();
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
console.log('tamam');
