/**
 * Self-contained map: MapLibre GL JS v5 in a WebView. Uses Mapbox Outdoors raster tiles when the
 * build has a public Mapbox token (EXPO_PUBLIC_MAPBOX_TOKEN), otherwise the keyless OpenFreeMap style.
 * Adapted from the Kaa app; route drawing follows the OSRM idea from Maps Reimagined.
 * The RN <-> WebView message API is unchanged: we receive `MapPayload`
 * updates and post back {type:'ready'|'marker'|'tap'}.
 */
export type MapPoint = {
  id: string;
  lat: number;
  lng: number;
  label: string;
  kind?: 'price' | 'host' | 'visited' | 'pin';
};
export type MapPayload = {
  points: MapPoint[];
  selectedId?: string | null;
  /** Legacy: soft atmosphere/vignette (Trips). */
  fog?: boolean;
  fit?: boolean;
  route?: boolean;
  /** Start as a spinning-in globe and stay zoomed out (Trips). */
  globe?: boolean;
  /** Driving route as [lng, lat] pairs (OSRM GeoJSON), drawn under the markers. */
  line?: [number, number][];
};

export const mapHtml = (mapboxToken: string) => `<!doctype html><html><head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no">
<link rel="stylesheet" href="https://unpkg.com/maplibre-gl@5.24.1/dist/maplibre-gl.css"/>
<script src="https://unpkg.com/maplibre-gl@5.24.1/dist/maplibre-gl.js"></script>
<style>
html,body,#m{margin:0;height:100%;width:100%;background:#E9EEF2;font-family:-apple-system,Inter,Roboto,sans-serif;-webkit-tap-highlight-color:transparent}
.maplibregl-map{position:relative;overflow:hidden}.maplibregl-canvas{position:absolute;left:0;top:0}.maplibregl-canvas-container{width:100%;height:100%}.maplibregl-marker{position:absolute!important;top:0;left:0;will-change:transform}.maplibregl-ctrl-bottom-right{position:absolute;right:0;bottom:0;z-index:2}
.maplibregl-ctrl-attrib{font-size:9px;background:rgba(255,255,255,.6)!important;border-radius:8px 0 0 0}
.maplibregl-ctrl-logo{display:none!important}
.pill{display:inline-block;white-space:nowrap;background:rgba(255,255,255,.96);color:#111;font-weight:700;font-size:13px;letter-spacing:-.1px;padding:7px 11px;border-radius:999px;box-shadow:0 6px 16px rgba(0,0,0,.16),0 0 0 .5px rgba(0,0,0,.06);transition:transform .45s cubic-bezier(.34,1.56,.64,1),background .2s,color .2s;transform-origin:50% 100%}
.pill.sel{background:#111;color:#E8A33D;transform:scale(1.2)}
.pill:after{content:'';position:absolute;left:50%;bottom:-4px;margin-left:-4px;width:8px;height:8px;background:inherit;transform:rotate(45deg);border-radius:2px}
.host{width:40px;height:40px;border-radius:50%;background:#fff;border:3px solid #E8A33D;box-shadow:0 6px 16px rgba(0,0,0,.2);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px;color:#111}
.visited{position:relative;width:18px;height:18px;border-radius:50%;background:#E8A33D;border:3px solid #fff;box-shadow:0 4px 12px rgba(0,0,0,.25)}
.visited:before{content:'';position:absolute;inset:-12px;border-radius:50%;background:rgba(232,163,61,.35);animation:pulse 2.4s ease-out infinite}
.visited .lb{position:absolute;left:50%;top:22px;transform:translateX(-50%);white-space:nowrap;font-size:11px;font-weight:700;color:#111;background:rgba(255,255,255,.9);padding:3px 7px;border-radius:8px}
@keyframes pulse{0%{transform:scale(.5);opacity:1}100%{transform:scale(1.6);opacity:0}}
.pin{width:22px;height:22px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:#B8441F;border:3px solid #fff;box-shadow:0 4px 10px rgba(0,0,0,.3)}
.pop{animation:pop .5s cubic-bezier(.34,1.56,.64,1) both}
@keyframes pop{from{opacity:0;transform:translateY(8px) scale(.6)}to{opacity:1;transform:none}}
</style></head><body><div id="m"></div><script>
var send=function(o){var s=JSON.stringify(o);if(window.ReactNativeWebView){window.ReactNativeWebView.postMessage(s)}else if(window.parent){window.parent.postMessage({mz:true,payload:s},'*')}};
var map=null,loaded=false,pending=null,markers={},first=true,lastSel=null,markerTap=0,cur=null,wantGlobe=false;
function boot(){
 if(!window.maplibregl){setTimeout(boot,300);return}
 var TOKEN=${JSON.stringify(mapboxToken)};
 var style=TOKEN?{version:8,sources:{mb:{type:'raster',tiles:['https://api.mapbox.com/styles/v1/mapbox/outdoors-v12/tiles/256/{z}/{x}/{y}@2x?access_token='+TOKEN],tileSize:256,attribution:'© Mapbox © OpenStreetMap'}},layers:[{id:'mb',type:'raster',source:'mb'}]}:'https://tiles.openfreemap.org/styles/liberty';
 map=new maplibregl.Map({container:'m',style:style,center:[37.9,0.3],zoom:1.6,pitch:0,attributionControl:{compact:true},dragRotate:true,maxPitch:70,fadeDuration:150});
 map.on('style.load',function(){
  try{map.setProjection({type:'globe'})}catch(e){}
  try{map.setSky({'sky-color':'#DCEBFA','horizon-color':'#ffffff','fog-color':'#ffffff','sky-horizon-blend':0.6,'horizon-fog-blend':0.6,'fog-ground-blend':0.4,'atmosphere-blend':['interpolate',['linear'],['zoom'],0,1,6,0.6,9,0]})}catch(e){}
  try{
   var src=map.getSource('openmaptiles')?'openmaptiles':Object.keys(map.getStyle().sources)[0];
   var labels=(map.getStyle().layers||[]).find(function(l){return l.type==='symbol'});
   map.addLayer({id:'mz-3d',type:'fill-extrusion',source:src,'source-layer':'building',minzoom:13,paint:{'fill-extrusion-color':'#f2efe9','fill-extrusion-height':['coalesce',['get','render_height'],8],'fill-extrusion-base':['coalesce',['get','render_min_height'],0],'fill-extrusion-opacity':['interpolate',['linear'],['zoom'],13,0,14.5,0.85]}},labels?labels.id:undefined);
  }catch(e){}
  map.addSource('drive',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
  map.addLayer({id:'drive-casing',type:'line',source:'drive',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#ffffff','line-width':7,'line-opacity':0.95}});
  map.addLayer({id:'drive',type:'line',source:'drive',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#B8441F','line-width':4}});
  map.addSource('route',{type:'geojson',data:{type:'FeatureCollection',features:[]}});
  map.addLayer({id:'route',type:'line',source:'route',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#B8441F','line-width':2.5,'line-dasharray':[1,2.5],'line-opacity':0.9}});
  loaded=true; if(pending){update(pending);pending=null}
 });
 map.on('click',function(){if(Date.now()-markerTap>400)send({type:'tap'})});
}
function el(p,sel){
 var k=p.kind||'price',o=document.createElement('div'),d=document.createElement('div');o.appendChild(d);
 if(k==='price'){d.className='pill pop'+(sel?' sel':'');d.style.position='relative';d.textContent=p.label}
 else if(k==='host'){d.className='host pop';d.textContent=p.label}
 else if(k==='visited'){d.className='visited pop';var s=document.createElement('div');s.className='lb';s.textContent=p.label;d.appendChild(s)}
 else{d.className='pin pop'}
 o.addEventListener('click',function(ev){ev.stopPropagation();markerTap=Date.now();send({type:'marker',id:p.id})});
 return o;
}
function anchorFor(p){var k=p.kind||'price';return k==='price'?'bottom':k==='pin'?'bottom':'center'}
function update(d){
 if(!loaded){pending=d;return}
 cur=d;
 var seen={};
 d.points.forEach(function(p,i){
  var sel=p.id===d.selectedId; seen[p.id]=1;
  var m=markers[p.id];
  if(m&&m.__label===p.label&&m.__kind===(p.kind||'price')){
   m.setLngLat([p.lng,p.lat]);
   var e=m.getElement(); if((p.kind||'price')==='price'&&e.firstChild){e.firstChild.classList.toggle('sel',sel)}
   e.style.zIndex=sel?'10':'1';
  }else{
   if(m)m.remove();
   var e2=el(p,sel); e2.firstChild.style.animationDelay=(first?600+i*25:0)+'ms';
   m=new maplibregl.Marker({element:e2,anchor:anchorFor(p)}).setLngLat([p.lng,p.lat]).addTo(map);
   m.__label=p.label;m.__kind=p.kind||'price';markers[p.id]=m;
   e2.style.zIndex=sel?'10':'1';
  }
 });
 Object.keys(markers).forEach(function(id){if(!seen[id]){markers[id].remove();delete markers[id]}});
 var ds=map.getSource('drive');
 if(ds){ds.setData({type:'FeatureCollection',features:(d.line&&d.line.length>1)?[{type:'Feature',geometry:{type:'LineString',coordinates:d.line},properties:{}}]:[]})}
 var rs=map.getSource('route');
 if(rs){rs.setData({type:'FeatureCollection',features:(d.route&&d.points.length>1)?[{type:'Feature',geometry:{type:'LineString',coordinates:d.points.map(function(p){return [p.lng,p.lat]})},properties:{}}]:[]})}
 if(d.points.length&&(first||d.fit)){
  var b=new maplibregl.LngLatBounds();d.points.forEach(function(p){b.extend([p.lng,p.lat])});(d.line||[]).forEach(function(c){b.extend(c)});
  var go=function(){
   if(d.globe){map.flyTo({center:b.getCenter(),zoom:d.points.length>1?Math.min(3,Math.max(2,(function(){try{return (map.cameraForBounds(b,{padding:80})||{}).zoom}catch(e){return 3}})()||3)):2.6,pitch:15,bearing:-8,duration:2600,essential:true,curve:1.6})}
   else if(d.points.length===1&&!(d.line&&d.line.length>1)){map.flyTo({center:[d.points[0].lng,d.points[0].lat],zoom:13,pitch:50,bearing:-10,duration:first?2600:1100,essential:true})}
   else{try{map.fitBounds(b,{padding:{top:40,bottom:40,left:40,right:40},maxZoom:11,pitch:35,bearing:-10,duration:first?2600:1100,essential:true})}catch(e){map.flyTo({center:b.getCenter(),zoom:8,duration:1100})}}
  };
  if(first){setTimeout(go,450)}else go();
  first=false;
 }else if(d.selectedId&&d.selectedId!==lastSel&&markers[d.selectedId]){
  map.flyTo({center:markers[d.selectedId].getLngLat(),zoom:Math.max(map.getZoom(),11),pitch:50,speed:0.9,curve:1.3,essential:true,offset:[0,-60]});
 }
 lastSel=d.selectedId;
}
window.mz={update:update};
function onMsg(e){try{var raw=e.data&&e.data.mzIn?e.data.mzIn:e.data;var d=typeof raw==='string'?JSON.parse(raw):raw;if(d&&d.points)update(d)}catch(err){}}
window.addEventListener('message',onMsg);document.addEventListener('message',onMsg);
boot();
send({type:'ready'});
</script></body></html>`;
