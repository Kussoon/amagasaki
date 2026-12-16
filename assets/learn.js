'use strict';
const root=new URL('.',document.currentScript.src), $=id=>document.getElementById(id);
const {mode,school,detail}=document.body.dataset;
const load=async name=>{const r=await fetch(new URL(name+'.json?v=101',root));if(!r.ok)throw Error(name);return r.json()};
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const zip=t=>t.code?'〒'+t.code.slice(0,3)+'-'+t.code.slice(3):'';
const describe=t=>t.name+'（'+t.reading+(t.ch?'・'+t.ch+'ちょうめ':'')+'） '+zip(t)+' ・ '+t.school+'地区';
function button(parent,label,fn){
 const b=document.createElement('button');b.textContent=label;b.onclick=()=>fn(b);parent.append(b);return b;
}
async function init(){
 const districts=['school','select'].includes(mode), quiz=['school','place','name','reading','kana','postal','code'].includes(mode);
 const place=['place','school','kana','code'].includes(mode);
 const regions=['中央','小田','大庄','立花','武庫','園田'];
 const all=await load(districts?'schools':detail?'units':school?'area'+regions.indexOf(school):'towns');
 const towns=all.filter(t=>detail!=='chome'||t.ch);
 const map=L.map('map',{zoomSnap:.1,zoomDelta:.6,maxZoom:19,attributionControl:false,scrollWheelZoom:false,doubleClickZoom:false});
 const bounds=L.latLngBounds([]),markers=[];
 const colors=['#5b9f96','#78b8bc','#6f9caf','#8aaed0','#72b89e','#b5bc76','#87b5c5','#ac9ac5'];
 const base=t=>({color:'#fff',weight:1.25,fillOpacity:.98,fillColor:districts?colors[all.indexOf(t)]:'#4d9995'});
 const reset=()=>towns.forEach(t=>t.layer.setStyle(base(t)));
 const paint=(t,color)=>t.layer.setStyle({fillColor:color,color:'#184747',weight:1.6}).bringToFront();
 let order=[],i,missed,score,locked,wrong;
 for(const t of towns){
  t.layer=L.geoJSON(t.geometry,{style:base(t)}).addTo(map);
  t.layer.on('click',e=>{
   if(mode==='select')return location.assign($('list').querySelector('[data-key="'+t.name+'"]').href);
   if(quiz){if(place)answer(t,null,e.latlng);return}
   select(t,false)
  });
  bounds.extend(t.layer.getBounds());
 }
 function fit(){map.fitBounds(bounds,{padding:[9,9],animate:false})}
 $('fit').onclick=fit;fit();map.setMinZoom(map.getZoom()-.2);
 $('south').hidden=false;
 $('south').onclick=()=>map.zoomIn(1);
 function select(t,zoom){
  reset();paint(t,'#f4bc55');$('hint').textContent=describe(t)+(t.estimate?'（境界は参考）':'');
  if(zoom)map.fitBounds(t.layer.getBounds(),{padding:[25,25],maxZoom:16,animate:false})
 }
 if(!quiz&&mode!=='select'){
  for(const t of towns.slice().sort((a,b)=>a.reading.localeCompare(b.reading,'ja')||(a.ch||0)-(b.ch||0)))button($('list'),t.name,()=>{select(t,true);$('panel').scrollIntoView({block:'start'})})
 }
 if(mode==='directory'){
  const ref=towns.find(t=>t.name==='食満4丁目');
  if(ref){
   const pin=L.circleMarker(ref.center,{radius:5,color:'#fff',weight:2,fillColor:'#8a2e54',fillOpacity:1,interactive:false});
   function showPoint(){
    if(map.getZoom()>=15)pin.addTo(map).bringToFront();else pin.remove()
   }
   map.on('zoomend',showPoint);showPoint();
   button($('reference'),'食満4丁目の街区代表点を見る',()=>{
    select(ref,true);map.setView(ref.center,17,{animate:false});
    $('hint').textContent='● は食満4丁目1番の街区代表点です。色の付いた範囲は2015年の町字界を基にしています。'
   })
  }
 }
 if(mode==='transport'){
  const data=await load('transport');
  for(const [type,name,g] of data.lines){
   const rail=type==='rail';
   L.geoJSON(g,{interactive:false,style:{color:rail?'#402963':'#fbb759',weight:rail?3:2.5,dashArray:rail?'6 3':null}}).addTo(map);
  }
  for(const [name,x,y] of data.stations){
   const station=name+'駅';
   L.circleMarker([y,x],{radius:5,color:'#402963',weight:2,fillColor:'white',fillOpacity:1}).addTo(map).bindPopup(station);
   markers.push([station,[y,x]])
  }
 }
 if(['study','select','transport','directory'].includes(mode)){
  for(const t of towns)markers.push([t.name,t.center]);
  const labels=markers.map(([name,center])=>L.tooltip({permanent:true,direction:'center',className:'town',interactive:false}).setContent(name).setLatLng(center).addTo(map));
  function layout(){
   const used=[],size=map.getSize();
   labels.forEach(label=>{
    const el=label.getElement(),{x,y}=map.latLngToContainerPoint(label.getLatLng()),w=el.offsetWidth/2+2,h=el.offsetHeight/2+1;
    const hide=(x-w<52&&y-h<85)||x<w||y<h||x+w>size.x||y+h>size.y||used.some(a=>Math.abs(a.x-x)<w+a.w&&Math.abs(a.y-y)<h+a.h);
    let delta=0;
    if(districts&&hide&&x>w&&x+w<size.x&&y>0&&y<size.y){
     delta=[-16,16,-32,32].find(d=>y+d>h&&y+d+h<size.y&&!used.some(a=>Math.abs(a.x-x)<w+a.w&&Math.abs(a.y-y-d)<h+a.h))||0
    }
    el.style.marginTop=delta+'px';el.style.visibility=hide&&!delta?'hidden':'visible';
    if(!hide||delta)used.push({x,y:y+delta,w,h})
   })
  }
  map.on('zoomend moveend resize',layout);layout()
 }
 if(!quiz)return;
 const label=t=>mode==='reading'?t.reading:mode==='postal'?zip(t):t.name;
 function showLength(open){
  $('short').hidden=$('full').hidden=!open;
  $('session').hidden=open;
  $('session').textContent='全'+order.length+'問 ・ 間違い '+wrong+'回'
 }
 function begin(pool){
  order=shuffle(pool);score=order.length;i=wrong=0;missed=new Set();
  $('result').hidden=true;$('panel').hidden=false;map.invalidateSize();fit();question()
 }
 function question(){
  locked=false;reset();if($('lengths'))showLength(i===0&&wrong===0&&order.length>=10);const t=order[i];
  $('progress').textContent=(i+1)+' / '+order.length+' 問';$('score').textContent=score+' 点';
  $('fill').style.width=(100*i/order.length)+'%';
  $('question').textContent=({place:t.name+'はどこ？',school:t.name+'地区はどこ？',name:'光っている町は？',kana:t.reading+' はどこ？',reading:t.name+'の読みは？',postal:t.name+'の郵便番号は？',code:t.code?zip(t)+' はどこ？':''})[mode];
  $('hint').textContent=place?'地図をタップして回答してください。':'4つの候補から選んでください。';
  if(t.estimate)$('hint').textContent+=' ※ 境界は参考です。';
  $('choices').replaceChildren();
  if(place)return;
  if(map.latLngToLayerPoint(t.layer.getBounds().getNorthEast()).distanceTo(map.latLngToLayerPoint(t.layer.getBounds().getSouthWest()))<19)map.fitBounds(t.layer.getBounds(),{maxZoom:15,animate:false});
  paint(t,'#ffbf39');
  const others=shuffle(towns.filter(x=>x!==t));
  if(detail)others.sort((a,b)=>Number(b.parent===t.parent)-Number(a.parent===t.parent));
  const distance=x=>map.distance(t.center,x.center);
  if(others.length<3)others.push(...all.filter(x=>!towns.includes(x)).sort((a,b)=>distance(a)-distance(b)).slice(0,3-others.length));
  for(const x of shuffle([t,...others.slice(0,3)]))button($('choices'),label(x),b=>answer(x,b));
 }
 function nearEdge(t,point){
  if(!point||!t.estimate)return false;
  const limit=t.parent==='食満'?40:28;
  const pt=map.latLngToLayerPoint(point);
  return t.layer.getLayers().some(part=>{
   const q=part.closestLayerPoint(pt);
   return q && map.distance(point,map.layerPointToLatLng(q))<=limit
  });
 }
 function answer(t,b,point){
  if(locked)return; if($('lengths'))showLength(false);
  const target=order[i];
  if(t!==target){
   if(place&&(nearEdge(t,point)||nearEdge(target,point))){
    $('hint').textContent='補った境界の近くです。減点なしでもう一度、区域の内側を選んでください。';return
   }
   wrong++;if($('lengths'))showLength(false);missed.add(target);score=Math.max(0,score-1);$('score').textContent=score+' 点';
   if(b){b.disabled=true;b.classList.add('bad')}else paint(t,'#de8a75');
   $('hint').textContent=(place?'そこは'+t.name+(districts?'地区':'')+'です。':'惜しい！')+' もう一度。';return
  }
  locked=true;paint(t,'#155851');if(b)b.classList.add('ok');
  $('hint').textContent='正解！ '+(districts?t.name+'地区':describe(t));
  $('fill').style.width=(100*(i+1)/order.length)+'%';
  setTimeout(()=>{if(++i<order.length){fit();question()}else finish()},1050)
 }
 function finish(){
  $('panel').hidden=true;$('result').hidden=false;
  $('points').textContent=score+' / '+order.length+' 点';
  $('summary').textContent=wrong?'間違いは'+wrong+'回。復習する町・地区は '+[...missed].map(t=>t.name).join('、'):'全問一発正解です！';
  $('retry').hidden=!missed.size;window.scrollTo(0,0)
 }
 if($('lengths')){
  $('lengths').hidden=towns.length<=10;
  $('short').onclick=()=>{if(!locked)begin(shuffle(towns).slice(0,10))};
  $('full').onclick=()=>{if(!locked)begin(towns)};
 }
 $('retry').onclick=()=>begin([...missed]);$('again').onclick=()=>begin(towns);
 begin(towns)
}
init().catch(e=>{console.error(e);$('hint').textContent='地図を読み込めませんでした。ページを再読み込みしてください。'})
