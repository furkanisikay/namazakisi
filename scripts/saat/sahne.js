/* Saat ekranlarının sahnesi (gökyüzü, cami, seccade, Kâbe, fener) SVG olarak.
 * Kullanan: sahne-uret.js (uygulamalara giren resimler). Yeni resim için burayı değiştirip onu çalıştırın. */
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
const kus=(x,y,s,c)=>g(`translate(${x} ${y})scale(${s})`,p('M0 0C-4 -6 -10 -8 -15 -6C-10 -5 -6 -2 -3 3C-1 5 2 5 4 3C5 -1 9 -5 15 -7C9 -8 3 -5 0 0Z',c));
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
const minareler=[[-86],[86]];
const yildizlar=(n,to,yb,al=1)=>{tohum=to;let t='';for(let i=0;i<n;i++)t+=o(R()*640,R()*yb,.35+R()*.75,'#fff',undefined,`opacity="${f((.25+R()*.7)*al)}"`);return t};
// Ayın evresi takvimden: k aydınlık pay, sol yanı aydınlık (dolunaydan sonra).
const ayFaz=(x,y,q,k,c='#fff3cf')=>hale(x,y,q*4.6,'#cfd9ff',.3)+o(x,y,q,'#2a3766')+p(`M${x} ${y-q}A${q} ${q} 0 0 0 ${x} ${y+q}A${f(q*Math.abs(2*k-1))} ${q} 0 0 ${k>.5?0:1} ${x} ${y-q}Z`,c);
// Vakit renkleri: gök, ışık, uzak tepe, yakın tepe, cami, ev, ön zemin
const V={
imsak:{s:[[0,'#0b1742'],[.4,'#2c3f7e'],[.66,'#8d6f9b'],[.82,'#f4b98f']],h:'#ffc9a0',ha:.55,y:60,yl:.8,ay:1,bu:['#e3b3c4',.35],t:['#6a6a9c','#434e88','#2d3868'],c:{a:'#25346a',b:'#17224c',i:'#ffd77e',c:'#e9bd72',ic:'#17224c',k:'#ffd77e'},ev:['#2a3767','#5a4a76','#ffd77e'],on:['#1f2a57','#0c1230']},
gunes:{s:[[0,'#1d5a8c'],[.42,'#4f93b5'],[.68,'#f0c79a'],[.84,'#ffe2a8']],h:'#fff0c0',ha:.85,y:0,yl:0,gu:[318,206],bu:['#fff',.45],t:['#a9b6a6','#6f9896','#457780'],c:{a:'#2f6a78',b:'#1f4d5e',i:'#ffe9b4',c:'#f0c56a',ic:'#1f4d5e',k:'#7d5a30'},ev:['#3b6f7a','#b56a4a','#ffeab8'],on:['#23555f','#0b2730']},
ogle:{s:[[0,'#0a4d78'],[.45,'#2f8fb5'],[.7,'#8ccfd6'],[.86,'#ffe9bd']],h:'#fff8d8',ha:.75,y:0,yl:0,gu:[500,44],bu:['#fff',.6],t:['#8cc7c4','#58a4a8','#2f7f8d'],c:{a:'#14587a',b:'#0a3a55',i:'#cfeaf0',c:'#f0c56a',ic:'#0a3a55',k:'#8a5a24'},ev:['#23708a','#d9704a','#cfeaf0'],on:['#17606c','#062c3a']},
ikindi:{s:[[0,'#1f4a5c'],[.4,'#5b8078'],[.68,'#e2a860'],[.84,'#ffdc98']],h:'#ffeab0',ha:.9,y:0,yl:0,gu:[521,124],bu:['#ffe9c4',.5],t:['#c79a63','#8f7a52','#5f6448'],c:{a:'#4a5a48',b:'#334236',i:'#ffe9b0',c:'#f3cb78',ic:'#334236',k:'#7a4c1f'},ev:['#5c6448','#b5613a','#ffe3a0'],on:['#3d4a38','#161e18']},
aksam:{s:[[0,'#1c0c38'],[.38,'#571f62'],[.62,'#b63d68'],[.78,'#f27c4e'],[.9,'#ffc274']],h:'#ffd08a',ha:.8,y:30,yl:.5,bat:1,bu:['#ff9d7a',.32],t:['#8f3a72','#6a2766','#461a50'],c:{a:'#4c1a55',b:'#321041',i:'#ffd77e',c:'#ffd08a',ic:'#8a3a5a',k:'#ffd77e'},ev:['#40154a','#7a2f62','#ffcf73'],on:['#33103d','#12061c']},
yatsi:{s:[[0,'#050b22'],[.45,'#0f1c48'],[.8,'#28407c'],[.95,'#41598f']],h:'#7c93d6',ha:.3,y:100,yl:1,ay:1,bu:['#5b70a8',.3],t:['#1f2f61','#18254f','#111b3d'],c:{a:'#15214a',b:'#0c1533',i:'#ffd77e',c:'#e0b86c',ic:'#0c1533',k:'#ffd77e'},ev:['#121d43','#1d2a58','#ffc765'],on:['#0c142f','#04070f']}};
const seccade=(z,ox,oy,m,a)=>{const s=(u,v)=>z(ox+m*u,oy+m*v),q=(w,b,c)=>cok([s(-w,b),s(w,b),s(w,c),s(-w,c)]);
let k='';k+=p(cok([s(-54,-78),s(56,-78),s(57,82),s(-54,82)]),'#0b0706','opacity=".4"');
for(let u=-51;u<=51;u+=5)for(const [b,c] of [[-78,-86],[78,86]])k+=cz(`M${s(u,b).map(f).join(' ')}L${s(u,c).map(f).join(' ')}`,'#e7cf9a',.8);
k+=p(q(53,-78,78),'#5d1220')+p(q(50,-75,75),'#d9ab5c')+p(q(48,-73,73),'#7c1a29');
for(let v=-64;v<=66;v+=16)for(const u of [-42,42])k+=p(cok([s(u-4,v),s(u,v-5),s(u+4,v),s(u,v+5)]),'#e6bf74');
k+=p(q(35.5,-60,60),'#d9ab5c')+p(q(34,-58.500,58.500),'#98202f');
const kem=(w,yb,yt)=>{const n=[[-w,yb],[-w,yt+w*1.2]];for(let i=0;i<=8;i++){const e=i/8;n.push([-w+w*(1-Math.cos(e*Math.PI/2)),yt+w*1.2-w*1.2*Math.sin(e*Math.PI/2)])}for(let i=7;i>=0;i--){const e=i/8;n.push([w-w*(1-Math.cos(e*Math.PI/2)),yt+w*1.2-w*1.2*Math.sin(e*Math.PI/2)])}n.push([w,yt+w*1.2],[w,yb]);return cok(n.map(e=>s(...e)))};
k+=p(kem(28,54,-52),'#e6bf74')+p(kem(26,52.5,-49),'#5d1220')+p(kem(20,52.5,-38),'#7c1a29');
for(const [R1,c] of [[13,'#e6bf74'],[9,'#98202f']])k+=p(cok([...Array(16)].map((_,i)=>{const e=i*Math.PI/8,w=i%2?R1*.62:R1;return s(w*Math.sin(e),6-w*Math.cos(e))})),c);
const vv=82-164*a,A=s(-60,vv),B=s(60,vv),C=s(60,90),E=s(-60,90),kal=(1-a)*7+1.2,[x1,y1]=s(-53,vv),[x2]=s(53,vv);
let t=a>.01?kes(cok([A,B,C,E]).replace(/L/g,' L'),k):'';
if(a<.995)t+=o((x1+x2)/2,y1+kal*.9,(x2-x1)/2+3,'#000',kal*.7,'opacity=".35"')+r(x1,y1-kal,x2-x1,kal*2,lg([[0,'#b8303f'],[.4,'#8a1b2b'],[1,'#4b0d18']]),`rx="${f(Math.min(kal,3))}"`)+[x1,x2].map(x=>o(x,y1,kal*.45,'#d9ab5c',kal)+o(x,y1,kal*.22,'#5d1220',kal*.55)).join('');
return t};
/** Saat sahnesi. 200 birim yüksek, en: 200 yuvarlak, 164 Apple. o.kandil minare ışıkları, o.sakin camisiz. */
function gokyuzu(v,en=200,o1={}){const L=V[v],m=en/2;D='';let t=r(0,0,en,200,lg(L.s.map(([a,c])=>[a*.92,c])));
if(L.yl){tohum=33;for(let i=0;i<38;i++)t+=o(R()*en,R()*110,.25+R()*.55,'#fff',undefined,`opacity="${f((.3+R()*.7)*L.yl)}"`)}
if(L.ay)t+=ayFaz(en-38,58,7,.67);
if(L.gu){const x={gunes:28,ogle:en===200?m+34:32,ikindi:en-27}[v],y={gunes:134,ogle:en===200?30:24,ikindi:131}[v];t+=hale(x,y,58,L.h,L.ha)+(v==='ogle'?'':o(x,y,6.5,'#fffdf0'))}// öğlede disk yok: yazı örtüsü onu gri lekeye çeviriyordu, güneşi halkadaki nokta gösterir
if(L.bat)t+=hale(en-20,148,90,L.h,.9)+o(en-20,151,8,'#ffe2ae');
t+=hale(m,150,100,L.h,L.ha*.5)+[[18,96,.42,1],[en-8,84,.5,.8],[m+10,118,.34,.6]].map(([x,y,s,a])=>bulut(x,y,s,L.bu[0],L.bu[1]*a)).join('');
t+=p(`M0 146C30 132 60 138 ${m} 142C${m+30} 132 ${en-20} 134 ${en} 140V200H0Z`,L.t[0])+p(`M0 156C24 146 50 150 ${m} 152C${m+34} 144 ${en-16} 146 ${en} 150V200H0Z`,L.t[1]);
if(!o1.sakin){tohum=9;for(let k=0;k<17;k++){const x=k*12.6+R()*4;if(Math.abs(x+4-m)<44)continue;t+=ev(f(x),f(160+R()*2),7+R()*3,6+R()*3,L.ev[0],L.ev[1],R()<.8?L.ev[2]:'')}
t+=[[8,162,18],[en-9,162,20],[en-16,163,13]].map(([x,y,h])=>servi(x,y,h,L.t[2],L.c.b)).join('')+cami(m,168,.44,L.c);
if(o1.kandil)for(const x of [m-38,m+38])for(const y of [131.8,113.8])t+=`<g class="kandil">${hale(x,y,15,'#ffd77e',.95)}${[-3,0,3].map(q=>o(x+q,y-1.5,.7,'#fff3c4')).join('')}</g>`;
t+=[[m-46,169,22],[m+47,169,20],[m+53,170,14]].map(([x,y,h])=>servi(x,y,h,L.t[2],L.c.b)).join('')}
t+=p(`M0 172C40 164 80 170 ${m} 168C${m+40} 164 ${en-20} 168 ${en} 170V200H0Z`,lg([[0,L.on[0]],[1,L.on[1]]]));
if(o1.fener)t+=g(`translate(${m+30} 184)scale(.3)translate(-284 -768)`,fener());
return `<svg viewBox="0 0 ${en} 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>${D}</defs>${t}</svg>`}
const duzSec=(x,y,m,a)=>seccade((X,Y)=>[X,Y],x,y,m,a);
/** Kâbe: iki yüzü görünen küp, kuşak ve kapı. */
const kabe=(x,y,s)=>g(`translate(${x} ${y})scale(${s})`,o(0,11,16,'#000',4,'opacity=".45"')+p('M-13 -8L2 -11V12L-13 9Z','#23252b')+p('M2 -11L13 -8V9L2 12Z','#14161a')+p('M-13 -8L-2 -12L13 -8L2 -11Z','#3a3d45')+p('M-13 -4.600L2 -7V-4.200L-13 -2Z','#e8b94a')+p('M2 -7L13 -4.600V-2L2 -4.200Z','#b98a2c')+p('M-4 0L-.500 -.500V11.500L-4 10.900Z','#e8b94a'));

module.exports={gokyuzu,duzSec,kabe,fener,V,al:()=>{const d=D;D='';return d}};
