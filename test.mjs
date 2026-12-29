import fs from 'fs';import assert from 'assert';
const src=fs.readFileSync(new URL('./index.html',import.meta.url),'utf8').split('/*core*/')[1].split('/*end*/')[0];
const {frames,reply,bits,decode,codes,Elm,simReply}=new Function(src+';return {frames,reply,bits,decode,codes,Elm,simReply}')();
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
console.log('tamam');
