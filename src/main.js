import * as T from 'three'
const $=id=>document.getElementById(id),canvas=document.querySelector('canvas'), scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,1,40000)
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})
renderer.setPixelRatio(Math.min(devicePixelRatio,1.6))
const places=[
['Stadshal',-140,-1157,180],['De Krook',174,-594,330],['Boekentoren',-95,-105,420],['Citadelpark',-427,630,850],['Gent-Sint-Pieters',-1310,740,950],['Gent-Zuid',419,-380,760],['Rabot',-1050,-2100],['Watersportbaan',-2460,-655],['Brugse Poort',-1860,-1590],['Coupure',-991,-860],['Ledeberg',1200,410],['Muide',315,-3370],['Gentbrugge',2340,315],['Moscou–Flora',2110,2220],['Sint-Amandsberg',1700,-1920],['Wondelgem',-1230,-4480],['The Loop',-2560,1840],['Schoonmeersen',-1770,1530],['Krijgslaan',-609,1460],['Blandijnberg',-121,0,500],['Sint-Pietersnieuwstraat',-5,-286,520],['Wintercircus',99,-572,220],['Heirnis',1300,-790],['Centrum',-207,-1250],['Sint-Pietersplein',-16,141,490]]
let x=65,z=-660,angle=-.28,tilted=true,show=true,ppm=1,dirty=true,W,H,pitch,detail,overview=false
const bg=new T.MeshBasicMaterial({color:0xffffff}),base=new T.Mesh(new T.PlaneGeometry(8000,9000),bg)
base.rotation.x=-Math.PI/2;base.position.set(40,-13,-1300);scene.add(base)
const loader=new T.TextureLoader()
function texture(file){loader.load(file,t=>{t.colorSpace=T.SRGBColorSpace;bg.map?.dispose();document.body.style.backgroundImage="none";bg.map=t;bg.needsUpdate=true;dirty=true;if(file.startsWith('preview'))texture('map.webp')})}
texture('preview.jpg')
const shade=loader.load('shade.webp',()=>{dirty=true})
const mat=new T.ShaderMaterial({uniforms:{shade:{value:shade}},side:T.DoubleSide,vertexShader:`
attribute float tint;
varying vec3 col;varying vec3 world;
void main(){
 world=(modelMatrix*vec4(position,1.)).xyz;
 float f=tint<0.?tint+65536.:tint;
 col=vec3(floor(f/2048.)/31.,mod(floor(f/32.),64.)/63.,mod(f,32.)/31.);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`,fragmentShader:`varying vec3 col;varying vec3 world;uniform sampler2D shade;
void main(){
 vec2 uv=vec2((world.x+3960.)/8000.,(3200.-world.z)/9000.);
 float h=texture2D(shade,uv).r*85.-10.;
 gl_FragColor=vec4(col*(1.-.26*smoothstep(.8,4.,h-world.y)),1.);
}`})
const tiles=new Map(),pending=new Set(),failed=new Set()
let wanted=[]
async function load(id){
 pending.add(id)
 try{
 const r=await fetch('tiles/'+id+'.bin')
 if(!r.ok)throw Error(r.status)
 let raw=await r.arrayBuffer()
 if(new Uint8Array(raw)[0]==31&&new Uint8Array(raw)[1]==139)raw=await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
 const a=new Int16Array(raw),v=new Int16Array(a.length*1.2)
 for(let i=0,j=0;i<a.length;i+=10)for(let k=0;k<9;k+=3){v[j++]=a[i+k];v[j++]=a[i+k+1];v[j++]=a[i+k+2];v[j++]=a[i+9]}
 const g=new T.BufferGeometry(),b=new T.InterleavedBuffer(v,4)
 g.setAttribute('position',new T.InterleavedBufferAttribute(b,3,0))
 g.setAttribute('tint',new T.InterleavedBufferAttribute(b,1,3))
 const mesh=new T.Mesh(g,mat);mesh.scale.setScalar(.02);mesh.position.set(id%20*400-3760,0,Math.floor(id/20)*400-5600)
 tiles.set(id,mesh);scene.add(mesh)
 }catch(e){failed.add(id);console.warn(id,e)}
 finally{pending.delete(id);dirty=true}
}
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h))
function fit(){return Math.min(W/8400,H/9550)}
function resize(){W=innerWidth;H=innerHeight;renderer.setSize(W,H);dirty=true}
resize();ppm=Math.max(Math.max(W,H)/1450,Math.min(W/1200,H/945));window.onresize=resize
const pins=places.map(p=>{const b=document.createElement('button');b.textContent=p[0];b.className='pin';b.onclick=()=>jump(p);$('labels').append(b);return b})
function jump([name,a,b,size=1050]){x=a;z=b;ppm=Math.min(W,H)/size;tilted=true;dirty=true;closeList()}
function local(dx,dy){const c=Math.cos(angle),s=Math.sin(angle);dy/=Math.cos(pitch);return [(dx*c+dy*s)/ppm,(dy*c-dx*s)/ppm]}
function zoom(f,u=W/2,v=H/2){let [a,b]=local(u-W/2,v-H/2);const old=ppm;ppm=clamp(ppm*f,fit(),16);x+=a*(1-old/ppm);z+=b*(1-old/ppm);dirty=true}
function frame(){
 requestAnimationFrame(frame);if(!dirty)return;dirty=false
 ppm=clamp(ppm,fit(),16);x=clamp(x,-3960,4040);z=clamp(z,-5800,3200)
 const span=Math.max(W,H)/ppm
 detail=span<=2450
 pitch=tilted?clamp((2450-span)/900,0,1)*.68:0
 const c=Math.cos(angle),s=Math.sin(angle),cos=Math.cos(pitch)
 camera.position.set(x+16000*Math.sin(pitch)*s,16000*cos,z+16000*Math.sin(pitch)*c)
 camera.up.set(-s*cos,Math.sin(pitch),-c*cos);camera.lookAt(x,0,z)
 camera.left=-W/ppm/2;camera.right=-camera.left;camera.top=H/ppm/2;camera.bottom=-camera.top;camera.updateProjectionMatrix();camera.updateMatrixWorld()
 const rank=[]
 if(detail)for(let id=0;id<460;id++){
 const a=id%20*400-3760-x,b=Math.floor(id/20)*400-5600-z
 if(Math.abs(a*c-b*s)<camera.right+465&&Math.abs(a*s+b*c)<camera.top/cos+465)rank.push([id,a*a+b*b])}
 wanted=rank.sort((a,b)=>a[1]-b[1]).map(p=>p[0])
 for(const [id,m] of tiles){m.visible=wanted.includes(id);if(!m.visible&&tiles.size>Math.max(32,wanted.length+5)){scene.remove(m);m.geometry.dispose();tiles.delete(id)}}
 const need=wanted.filter(id=>!tiles.has(id)&&!failed.has(id))
 for(const id of need)if(pending.size<5&&!pending.has(id))load(id)
 $('status').hidden=!need.length&&!!bg.map&&!wanted.some(i=>failed.has(i))
 $('status').textContent=need.length?'Details laden…':!bg.map?'Kaart laden…':'Enkele delen ontbreken · herlaad de kaart'
 $('north').firstChild.style.transform='rotate('+(-angle)+'rad)'
 for(const [id,v] of [['flat',!tilted],['tilt',tilted],['names',show]])$(id).classList.toggle('on',v)
 let meters=[1,2,5,10,20,50,100,200,500,1000,2000].filter(n=>n*ppm<113).pop()||1
 $('scale').style.width=meters*ppm+'px';$('scale').textContent=meters>=1000?meters/1000+' km':meters+' m'
 const used=[]
 pins.forEach((b,i)=>{
 b.hidden=true;if(!show)return
 const [,a,d]=places[i],v=new T.Vector3(a,detail?17:-13,d).project(camera),u=(v.x+1)*W/2,h=(1-v.y)*H/2
 if(u<60||u>W-62||h<37||h>H-42||(u<410&&h<126)||used.some(([l,t])=>Math.abs(u-l)<137&&Math.abs(h-t)<48))return
 used.push([u,h]);b.hidden=false;b.style.left=u+'px';b.style.top=h+'px'
 })
 renderer.render(scene,camera)
}
frame()
$('plus').onclick=()=>zoom(1.6);$('minus').onclick=()=>zoom(1/1.6)
$('north').onclick=()=>{angle=0;dirty=true}
$('fit').onclick=()=>{x=40;z=-1300;angle=0;tilted=false;ppm=fit();dirty=true}
$('tilt').onclick=()=>{tilted=true;ppm=Math.max(ppm,Math.max(W,H)/1400);dirty=true}
$('flat').onclick=()=>{tilted=false;angle=0;dirty=true}
$('names').onclick=()=>{show=!show;dirty=true}
$('credit').onclick=()=>$('info').showModal()
const input=$('search'),list=$('results')
function closeList(){list.hidden=true;input.blur();input.value=''}
input.onfocus=input.oninput=()=>{
 list.hidden=false;list.replaceChildren()
 const clean=t=>t.toLowerCase().replace(/[- –]/g,'')
 for(const p of places.filter(p=>clean(p[0]).includes(clean(input.value)))){
 const b=document.createElement('button');b.innerHTML=p[0]+'<small>↗</small>';b.onclick=()=>jump(p);list.append(b)}
 if(!list.children.length)list.innerHTML='<p style="padding:0 16px">Geen plek gevonden</p>'
}
input.onkeydown=e=>{if(e.key=='Enter')list.querySelector('button')?.click();if(e.key=='Escape')closeList()}
canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(-clamp(e.deltaY*(e.deltaMode?18:1),-200,200)*.0025),e.clientX,e.clientY)}
canvas.ondblclick=e=>zoom(2,e.clientX,e.clientY)
canvas.oncontextmenu=e=>e.preventDefault()
const pointers=new Map()
function gesture(){const [a,b]=pointers.values();return b?[(a.clientX+b.clientX)/2,(a.clientY+b.clientY)/2,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY),Math.atan2(a.clientY-b.clientY,a.clientX-b.clientX)]:[a.clientX,a.clientY]}
canvas.onpointerdown=e=>{closeList();canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,e)}
canvas.onpointerup=canvas.onpointercancel=e=>pointers.delete(e.pointerId)
canvas.onpointermove=e=>{
 if(!pointers.has(e.pointerId))return
 const [a,b,d,t]=gesture();pointers.set(e.pointerId,e);const [u,v,r,q]=gesture()
 if(e.buttons===2||e.shiftKey)angle-=(u-a)*.008
 else{const [dx,dz]=local(u-a,v-b);x-=dx;z-=dz;if(d&&r){zoom(r/d,u,v);angle-=q-t}}
 dirty=true
}
