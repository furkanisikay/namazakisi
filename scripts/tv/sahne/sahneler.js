/* Televizyon sahneleri: düz renkli çizimler, 640x360 birim. Ay, kandil, mahya, kuş, sahur ışığı ve seccadenin açılışı ekranda canlı çizilir (tv/ .../ui/sahne), burada yoktur. */
const f=n=>+n.toFixed(2);let no=0,D='';
const lg=(s,x1=0,y1=0,x2=0,y2=1)=>{const i='g'+no++;D+=`<linearGradient id="${i}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${s.map(([o,c,a=1])=>`<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`;return `url(#${i})`};
const rg=s=>{const i='g'+no++;D+=`<radialGradient id="${i}">${s.map(([o,c,a=1])=>`<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</radialGradient>`;return `url(#${i})`};
const p=(d,c,e='')=>`<path d="${d}" fill="${c}" ${e}/>`,cz=(d,c,w,e='')=>`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${e}/>`;
const r=(x,y,w,h,c,e='')=>`<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${c}" ${e}/>`,o=(x,y,rx,c,ry=rx,e='')=>`<ellipse cx="${f(x)}" cy="${f(y)}" rx="${rx}" ry="${ry}" fill="${c}" ${e}/>`;
const g=(t,s,e='')=>`<g transform="${t}" ${e}>${s}</g>`;
const hale=(x,y,q,c,a=.6)=>o(x,y,q,rg([[0,c,a],[.45,c,a*.35],[1,c,0]]));
let tohum=7;const R=()=>(tohum=(tohum*16807)%2147483647)/2147483647;
const kes=(d,s)=>{const i='k'+no++;D+=`<clipPath id="${i}"><path d="${d}"/></clipPath>`;return `<g clip-path="url(#${i})">${s}</g>`};
// sivri kemer: taban ortası x, alt y, yarı en w, toplam boy h
const kemer=(x,y,w,h)=>{const u=y-h+w*1.15;return `M${f(x-w)} ${f(y)}V${f(u)}C${f(x-w)} ${f(u-w*.62)} ${f(x-w*.42)} ${f(u-w*.92)} ${f(x)} ${f(y-h)}C${f(x+w*.42)} ${f(u-w*.92)} ${f(x+w)} ${f(u-w*.62)} ${f(x+w)} ${f(u)}V${f(y)}Z`};
const kubbe=(x,y,q,a,b)=>p(`M${x-q} ${y}C${x-q} ${f(y-q*.66)} ${f(x-q*.42)} ${f(y-q*.94)} ${x} ${f(y-q*1.1)}C${f(x+q*.42)} ${f(y-q*.94)} ${x+q} ${f(y-q*.66)} ${x+q} ${y}Z`,a)+p(`M${x} ${f(y-q*1.1)}C${f(x+q*.42)} ${f(y-q*.94)} ${x+q} ${f(y-q*.66)} ${x+q} ${y}H${f(x+q*.3)}C${f(x+q*.5)} ${f(y-q*.6)} ${f(x+q*.25)} ${f(y-q*.92)} ${x} ${f(y-q*1.1)}Z`,b);
const alem=(x,y,s,c)=>g(`translate(${x} ${f(y)})scale(${s})`,r(-.6,-8,1.2,9,c)+o(0,-2.5,1.5,c)+p('M2.6 -14.6A4.2 4.2 0 1 0 3.6 -8.6A3.4 3.4 0 1 1 2.6 -14.6Z',c));
// a aydınlık yüz, b gölge yüz, i pencere ışığı, c alem
const cami=(x,y,s,{a,b,i,c,ic=b,bo=150,k=i})=>{const pen=(px,py,w,h)=>p(kemer(px,py,w,h),i);
const min=X=>{const w=4.3;let m=r(X-6.5,-16,13,16,a)+r(X+1.5,-16,5,16,b)+r(X-w,-bo,w*2,bo,a)+r(X+1,-bo,w-1,bo,b);
for(const yy of [-bo*.55,-bo*.82])m+=p(`M${X-7.5} ${f(yy)}H${X+7.5}L${X+w} ${f(yy+8)}H${X-w}Z`,a)+p(`M${X+1} ${f(yy)}H${X+7.5}L${X+w} ${f(yy+8)}H${X+1}Z`,b)+r(X-7.5,yy-3.5,15,2,a)+r(X-1.1,yy-15,2.2,7,i);
return m+p(`M${X-5.6} ${-bo}L${X} ${-bo-27}L${X+5.6} ${-bo}Z`,c)+p(`M${X} ${-bo-27}L${X+5.6} ${-bo}H${X+1}Z`,ic,'opacity=".45"')+alem(X,-bo-26,.55,c)};
let t=min(-86)+min(86);
t+=r(-46,-60,92,30,a)+r(14,-60,32,30,b)+kubbe(-38,-40,22,a,b)+kubbe(38,-40,22,a,b);
t+=r(-31,-70,62,14,a)+r(9,-70,22,14,b)+[-24,-16,-8,0,8,16,24].map(q=>pen(q,-60,1.7,7)).join('')+kubbe(0,-70,31,a,b)+alem(0,-103,1,c);
t+=[-1,1].map(q=>r(q*33-3.5,-74,7,22,a)+r(q*33+.5,-74,3,22,b)+kubbe(q*33,-74,4.4,c,ic)).join('');
t+=p('M-26 -40C-26 -56 26 -56 26 -40Z',b)+[-14,-7,0,7,14].map(q=>pen(q,-42,1.6,6)).join('');
t+=r(-68,-38,136,38,a)+r(24,-38,44,38,b,'opacity=".55"')+[-60,-46,46,60].map(q=>kubbe(q,-38,6.5,a,b)).join('')+r(-70,-39.5,140,2.6,c,'opacity=".55"');
t+=[-56,-40,-24,24,40,56].map(q=>pen(q,-4,5.4,21)+pen(q,-27.5,1.5,5.5)).join('')+p(kemer(0,0,10.5,33),c)+p(kemer(0,0,8.4,29.5),k);
return g(`translate(${x} ${y})scale(${s})`,t)};
const servi=(x,y,h,a,b)=>p(`M${x} ${y-h}C${f(x+h*.17)} ${f(y-h*.55)} ${f(x+h*.17)} ${f(y-h*.12)} ${x} ${y}C${f(x-h*.17)} ${f(y-h*.12)} ${f(x-h*.17)} ${f(y-h*.55)} ${x} ${y-h}Z`,a)+p(`M${x} ${y-h}C${f(x+h*.17)} ${f(y-h*.55)} ${f(x+h*.17)} ${f(y-h*.12)} ${x} ${y}C${f(x+h*.06)} ${f(y-h*.3)} ${f(x+h*.05)} ${f(y-h*.6)} ${x} ${y-h}Z`,b);
const bulut=(x,y,s,c,a)=>g(`translate(${x} ${y})scale(${s})`,p('M-40 0C-44 -8 -30 -12 -26 -9C-24 -20 -6 -22 -2 -12C4 -18 16 -14 16 -7C26 -11 40 -8 38 0Z',c),`opacity="${a}"`);
const ev=(x,y,w,h,d,c,i)=>{let t=r(x,y-h,w,h,d)+p(`M${x-2} ${y-h}L${x+w/2} ${f(y-h-w*.38)}L${x+w+2} ${y-h}Z`,c);if(i)t+=r(x+w*.24,y-h*.68,w*.17,h*.3,i,'rx=".6"')+(R()>.35?r(x+w*.6,y-h*.68,w*.17,h*.3,i,'rx=".6"'):'');return t};
const fener=()=>{let t='';t+=hale(284,676,130,'#ffc35a',.62)+o(284,768,70,rg([[0,'#ffcf78',.7],[1,'#ffcf78',0]]),14)+o(284,768,32,'#1a0814',5,'opacity=".6"');
t+=`<circle cx="284" cy="600" r="9" fill="none" stroke="#c98a3c" stroke-width="3"/>`+r(280.5,608,7,9,'#c98a3c')+kubbe(284,634,17,'#d99a48','#96602a')+p('M262 640L267 632H301L306 640Z','#f0bd68')+r(259,640,50,5,'#96602a','rx="1.500"');
t+=p('M263 645H305L311 744H257Z',lg([[0,'#ffb84a'],[.55,'#ffe59a'],[1,'#ff9d3a']]))+hale(284,706,34,'#fffbe0',.95);
t+=r(280,716,8,26,'#fff3d6','rx="1.500"')+p('M284 690Q293 706 284 715Q275 706 284 690Z','#ff8a2a')+p('M284 700Q288.500 708 284 714Q279.500 708 284 700Z','#fffbe0');
const fr='#7a4a22';for(const [a,b] of [[263,257],[277,275],[291,293],[305,311]])t+=cz(`M${a} 645L${b} 744`,fr,2.8);
for(const [a,b] of [[270,266],[284,284],[298,302]])t+=p(`M${a-7} 645H${a+7}V655Q${a+4} 663 ${a} 666Q${a-4} 663 ${a-7} 655Z`,fr)+p(`M${a} 648L${a+2.6} 653L${a} 658L${a-2.6} 653Z`,'#ffd27a')+p(`M${b-8.6} 744V730L${b} 736L${b+8.6} 730V744Z`,fr);
t+=cz('M259.500 700H308.500',fr,1.6)+r(253,743,62,7,'#d99a48','rx="1.500"')+r(256,750,56,6,'#96602a')+p('M256 756H312L318 768H250Z','#c98a3c')+p('M284 756H312L318 768H284Z','#96602a');
return t};
const iz=(ox,yu,h,F)=>(X,d)=>{const s=F/(F-d);return [ox+X*s,yu+h*s]};
const cok=q=>'M'+q.map(a=>a.map(f).join(' ')).join('L')+'Z';
const yildizlar=(n,to,yb,al=1)=>{tohum=to;let t='';for(let i=0;i<n;i++)t+=o(R()*640,R()*yb,.35+R()*.75,'#fff',undefined,`opacity="${f((.25+R()*.7)*al)}"`);return t};
// Vakit renkleri: gök, ışık, uzak tepe, yakın tepe, cami, ev, ön zemin
const V={
imsak:{s:[[0,'#0b1742'],[.4,'#2c3f7e'],[.66,'#8d6f9b'],[.82,'#f4b98f']],h:'#ffc9a0',ha:.55,y:60,yl:.8,ay:1,bu:['#e3b3c4',.35],t:['#6a6a9c','#434e88','#2d3868'],c:{a:'#25346a',b:'#17224c',i:'#ffd77e',c:'#e9bd72',ic:'#17224c',k:'#ffd77e'},ev:['#2a3767','#5a4a76','#ffd77e'],on:['#1f2a57','#0c1230']},
gunes:{s:[[0,'#1d5a8c'],[.42,'#4f93b5'],[.68,'#f0c79a'],[.84,'#ffe2a8']],h:'#fff0c0',ha:.85,y:0,yl:0,gu:[318,206],bu:['#fff',.45],t:['#a9b6a6','#6f9896','#457780'],c:{a:'#2f6a78',b:'#1f4d5e',i:'#ffe9b4',c:'#f0c56a',ic:'#1f4d5e',k:'#7d5a30'},ev:['#3b6f7a','#b56a4a','#ffeab8'],on:['#23555f','#0b2730']},
ogle:{s:[[0,'#0a4d78'],[.45,'#2f8fb5'],[.7,'#8ccfd6'],[.86,'#ffe9bd']],h:'#fff8d8',ha:.75,y:0,yl:0,gu:[500,44],bu:['#fff',.6],t:['#8cc7c4','#58a4a8','#2f7f8d'],c:{a:'#14587a',b:'#0a3a55',i:'#cfeaf0',c:'#f0c56a',ic:'#0a3a55',k:'#8a5a24'},ev:['#23708a','#d9704a','#cfeaf0'],on:['#17606c','#062c3a']},
ikindi:{s:[[0,'#1f4a5c'],[.4,'#5b8078'],[.68,'#e2a860'],[.84,'#ffdc98']],h:'#ffeab0',ha:.9,y:0,yl:0,gu:[521,124],bu:['#ffe9c4',.5],t:['#c79a63','#8f7a52','#5f6448'],c:{a:'#4a5a48',b:'#334236',i:'#ffe9b0',c:'#f3cb78',ic:'#334236',k:'#7a4c1f'},ev:['#5c6448','#b5613a','#ffe3a0'],on:['#3d4a38','#161e18']},
aksam:{s:[[0,'#1c0c38'],[.38,'#571f62'],[.62,'#b63d68'],[.78,'#f27c4e'],[.9,'#ffc274']],h:'#ffd08a',ha:.8,y:30,yl:.5,bat:1,bu:['#ff9d7a',.32],t:['#8f3a72','#6a2766','#461a50'],c:{a:'#4c1a55',b:'#321041',i:'#ffd77e',c:'#ffd08a',ic:'#8a3a5a',k:'#ffd77e'},ev:['#40154a','#7a2f62','#ffcf73'],on:['#33103d','#12061c']},
yatsi:{s:[[0,'#050b22'],[.45,'#0f1c48'],[.8,'#28407c'],[.95,'#41598f']],h:'#7c93d6',ha:.3,y:100,yl:1,ay:1,bu:['#5b70a8',.3],t:['#1f2f61','#18254f','#111b3d'],c:{a:'#15214a',b:'#0c1533',i:'#ffd77e',c:'#e0b86c',ic:'#0c1533',k:'#ffd77e'},ev:['#121d43','#1d2a58','#ffc765'],on:['#0c142f','#04070f']}};
/** Ana sahne. gun: 0 doğuş, 1 batış; o.isik: evlerin yanan pencere payı; o.cami false ise camisiz. */
function gok(v){const L=V[v];D='';let t=r(0,0,640,360,lg(L.s));
if(L.yl)t+=yildizlar(L.y,33,190,L.yl);
if(L.gu){const [gx,gy]=L.gu;t+=hale(gx,gy,120,L.h,L.ha)+o(gx,gy,13,'#fffdf0')}
if(L.bat)t+=hale(604,240,190,L.h,.9)+o(604,246,15,'#ffe2ae');
t+=hale(455,240,210,L.h,L.ha*.55);
t+=[[372,104,1,1],[566,92,1.25,.8],[250,204,1.1,.8],[86,222,1.3,.7],[600,168,.8,.7]].map(([x,y,s,a])=>bulut(x,y,s,L.bu[0],L.bu[1]*a)).join('');
return `<svg viewBox="0 0 640 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>${D}</defs>${t}</svg>`}
function yer(v){const L=V[v],[u1,u2,u3]=L.t,i=1;D='';let t='';
t+=p('M0 236C60 212 130 214 200 228C300 200 420 206 500 222C560 206 610 206 640 212V360H0Z',u1)+p('M0 252C90 230 170 238 250 246C340 228 460 232 640 238V360H0Z',u2);
tohum=9;for(let k=0;k<27;k++){const x=k*24+R()*7,y=251-Math.sin(x/95)*4+R()*3;if(x>352&&x<552)continue;t+=ev(f(x),f(y),13+R()*5,11+R()*6,L.ev[0],L.ev[1],R()<i*.8?L.ev[2]:'')}
t+=[[18,254,34],[122,252,40],[134,253,28],[232,252,34],[616,250,40],[628,251,28]].map(([x,y,h])=>servi(x,y,h,u3,L.c.b)).join('');
t+=cami(455,262,1.2,L.c);
t+=[[340,266,52],[354,267,36],[560,266,50],[573,267,34],[546,268,28]].map(([x,y,h])=>servi(x,y,h,u3,L.c.b)).join('');
t+=p('M0 270C120 256 250 268 360 266C450 258 560 262 640 264V360H0Z',lg([[0,L.on[0]],[.55,L.on[1]],[1,L.on[1]]]));
t+=p('M449 262H461C462 282 500 296 520 360H400C420 304 448 284 449 262Z',L.c.i,'opacity=".16"');
return `<svg viewBox="0 0 640 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>${D}</defs>${t}</svg>`}
const sar=t=>`<svg viewBox="0 0 640 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>${D}</defs>${t}</svg>`;
/** Birlikte kılalım: oda, pencerede vaktin göğü, önde imamın, arkada safın seccadeleri. a: 0 rulo, 1 açık. */
const seccade=(z,ox,oy,m)=>{const s=(u,v)=>z(ox+m*u,oy+m*v),q=(w,b,c)=>cok([s(-w,b),s(w,b),s(w,c),s(-w,c)]);
let k='';k+=p(cok([s(-54,-78),s(56,-78),s(57,82),s(-54,82)]),'#0b0706','opacity=".4"');
for(let u=-51;u<=51;u+=5)for(const [b,c] of [[-78,-86],[78,86]])k+=cz(`M${s(u,b).map(f).join(' ')}L${s(u,c).map(f).join(' ')}`,'#e7cf9a',.8);
k+=p(q(53,-78,78),'#5d1220')+p(q(50,-75,75),'#d9ab5c')+p(q(48,-73,73),'#7c1a29');
for(let v=-64;v<=66;v+=16)for(const u of [-42,42])k+=p(cok([s(u-4,v),s(u,v-5),s(u+4,v),s(u,v+5)]),'#e6bf74');
k+=p(q(35.5,-60,60),'#d9ab5c')+p(q(34,-58.500,58.500),'#98202f');
const kem=(w,yb,yt)=>{const n=[[-w,yb],[-w,yt+w*1.2]];for(let i=0;i<=8;i++){const e=i/8;n.push([-w+w*(1-Math.cos(e*Math.PI/2)),yt+w*1.2-w*1.2*Math.sin(e*Math.PI/2)])}for(let i=7;i>=0;i--){const e=i/8;n.push([w-w*(1-Math.cos(e*Math.PI/2)),yt+w*1.2-w*1.2*Math.sin(e*Math.PI/2)])}n.push([w,yt+w*1.2],[w,yb]);return cok(n.map(e=>s(...e)))};
k+=p(kem(28,54,-52),'#e6bf74')+p(kem(26,52.5,-49),'#5d1220')+p(kem(20,52.5,-38),'#7c1a29');
for(const [R1,c] of [[13,'#e6bf74'],[9,'#98202f']])k+=p(cok([...Array(16)].map((_,i)=>{const e=i*Math.PI/8,w=i%2?R1*.62:R1;return s(w*Math.sin(e),6-w*Math.cos(e))})),c);
return k};
const ODA={gun:['#22313c','#35474f','#53605f'],aksam:['#1f1830','#35253f','#523a48'],gece:['#0d1322','#19213a','#2a3150']};
function oda(v){const L=V[v],gu=!!L.gu,W=ODA[gu?'gun':L.bat?'aksam':'gece'];D='';let t=r(0,0,640,360,lg([[0,W[0]],[.45,W[1]],[.62,W[2]]]));
t+=hale(gu?470:150,190,300,gu?'#ffdca0':'#ffb65a',gu?.3:.28);
// çini kuşak
t+=r(0,196,640,20,'#22404c')+r(0,194.5,640,1.8,'#c9a35c')+r(0,215,640,2.4,'#17222b');for(let x=8;x<640;x+=16)t+=g(`translate(${x} 205.5)scale(.78)`,p('M0 -9L2.6 -2.6L9 0L2.6 2.6L0 9L-2.6 2.6L-9 0L-2.6 -2.6Z','#3f7480')+o(0,0,1.9,'#d9b36a'));
// pencereler
for(const wx of [420,520]){const wy=184,ww=36,wh=132;t+=p(kemer(wx,wy+3,ww+7,wh+11),'#b98d55')+p(kemer(wx,wy+3,ww+5,wh+8),'#ecd6a6');
t+=kes(kemer(wx,wy,ww,wh),r(wx-40,40,80,150,lg(L.s))+hale(470,170,80,L.h,L.ha*.8)+(L.yl?[...Array(9)].map(()=>o(wx-34+R()*68,64+R()*60,.4+R()*.6,'#fff')).join(''):'')+(L.gu&&wx===520?o(534,104,6,'#fffdf0')+hale(534,104,40,L.h,.8):'')+p('M340 166C400 150 440 156 480 160C530 150 560 154 600 162V190H340Z',L.t[0])+cami(470,176,.42,L.c)+p('M340 176C420 168 520 174 600 172V190H340Z',L.on[0]));
t+=cz(`M${wx} ${wy-wh+3}V${wy}M${wx-ww} 146H${wx+ww}M${wx-ww} 108H${wx+ww}`,'#ecd6a6',3)+r(wx-ww-9,184,ww*2+18,6,'#f3dfb3','rx="1.5"')+r(wx-ww-9,188.5,ww*2+18,2,'#a87c48')}
const z=iz(320,166,51,520);t+=r(0,217,640,143,lg([[0,gu?'#4a372e':'#33242a'],[1,gu?'#241814':'#170f14']]));
for(let X=-1400;X<=1400;X+=60)t+=cz(`M${z(X,0).map(f).join(' ')}L${z(X,410).map(f).join(' ')}`,'#160e0b',.9,'opacity=".6"');
if(gu)t+=g('',[420,520].map(x=>p(`M${x-36} 218L${x+36} 218L${x-110} 360H${x-230}Z`,'#ffd98f')).join(''),'opacity=".13"');
if(!gu)t+=hale(604,214,150,'#ffb65a',.4)+g('translate(604 236)scale(.52)translate(-284 -768)',fener());
return sar(t)}
/** Açık dört seccade, saydam zeminde: imamınki önde, üçü arkada. */
function seccadeler(){const z=iz(320,166,51,520);D='';return sar([[0,84],[-104,258],[0,258],[104,258]].map(([x,y])=>seccade(z,x,y,.84)).join(''))}
/** İftar sofrası: pencere önü, fener, hurma, su. */
function iftar(){D='';const L=V.aksam;let t=r(0,0,640,360,lg([[0,'#170a30'],[.4,'#4a1a5a'],[.62,'#a83a68'],[.76,'#f0794e'],[.85,'#ffc070']]))+yildizlar(20,33,120,.8)+hale(352,230,200,'#ffd98a',.75);
for(const [x,y,s,a] of [[90,120,1.2,.3],[420,86,1.3,.25],[250,178,1,.25]])t+=bulut(x,y,s,'#ff9d7a',a);
t+=p('M0 222C90 196 190 200 280 214C380 194 520 196 640 184V330H0Z','#8f3a72')+p('M0 240C110 220 210 224 320 236C430 218 540 220 640 206V330H0Z','#6a2766');tohum=9;for(let i=0;i<26;i++){const x=i*25+R()*6;if(x>276&&x<428)continue;t+=ev(f(x),f(246-(x>400?(x-400)*.08:0)),13+R()*4,11+R()*5,'#4d1b56','#7a2f62',R()>.25?'#ffcf73':'')}
t+=cami(352,254,.86,{a:'#5a2060',b:'#3c124a',i:'#ffd77e',c:'#ffd08a',ic:'#8a3a5a'});
for(let i=1;i<14;i++){const u=i/14;t+=hale(278+148*u,124+56*u*(1-u),6,'#ffe08a',.8)+o(278+148*u,124+56*u*(1-u),1.3,'#fff3c4')}
t+=p('M0 262C140 248 260 262 400 252C500 246 590 248 640 240V330H0Z','#401449');for(const [x,h] of [[248,40],[258,28],[448,42],[460,30]])t+=servi(x,262,h,'#2d0d3a','#220830');
t+=r(0,272,640,88,lg([[0,'#8a4238'],[.14,'#5c2530'],[1,'#22091a']]))+r(0,270,640,3.6,'#e39a5e');for(const x of [90,240,410,570])t+=cz(`M${x} 274L${f(320+(x-320)*1.4)} 360`,'#1e0a18',1,'opacity=".45"');
t+=g('translate(560 334)scale(1.06)translate(-284 -768)',fener());
t+=g('translate(400 330)scale(1.02)translate(-112 -780)',o(112,783,64,'#160612',8,'opacity=".55"')+o(112,777,60,'#f4e3cf',10.5)+o(112,775.5,53,'#d9bfae',8)+o(112,776.5,49,'#ead4c2',7)+[[86,770,-14,1],[138,770,16,1],[112,773,4,1.05],[99,760,12,.95],[125,759,-18,.95],[112,751,6,.9]].map(([x,y,a,s])=>g(`translate(${x} ${y})rotate(${a})scale(${s})`,o(1,1.5,14.5,'#210a10',7.4,'opacity=".5"')+o(0,0,14,'#6e2a18',7)+p('M-14 0A14 7 0 0 0 14 0C9 4.500 -9 4.500 -14 0Z','#42140f')+cz('M-9 -2.600Q0 -5.200 9 -3','#d98048',1.7)+cz('M-8 1Q0 -.6 8 1','#42140f',.8)+o(-13.4,0,1.8,'#d9a45c',2.2))).join(''));
t+=g('translate(490 336)scale(1.02)translate(-199 -782)',p('M186 730H212L209 779Q199 783 189 779Z','#cfe4ff','opacity=".3"')+p('M187.300 743H210.800L208.700 778Q199 782 189.300 778Z','#8fb6e8','opacity=".5"')+o(199,743,11.7,'#d8ebff',2,'opacity=".75"')+`<ellipse cx="199" cy="730" rx="13" ry="2.300" fill="none" stroke="#fff" stroke-opacity=".8"/>`+cz('M207 736L205 772','#fff',1.5,'opacity=".65"'));
return sar(t)}
/** Sahur: uyuyan mahallede ışıklar birer birer yanar. n: yanan pencere sayısı. */
let SAHUR_ISIKLARI;
function sahur(){D='';let t=r(0,0,640,360,lg([[0,'#040818'],[.5,'#0f1a42'],[.85,'#2a3a72']]))+yildizlar(110,51,210);
t+=p('M0 230C120 206 260 214 380 224C480 206 580 208 640 214V360H0Z','#18244f')+o(392,330,150,'#2b3b78',72)+cami(395,262,.74,{a:'#1a2654',b:'#101a3e',i:'#ffd77e',c:'#d8b06a',ic:'#101a3e'});
const B=[[16,300,74,92],[98,310,58,64],[164,304,66,112],[238,314,48,58],[480,306,30,58],[512,304,64,104],[584,310,62,80]];let k=0;const s=[];
t+=B.map(([x,y,w,h],bi)=>{let q=r(x,y-h,w,h+60,bi%2?'#131c40':'#0f1735')+r(x+w*.62,y-h,w*.38,h+60,'#0a1029','opacity=".6"')+(bi%3?p(`M${x-3} ${y-h}L${x+w/2} ${y-h-w*.3}L${x+w+3} ${y-h}Z`,'#1c2650'):r(x-2,y-h-4,w+4,5,'#1c2650'));
for(let a=0;a<Math.floor(h/24);a++)for(let b=0;b<3;b++){const px=x+w*(.14+b*.28),py=y-h+9+a*24;q+=r(px,py,w*.17,12,'#1d2852','rx="1"');s.push([px,py,w*.17])}return q}).join('');
tohum=77;const sira=s.map((e,i)=>[R(),i]).sort((a,b)=>a[0]-b[0]).map(e=>s[e[1]]).slice(0,20);
SAHUR_ISIKLARI=sira.map(([x,y,w])=>[x,y,w].map(f));
t+=r(0,330,640,30,'#070b1c');return sar(t)}
function cumaS(){const z=iz(455,205,64,420);D='';let t=r(0,0,640,360,lg([[0,'#0b5236'],[.42,'#2f8a59'],[.68,'#8ccb86'],[.82,'#e3efb0']]))+hale(455,190,240,'#fff6c4',.65)+o(455,120,46,'#fbffe0',46,'opacity=".5"');
t+=[[360,70,1.1,.4],[590,58,1.2,.32],[120,196,1.3,.3],[270,150,1,.25]].map(([x,y,s,a])=>bulut(x,y,s,'#f3fbe0',a)).join('');
t+=p('M0 236C80 208 180 214 260 228C360 204 500 206 640 214V300H0Z','#6fb27d')+p('M0 252C110 232 210 240 320 246C430 230 540 236 640 230V300H0Z','#4a9468');tohum=21;for(let i=0;i<24;i++){const x=i*27+R()*6;if(x>330&&x<580)continue;t+=ev(f(x),f(252+R()*4),13+R()*4,11+R()*5,'#2f7a55','#256749','#e9f3c4')}
for(const [x,h] of [[322,48],[336,34],[588,52],[602,36],[60,38]])t+=servi(x,266,h,'#1f6547','#174f38');
t+=cami(455,270,1.26,{a:'#17573d',b:'#0c3a29',i:'#e3f0c0',c:'#e3bd68',ic:'#0c3a29',k:'#7a4f22'});
t+=r(0,268,640,92,lg([[0,'#2f7d58'],[1,'#0a3324']]));for(let X=-1200;X<=800;X+=46)t+=cz(`M${z(X,0).map(f).join(' ')}L${z(X,230).map(f).join(' ')}`,'#8fd0a0',.7,'opacity=".3"');for(const d of [0,50,92,128,158,184])t+=cz(`M0 ${f(z(0,d)[1])}H640`,'#8fd0a0',.7,'opacity=".3"');
t+=p('M441 270H469L540 360H370Z','#fff0b4','opacity=".16"');
let s=o(84,783,62,'#06261a',9,'opacity=".45"')+o(84,780,50,'#c9d8c0',8)+o(84,778,45,'#5fb6c4',6.2)+o(84,777,38,'#8fd6dc',4.4);for(const x of [50,118])s+=r(x-2.4,716,4.8,60,'#b99a5c');s+=p('M56 748H112V776Q84 783 56 776Z',lg([[0,'#fff6dc'],[.6,'#ead9b0'],[1,'#c0a878']],0,0,1,0))+r(53,743,62,6,'#fffaea','rx="2"');for(const x of [66,84,102])s+=p(kemer(x,770,6,17),'#d2bc8c')+cz(`M${x} 762Q${x+.5} 770 ${x} 778`,'#c9f2f6',1.7);
for(const x of [38,130])s+=r(x-3,716,6,68,'#f1dfb4')+r(x+.5,716,2.5,68,'#c0a26a');s+=p('M20 716L70 684Q84 676 98 684L148 716Z','#cf9a45')+p('M84 679Q93 680 98 684L148 716H100Z','#a8742c')+r(16,714,136,5,'#8a5c22','rx="2"')+kubbe(84,682,9,'#e3bd68','#b98c42')+alem(84,672,.8,'#e3bd68');t+=g('translate(286 326)scale(.86)translate(-84 -782)',s);
for(const [x,y,k] of [[520,312,1],[540,322,1],[380,320,-1]])t+=g(`translate(${x} ${y})scale(${k*.8} .8)`,p('M-9 1C-6 -5 1 -6 5 -7C5 -11 10 -12 11 -8L14 -7L11 -6C11 1 5 5 0 5L-10 5Z','#dfe9e4')+p('M-8 2C-3 -3 2 -3 5 -1C2 3 -3 4 -8 4Z','#7f9fa0'));
return sar(t)}
function bayramS(){const cam='#cfeaf0';D='';let t=r(0,0,640,360,lg([[0,'#0a4d78'],[.42,'#2f8fb5'],[.68,'#8ccfd6'],[.84,'#ffe6b0']]))+hale(455,216,240,'#fff3c4',.85);
t+=[[350,86,1.1,.5],[596,70,1.1,.45],[250,170,1,.4],[90,204,1.3,.4]].map(([x,y,q,a])=>bulut(x,y,q,'#fff',a)).join('');
t+=p('M0 228C90 204 180 212 270 224C380 200 520 204 640 214V360H0Z','#6fb9bf')+p('M0 246C120 224 230 232 340 242C450 226 560 228 640 234V360H0Z','#3f93a4');tohum=41;for(let i=0;i<24;i++){const x=i*27+R()*6;if(x>326&&x<582)continue;t+=ev(f(x),f(248+R()*4),14+R()*3,12+R()*5,'#23708a','#e08a5a',cam)}
t+=cami(455,264,1.26,{a:'#14587a',b:'#0a3a55',i:cam,c:'#f0c56a',ic:'#0a3a55',bo:148,k:'#8a5a24'});
const X0=347,X1=563,Y=94;t+=cz(`M${X0} ${Y}Q455 ${Y+42} ${X1} ${Y}`,'#fff3c8',.8,'opacity=".7"');for(let i=0;i<=20;i++){const u=i/20;t+=hale(X0+(X1-X0)*u,Y+84*u*(1-u),7,'#ffe08a',.8)+o(X0+(X1-X0)*u,Y+84*u*(1-u),1.7,'#fff8d8')}
t+=p('M0 268C140 252 300 266 455 262C540 256 600 256 640 258V360H0Z',lg([[0,'#1a6a74'],[1,'#07303f']]))+p('M447 262H463C462 284 508 300 520 360H400C412 304 452 288 447 262Z','#f6dfa6','opacity=".8"');
for(const [x,y,h] of [[318,272,54],[334,274,38],[586,270,54],[572,272,38]])t+=servi(x,y,h,'#0f5a5c','#0a4148');
for(const [x,y,w,h,d,c] of [[232,310,50,36,'#fbe7c4','#d9704a'],[290,316,38,28,'#f3cfa4','#b9543a'],[566,306,52,36,'#fbe7c4','#d9704a']])t+=r(x+w*.62,y-h,w*.38,h,'#0a3a55')+ev(x,y,w,h,d,c,'#8fc3cf')+r(x+w*.7,y-h,w*.3,h,'#0a3a55','opacity=".18"');
for(const [a,b,y0,y1,s] of [[270,352,268,214,20],[558,640,214,250,18]]){const q=u=>[a+(b-a)*u,y0+(y1-y0)*u+s*4*u*(1-u)];let d='';for(let i=0;i<=20;i++)d+=(i?'L':'M')+q(i/20).map(f).join(' ');t+=cz(d,'#fff3c8',.8);for(let i=0;i<8;i++){const [x,y]=q((i+.5)/8);t+=p(`M${f(x-5)} ${f(y-.6)}H${f(x+5)}L${f(x)} ${f(y+10)}Z`,['#ffd166','#ff7f5c','#fff6dc','#4fc0b5'][i%4])}}
tohum=3;for(let i=0;i<60;i++){const x=R()*640,y=318+R()*30;if(x>400&&x<522)continue;t+=o(x,y,1.8,['#ffd166','#ff8f6b','#fff3d8'][i%3])}
return sar(t)}
module.exports={V,gok,yer,oda,seccadeler,iftar,sahur,cumaS,bayramS,sahurIsiklari:()=>SAHUR_ISIKLARI};
