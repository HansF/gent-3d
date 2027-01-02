export const surfaces = `
varying float facade;uniform float time;
uniform sampler2D paving;uniform float dusk;
uniform float closeup;
float noiseAt(vec2 v){return fract(sin(dot(mod(v,121.),vec2(12.9898,78.233)))*4375.5453);}
vec3 finish(vec3 paint,float shadow){
 vec3 n=normalize(cross(dFdx(world),dFdy(world)));
 vec3 c=paint;
 float glow=0.;
 bool course=world.x< -2340. && world.x> -2520. && world.z> -755. && world.z< -570.;
 if(closeup>.0 && ((course && world.y<-.1) || (world.x>-480. && world.x<80. && world.z>-1620. && world.z<-690.))){
  if(abs(n.y)>.95 && world.y<.10 && world.y>-.2){
   if(c.b>c.r*1.35){
    float r=sin(world.z*4.5+time*2.+sin(world.x*3.1))+sin(world.z*7.-time*1.7+world.x);
    c=mix(vec3(.13,.41,.47),vec3(.29,.64,.65),.5+.24*r);
    c+=.19*smoothstep(1.63,2.,r);
    c+=vec3(.7,.44,.17)*dusk*smoothstep(.35,1.7,r)*pow(max(0.,cos(world.z*.73+.04*sin(world.x*3.))),5.);
   }else if(abs(c.r-c.b)<.22){
    vec2 p=world.xz*mat2(.996,.09,-.09,.996)/vec2(.65,.39);
    p.x+=.5*mod(floor(p.y),2.);
    vec2 edge=abs(fract(p)-.5);
    float gap=smoothstep(.445,.5,max(edge.x,edge.y));
    c=mix(c,vec3(.77,.73,.68),.58)+.067*(noiseAt(floor(p))-.5)-.06*gap;
    c=mix(c,texture2D(paving,world.xz*.5).rgb,.36);
   }
  }else if(facade>.5 && world.y>.01){
   float u=abs(n.x)>abs(n.z)?world.z:world.x;
   float h=world.y;
   float seed=noiseAt(vec2(floor(u/7.95),1.));
   vec2 pane=fract(vec2(u/2.65,h/3.32));
   float width=h<3.32?.411:.263;
   vec2 d=abs(pane-vec2(.5,.52));
   float rim=max(d.x-width,d.y-.32);
   vec2 brick=vec2(u*3.6,h*9.);
   brick.x+=.5*mod(floor(brick.y),2.);
   c*=mix(vec3(1.),vec3(.91,.67,.56),step(.46,seed)*.72);
   c+=.027*(noiseAt(floor(brick))-.5);
   if(h<.4)c*=.65;
   if(rim<.032)c=vec3(.83,.79,.69);
   if(rim<0. && d.x>.012 && abs(pane.y-.65)>.016){
    c=mix(vec3(.14,.20,.24),vec3(.43,.55,.61),pane.y*.8);
    glow=step(.31,noiseAt(floor(vec2(u/2.65,h/3.32))));
   }
   if(h>2.65&&h<3.03)c=mix(vec3(.18,.33,.31),vec3(.65,.29,.2),step(.52,seed));
  }
 }
 vec3 colour=mix(paint,c,closeup)*shadow;
 return mix(colour, mix(colour*vec3(.42,.46,.66),vec3(1.,.72,.35),glow*closeup),dusk);
}`;
