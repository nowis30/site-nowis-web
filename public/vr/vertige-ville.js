// La ville de « Vertige » : une heure bleue après la pluie, à l'échelle réelle (1 unité = 1 mètre).
// Aucun fichier d'image : les vitres, les pièces derrière, les néons et la rue mouillée sont calculés.
export const ETAGE=3.6,HAUT=88*ETAGE
export const FACE=-.72 // le plan de la vitre qu'on lave
export const TOUR_A={x0:-2.55,x1:31.45,z0:-40.7,z1:FACE},TOUR_B={x0:-50,x1:-16.1,z0:-34,z1:FACE}
const AVENUE={c:-9.1,pas:62,l:14},RUE={c:10.3,pas:82,l:22}
// Un hasard qui se répète : la ville est la même pour tout le monde.
export function hasard(g){return()=>{g=g+0x6D2B79F5|0;let t=Math.imul(g^g>>>15,1|g);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

const COMMUN=/*glsl*/`
  precision highp float;
  uniform float uT,uHaut,uOnde,uBrume,uDetail;uniform samplerCube uEnv;uniform float uEnvOK,uInverse;uniform vec3 uOeil,uPhoto;
  float h1(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
  vec3 h3(vec2 p){vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));a+=dot(a,a.yxz+33.33);return fract((a.xxy+a.yzz)*a.zyx);}
  float bruit2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
  const vec2 SOLEIL=vec2(.35,.937);
  vec3 ciel(vec3 d){
    float h=max(d.y,0.),s=max(dot(normalize(d.xz+1e-5),SOLEIL),0.);
    vec3 bas=mix(vec3(.13,.16,.31),vec3(1.25,.46,.17),pow(s,3.5));
    bas+=vec3(.42,.10,.26)*pow(s,1.3)*.55;
    vec3 c=mix(bas,mix(vec3(.055,.12,.29),vec3(.30,.20,.36),pow(s,2.)),smoothstep(0.,.20,h));
    return mix(c,vec3(.012,.030,.095),smoothstep(.10,.72,h));
  }
  // La façade miroir : derrière elle, on ne garde que la ville retournée. C'est un vrai miroir, il suit chaque mouvement de tête.
  const float GLACE=${FACE.toFixed(2)};
  bool dansGlace(vec3 p,vec3 e){float t=(GLACE-e.z)/(p.z-e.z);vec2 q=mix(e.xy,p.xy,t);return t>0.&&t<1.&&q.x>${TOUR_A.x0.toFixed(2)}&&q.x<${TOUR_A.x1.toFixed(2)}&&q.y>0.&&q.y<${(HAUT+14.4).toFixed(2)};}
  void filtrer(vec3 p){
    if(uInverse<.5){if(p.z<GLACE-.01&&dansGlace(p,uOeil))discard;}
    else if(p.z<GLACE+.01||!dansGlace(vec3(p.xy,2.*GLACE-p.z),vec3(uOeil.xy,2.*GLACE-uOeil.z)))discard;
  }
  // L'air de la ville : plus on regarde loin et bas, plus la lueur des rues remplit l'image.
  vec3 brume(vec3 c,vec3 p){
    vec3 v=p-uOeil;float d=length(v);v/=max(d,.001);
    float bas=exp(-max(p.y,0.)/70.),f=1.-exp(-d*(.00082+.00075*bas)*uBrume);
    vec3 air=ciel(vec3(v.x,.03,v.z))*.50+vec3(.095,.055,.085)*bas;
    return mix(c,air,clamp(f,0.,1.));
  }
  vec3 miroir(vec3 r){vec3 c=ciel(r);return uEnvOK>.5?textureLod(uEnv,r,.7).rgb:(r.y<0.?vec3(.05,.05,.08):c);}
  // Ailleurs, le reflet s'accroche à la façade d'en face (à L mètres), et devient flou au loin comme sur du vrai verre.
  vec3 miroirDe(vec3 p,vec3 r,vec3 n,float L){
    vec3 v=p-uPhoto;float d=length(v),pres=1.-smoothstep(35.,110.,d),t=min(L/max(abs(dot(r,n)),.06),160.);
    vec3 q=normalize(mix(r,normalize(v+r*t),pres));vec3 net=uEnvOK>.5?textureLod(uEnv,q,mix(3.8,2.1,pres)).rgb:miroir(r);
    return mix(mix(net,ciel(r),r.y>0.?.45:.0),net,pres);
  }
`
const FIN='\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n'

/* La grille d'une façade, partagée par les tours et par la vitre qu'on lave. */
const FACADE=/*glsl*/`
  float bande(float x,float a,float b,float w){w=max(w,1e-4);return clamp((x-a)/w+.5,0.,1.)*clamp((b-x)/w+.5,0.,1.);}
  // Une vraie pièce derrière chaque vitre : murs, plafond, plancher, lampes, sans aucun objet de plus.
  vec3 piece(vec2 p,vec2 taille,vec3 d,vec2 id,float allume){
    vec3 a=h3(id+3.1),b=h3(id+17.7);float P=3.+3.*a.x;
    float tx=((d.x>0.?taille.x:0.)-p.x)/(abs(d.x)<1e-4?1e-4:d.x),ty=((d.y>0.?taille.y:0.)-p.y)/(abs(d.y)<1e-4?1e-4:d.y),tz=P/max(d.z,1e-3);
    float t=min(tz,min(tx,ty));vec3 q=vec3(p,0.)+d*t;
    vec3 lampe=mix(vec3(1.,.72,.42),vec3(.74,.87,1.),step(.62,b.x));lampe=mix(lampe,vec3(1.,.30,.62),step(.975,b.y));lampe=mix(lampe,vec3(.25,.7,1.),step(.985,b.z));
    vec3 mur=mix(vec3(.60,.54,.47),h3(id+41.)*.7+.15,.16);vec3 c;
    if(t==ty)c=d.y>0.?vec3(.7)+3.2*bande(fract(q.x/taille.x*1.),.25,.75,.02)*bande(fract(q.z/1.8),.3,.55,.02):mur*.35;
    else if(t==tz){c=mur*.85;c=mix(c,mix(vec3(.5),h3(id+9.),.5),bande(q.x/taille.x,.25,.62,.01)*bande(q.y/taille.y,.42,.68,.01));c*=q.y<.95&&a.y>.4?.3:1.;}
    else {c=mur*.68;c*=q.y<1.9&&q.z>1.6&&a.z>.5?.42:1.;}
    c*=mix(1.15,.45,q.z/P);
    return c*lampe*mix(.028,1.35+b.z*.7,allume);
  }
`
const SOMMET=/*glsl*/`
  attribute vec3 iPos,iTaille,iTeinte;attribute vec4 iStyle;uniform float uInverse;
  varying vec3 vP,vN,vTeinte;varying vec2 vUV;varying vec4 vStyle;varying vec3 vT;
  void main(){
    vec3 p=iPos+vec3(position.x*iTaille.x,(position.y+.5)*iTaille.y,position.z*iTaille.z);
    vN=normal;vP=p;vec3 g=p;if(uInverse>.5)g.z=${(2*FACE).toFixed(2)}-g.z;vTeinte=iTeinte;vStyle=iStyle;vT=iTaille;
    vec3 t=abs(normal.x)>.5?vec3(0.,0.,-sign(normal.x)):vec3(sign(normal.z),0.,0.);
    float L=abs(normal.x)>.5?iTaille.z:iTaille.x;
    vUV=vec2(dot(p-iPos,t)+L*.5,p.y);
    gl_Position=projectionMatrix*viewMatrix*vec4(g,1.);
  }`
const MURS=COMMUN+FACADE+/*glsl*/`
  varying vec3 vP,vN,vTeinte;varying vec2 vUV;varying vec4 vStyle;varying vec3 vT;
  void main(){
    if(vStyle.y>8.5&&vN.z>.5)discard;filtrer(vP);
    vec3 n=floor(normalize(vN)+.5),d=normalize(vP-uOeil);float g=vStyle.x,type=vStyle.y;vec3 c;
    vec3 lueur=mix(vec3(1.05,.50,.28),h3(floor(vP.xz/34.)+g)*1.3,.45)*(exp(-vP.y/15.)*.85+exp(-vP.y/60.)*.13);
    vec3 jour=ciel(vec3(n.x,.35,n.z))*.55+vec3(.95,.42,.2)*max(dot(n.xz,SOLEIL),0.)*.34;
    if(n.y>.5){
      // Un toit mouillé : gravier, flaques qui reflètent le ciel, muret tout autour.
      vec2 b=min(vP.xz-0.,0.)*0.;vec2 bord=abs(vUV-vUV);float f=bruit2(vP.xz*.35+g*9.),k=bruit2(vP.xz*3.);
      c=vTeinte*(.05+.07*k)+ciel(vec3(0.,1.,.0))*.10;float eau=smoothstep(.52,.62,f);
      vec3 r=reflect(d,normalize(vec3((k-.5)*.03,1.,(f-.5)*.03)));float F=.03+.97*pow(1.-max(-d.y,0.),5.);
      c=mix(c*(1.-.45*eau),miroirDe(vP,r,vec3(0.,1.,0.),60.),eau*clamp(F+.10,0.,1.));c+=lueur*.05;
    }else{
      float L=abs(n.x)>.5?vT.z:vT.x,col=max(1.,floor(L/vStyle.z+.5));vec2 taille=vec2(L/col,${ETAGE.toFixed(1)});
      vec2 q=vUV/taille,id=floor(q),f=fract(q),w=fwidth(q);float flou=smoothstep(.30,1.05,max(w.x,w.y));
      bool rez=vUV.y<${(ETAGE*1.5).toFixed(2)}&&type<8.5;
      vec4 cadre=type<.5||type>8.5?vec4(.022,.978,.20,.985):type<1.5?vec4(.20,.80,.26,.86):type<2.5?vec4(.27,.73,.22,.80):vec4(.04,.96,.30,.92);
      if(rez){q=vUV/vec2(L/max(1.,floor(L/5.)),${(ETAGE*1.5).toFixed(2)});id=floor(q);f=fract(q);w=fwidth(q);taille=vec2(L/max(1.,floor(L/5.)),${(ETAGE*1.5).toFixed(2)});cadre=vec4(.04,.96,.06,.72);flou=smoothstep(.30,1.05,max(w.x,w.y));}
      float plein=(cadre.y-cadre.x)*(cadre.w-cadre.z),vitre=mix(bande(f.x,cadre.x,cadre.y,w.x)*bande(f.y,cadre.z,cadre.w,w.y),plein,flou);
      vec2 cle=id+floor(g*977.)+vec2(n.x*31.,n.z*57.);float a=h1(cle),part=rez?.92:vStyle.w*(1.+.5*smoothstep(0.,60.,uOnde-length(vP.xz-vec2(-16.,0.))));
      // Tout un étage de bureaux s'allume souvent ensemble.
      a=mix(a,h1(vec2(id.y,g*91.)),type<.5?.55:.12);
      float allume=mix(smoothstep(part+.02,part-.02,a),part,flou);
      vec3 t=abs(n.x)>.5?vec3(0.,0.,-sign(n.x)):vec3(sign(n.z),0.,0.);vec3 dl=vec3(dot(d,t),d.y,max(-dot(d,n),.02));
      vec3 dedans;
      if(uDetail>.5&&flou<.98){dedans=piece(f*taille,taille,dl,cle,allume);dedans=mix(dedans,vec3(.62,.47,.33)*allume,flou);}
      else dedans=mix(vec3(1.,.72,.42),vec3(.74,.87,1.),step(.62,h1(cle+4.)))*(.02+allume*.62);
      float store=step(.62,h1(cle+7.7))*step(1.-h1(cle+2.2)*.8,f.y)*(1.-flou);dedans=mix(dedans,vec3(.55,.5,.44)*(.05+allume*.5),store*.85);
      // Chaque panneau est posé un cheveu de travers : c'est ce qui casse les reflets sur les vraies tours.
      vec3 nn=normalize(n+(h3(cle+61.)-.5)*(type>8.5?.003:.007)*(1.-flou));float F0=type>8.5?.62:type<.5?.26:type<2.5?.06:.32;float large=abs(n.x)>.5?13.5:22.;
      float F=F0+(1.-F0)*pow(1.-dl.z,5.);
      vec3 teinteVitre=type>8.5?vec3(.80,.92,1.):mix(vec3(.80,.93,.98),vec3(1.,.90,.76),step(.75,fract(g*7.3)));
      vec3 verre=dedans*(1.-F)*teinteVitre+miroirDe(vP,reflect(d,nn),n,large)*F*teinteVitre;
      float grain=.86+.14*bruit2(vUV*vec2(2.2,5.));if(type>1.5&&type<2.5)grain*=.80+.20*mix(bande(fract(vUV.y*7.),.12,1.,fwidth(vUV.y*7.)),.88,smoothstep(.2,.8,fwidth(vUV.y*7.)));
      grain*=.82+.18*bruit2(vec2(vUV.x*1.3,vUV.y*.06+g*40.)); // coulisses de pluie
      vec3 mur=vTeinte*grain*(jour+lueur);
      if(type<.5||type>8.5||type>2.5){float F2=.10+.5*pow(1.-dl.z,5.);mur=mix(mur,miroirDe(vP,reflect(d,n),n,large),F2);}
      c=mix(mur,verre,vitre);
      if(rez){float e=bande(f.y,.77,.93,w.y)*step(.35,h1(cle+5.));vec3 ne=h3(cle+13.);ne=pow(ne/max(ne.x,max(ne.y,ne.z)),vec3(2.4));c+=ne*e*1.9;c+=dedans*vitre*.35;}
      if(type>2.5&&type<3.5){float l=bande(f.x,0.,.035,w.x)+bande(f.x,.965,1.,w.x);vec3 ne=h3(vec2(g*51.,2.));ne=pow(ne/max(ne.x,max(ne.y,ne.z)),vec3(3.));c+=ne*mix(l,.07,flou)*1.5*(.6+.4*sin(uT*.8+vUV.y*.05+g*20.));}
    }
    c=brume(c,vP);gl_FragColor=vec4(c,1.);${FIN}
  }`
const SOL=COMMUN+FACADE+/*glsl*/`
  varying vec3 vP;uniform sampler2D uTaches;
  float per(float x,float c,float p){return mod(x-c+p*.5,p)-p*.5;}
  void main(){
    filtrer(vP);vec3 d=normalize(vP-uOeil);float x=per(vP.x,${AVENUE.c.toFixed(1)},${AVENUE.pas}.),z=per(vP.z,${RUE.c.toFixed(1)},${RUE.pas}.);
    float wx=fwidth(vP.x),wz=fwidth(vP.z),dansA=bande(x,-4.6,4.6,wx),dansR=bande(z,-7.6,7.6,wz),route=max(dansA,dansR);
    float n1=bruit2(vP.xz*.21),n2=bruit2(vP.xz*2.3),n3=bruit2(vP.xz*9.);
    vec3 asphalte=vec3(.030,.032,.037)*(.7+.5*n2),trottoir=vec3(.15,.145,.14)*(.75+.35*n2);
    float dalle=max(1.-bande(fract(vP.x/1.5),.02,.98,wx/1.5),1.-bande(fract(vP.z/1.5),.02,.98,wz/1.5));trottoir*=1.-.35*dalle*(1.-smoothstep(.2,.8,max(wx,wz)));
    vec3 c=mix(trottoir,asphalte,route);
    // Marquage : lignes, pointillés et passages piétons.
    float enA=dansA*(1.-dansR),enR=dansR*(1.-dansA),blanc=0.;
    blanc+=enA*bande(abs(x),.06,.20,wx)*1.;
    blanc+=enR*(bande(abs(z),.06,.20,wz)+bande(abs(z),3.62,3.78,wz)*bande(fract(vP.x/7.),.0,.42,wx/7.));
    blanc+=enA*bande(abs(z),8.3,11.2,wz)*bande(fract(vP.x/1.1),.25,.75,wx/1.1)+enR*bande(abs(x),5.3,8.2,wx)*bande(fract(vP.z/1.1),.25,.75,wz/1.1);
    c=mix(c,vec3(.55,.54,.50),clamp(blanc,0.,1.)*(.65+.3*n3));
    // Lampadaires : des ronds de lumière chaude le long des rues.
    float lx=per(vP.x,0.,22.),lz=per(vP.z,0.,22.);
    vec2 la=vec2(abs(x)-5.6,lz),lr=vec2(lx,abs(z)-8.8);float lampe=exp(-dot(la,la)/26.)+exp(-dot(lr,lr)/26.);
    vec3 tache=texture2D(uTaches,vP.xz/900.+.5).rgb;
    vec3 lum=ciel(vec3(0.,1.,0.))*1.2+vec3(1.25,.74,.40)*lampe*1.5+tache*1.5;c*=lum*1.25;
    // La rue mouillée renvoie les néons en longues traînées.
    float eau=mix(.45,1.,smoothstep(.35,.62,n1))*mix(.55,1.,route);vec3 nn=normalize(vec3((n3-.5)*.016+(n2-.5)*.022,1.,(bruit2(vP.zx*9.+7.)-.5)*.016+(n2-.5)*.022));
    float F=.035+.965*pow(1.-clamp(-d.y,0.,1.),5.);c=c*(1.-.4*eau)+miroirDe(vP,reflect(d,nn),vec3(0.,1.,0.),45.)*F*eau+tache*tache*eau*.55*(.35+.65*route)+vec3(1.,.62,.33)*lampe*eau*.10;
    c=brume(c,vP);gl_FragColor=vec4(c,1.);${FIN}
  }`
const DOME=COMMUN+/*glsl*/`
  varying vec3 vP;
  float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*bruit2(p);p=p*2.03+17.;a*=.5;}return s;}
  void main(){
    vec3 d=normalize(vP);filtrer(uOeil+d*2000.);vec3 c=ciel(d);
    if(d.y>.012){
      vec2 q=d.xz/(d.y+.16);float n=fbm(q*1.25+vec2(uT*.004,0.)),m=smoothstep(.46,.80,n)*smoothstep(.012,.16,d.y),s=pow(max(dot(normalize(d.xz),SOLEIL),0.),2.);
      vec3 nuage=mix(vec3(.10,.12,.21),vec3(1.05,.40,.26),s*(1.-smoothstep(.0,.55,d.y)))*(.55+.8*smoothstep(.75,.45,n));
      c=mix(c,nuage,m*.82);
      vec2 e=floor(d.xz/(d.y+.3)*170.);float et=step(.9972,h1(e))*smoothstep(.35,.8,d.y)*(1.-m);c+=vec3(.8,.9,1.)*et*(.4+.4*sin(uT*2.+h1(e+3.)*40.));
    }else c=mix(c,ciel(vec3(d.x,.03,d.z))*.50+vec3(.095,.055,.085),smoothstep(.012,-.10,d.y));
    gl_FragColor=vec4(c,1.);${FIN}
  }`
/* Les enseignes : tubes de néon, panneaux de lumière animés. */
const ENSEIGNES_V=/*glsl*/`
  attribute vec3 iPos,iTeinte;attribute vec4 iUV;attribute vec4 iForme; // forme : largeur, hauteur, angle, genre
  uniform float uHalo,uInverse;varying vec2 vUV,vQ;varying vec3 vTeinte,vP;varying float vGenre,vGraine;
  void main(){
    float c=cos(iForme.z),s=sin(iForme.z);vec2 g=position.xy*iForme.xy;if(uHalo>.5)g+=sign(position.xy)*min(iForme.x,iForme.y)*.9+sign(position.xy)*.8;
    vec3 p=iPos+vec3(c*g.x,g.y,-s*g.x)+vec3(s,0.,c)*(uHalo>.5?.5:.0);
    vQ=position.xy*2.;vUV=iUV.xy+(position.xy+.5)*iUV.zw;vTeinte=iTeinte;vP=p;vGenre=iForme.w;vGraine=fract(iPos.x*.37+iPos.y*.11+iPos.z*.73);if(uInverse>.5)p.z=${(2*FACE).toFixed(2)}-p.z;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`
const ENSEIGNES_F=COMMUN+/*glsl*/`
  uniform sampler2D uAtlas;uniform float uHalo;varying vec2 vUV,vQ;varying vec3 vTeinte,vP;varying float vGenre,vGraine;
  void main(){
    filtrer(vP);float onde=smoothstep(0.,40.,uOnde-length(vP.xz-vec2(-16.,0.))),vie=1.;
    if(vGraine>.86)vie=.55+.45*step(.18,h1(vec2(floor(uT*11.),vGraine*91.)));else if(vGraine<.2)vie=.7+.3*sin(uT*2.4+vGraine*60.);
    float force=mix(1.,1.7,onde)*vie;vec3 c;
    if(uHalo>.5){
      float r=length(max(abs(vQ)-.35,0.)/.65);float a=pow(max(1.-r,0.),2.4);
      vec3 v=vP-uOeil;float d=length(v);c=vTeinte*a*.20*force*exp(-d*.0016*uBrume)*(1.+d*.0012);
      gl_FragColor=vec4(c,1.);${FIN}return;
    }
    if(vGenre>.5){
      // Écran géant : des vagues de couleurs passées dans une grille de points.
      vec2 px=vec2(48.,48.),q=(floor(vQ*px*.5)+.5)/px*2.,f=fract(vQ*px*.5)-.5;float t=uT*.5+vGraine*30.;
      vec3 a=.5+.5*cos(vec3(0.,2.1,4.2)+q.x*2.2+sin(q.y*3.+t)*1.6+t*1.2+vGraine*9.);a=pow(a,vec3(2.2));
      a+=vec3(1.)*smoothstep(.06,.0,abs(length(q-vec2(sin(t)*.4,cos(t*.8)*.3))-.35-.1*sin(t*2.)))*.8;
      float w=fwidth(vQ.x*px.x*.5);c=a*mix(smoothstep(.5,.25,length(f))*1.7,.85,smoothstep(.25,.9,w))*1.35*force;
    }else{
      vec2 m=texture2D(uAtlas,vUV).rg;c=vec3(.012,.013,.02)+vTeinte*m.g*.45*force+mix(vTeinte*2.4,vec3(2.),.32)*m.r*force;
    }
    c=brume(c,vP);gl_FragColor=vec4(c,1.);${FIN}
  }`
/* Traits de lumière, antennes, garde-corps lointains. */
const TRAITS_V=/*glsl*/`
  attribute vec3 iPos,iTaille,iTeinte;uniform float uInverse;varying vec3 vP,vTeinte,vN;
  void main(){vec3 p=iPos+position*iTaille;vP=p;if(uInverse>.5)p.z=${(2*FACE).toFixed(2)}-p.z;vTeinte=iTeinte;vN=normal;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`
const TRAITS_F=COMMUN+/*glsl*/`
  varying vec3 vP,vTeinte,vN;
  void main(){filtrer(vP);float k=max(vTeinte.x,max(vTeinte.y,vTeinte.z));vec3 c=vTeinte;
    if(k<1.)c*=ciel(vec3(vN.x,.5,vN.z))*.6+vec3(.9,.45,.25)*(max(dot(vN.xz,SOLEIL),0.)*.4+exp(-vP.y/18.)*.6);
    else if(c.x>1.9&&c.y<.2)c*=.25+.75*step(.5,fract(uT*.5+vP.x*.13));
    else c*=mix(1.,1.7,smoothstep(0.,40.,uOnde-length(vP.xz-vec2(-16.,0.))));
    c=brume(c,vP);gl_FragColor=vec4(c,1.);${FIN}}`
/* Autos et passants : tout bouge dans la carte graphique, sans travail pour le casque. */
const TRAFIC_V=/*glsl*/`
  attribute vec3 aCouleur;attribute vec4 iVoie;attribute vec4 iAllure;attribute vec3 iTeinte; // voie : axe, fixe, départ, vitesse
  uniform float uT;varying vec3 vP,vC,vN;varying float vL;
  void main(){
    float L=iAllure.x,s=sign(iVoie.w),a=mod(iVoie.z+iVoie.w*uT+L*.5,L)-L*.5;
    vec3 q=position*iAllure.y;q.y+=iAllure.z*abs(sin(uT*7.+iVoie.z))*.05;vec3 n=normal;
    // Le modèle avance vers -z.
    vec3 p=iVoie.x<.5?vec3(-s*q.z,q.y,s*q.x):vec3(-s*q.x,q.y,-s*q.z);vN=iVoie.x<.5?vec3(-s*n.z,n.y,s*n.x):vec3(-s*n.x,n.y,-s*n.z);
    p+=iVoie.x<.5?vec3(a,0.,iVoie.y):vec3(iVoie.y,0.,a);
    vP=p;vL=step(1.2,max(aCouleur.r,max(aCouleur.g,aCouleur.b)));vC=aCouleur.r<0.?iTeinte:aCouleur;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`
const TRAFIC_F=COMMUN+/*glsl*/`
  varying vec3 vP,vC,vN;varying float vL;
  void main(){filtrer(vP);vec3 n=normalize(vN),d=normalize(vP-uOeil),c=vC;
    if(vL<.5){c*=ciel(vec3(0.,1.,0.))*2.6+vec3(1.,.62,.36)*(.35+.45*max(n.y,0.));float F=.05+.6*pow(1.-max(-dot(d,n),0.),4.);c+=miroir(reflect(d,n))*F*step(-.5,-abs(vC.r-.02)+.4);}
    c=brume(c,vP);gl_FragColor=vec4(c,1.);${FIN}}`
const NUAGES_V=/*glsl*/`attribute vec4 iNuage;uniform float uT;varying vec2 vQ;varying vec3 vP;varying float vG;
  void main(){vec3 p=vec3(iNuage.x+position.x*iNuage.w,iNuage.y,iNuage.z+position.y*iNuage.w*.62);p.x=mod(p.x-position.x*iNuage.w+uT*1.6+420.,840.)-420.+position.x*iNuage.w;vP=p;vQ=position.xy*2.;vG=iNuage.x*.37+iNuage.z;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`
const NUAGES_F=COMMUN+/*glsl*/`varying vec2 vQ;varying vec3 vP;varying float vG;
  void main(){filtrer(vP);float r=length(vQ),n=bruit2(vQ*2.4+vG)*.6+bruit2(vQ*5.5+vG*2.)*.4,a=smoothstep(1.,.15,r)*smoothstep(.34,.78,n);
    a*=smoothstep(4.,46.,abs(uOeil.y-vP.y))*.42;vec3 c=vec3(.33,.27,.40)+vec3(.35,.15,.12)*max(dot(normalize(vP.xz-uOeil.xz+.01),SOLEIL),0.);
    gl_FragColor=vec4(brume(c,vP),a);${FIN}}`

/* La façade miroir : les montants, les pièces allumées, et ce qui reste laisse passer la ville retournée. */
const GLACE_F=COMMUN+FACADE+/*glsl*/`
  varying vec3 vP;
  void main(){
    vec3 d=normalize(vP-uOeil),n=vec3(0.,0.,1.);vec2 taille=vec2(1.7,${ETAGE.toFixed(1)}),q=vec2((vP.x+${(-TOUR_A.x0).toFixed(2)})/1.7,vP.y/${ETAGE.toFixed(1)}),id=floor(q),f=fract(q),w=fwidth(q);float flou=smoothstep(.30,1.05,max(w.x,w.y));
    float vitre=mix(bande(f.x,.022,.978,w.x)*bande(f.y,.20,.985,w.y),.75,flou),a=mix(h1(id+3.),h1(vec2(id.y,28.8)),.3),allume=mix(smoothstep(.36,.32,a),.34,flou);
    vec3 dl=vec3(d.x,d.y,max(-d.z,.02));float F=.64+.36*pow(1.-dl.z,5.);
    vec3 dedans=uDetail>.5&&flou<.98?mix(piece(f*taille,taille,dl,id+4.,allume),vec3(.62,.47,.33)*allume,flou):vec3(1.,.76,.5)*(.02+allume*.62);
    vec3 mur=vec3(.085,.10,.125)*(.82+.18*bruit2(vec2(vP.x*1.3,vP.y*.06)))*(ciel(vec3(0.,.35,1.))*.55+vec3(.62,.44,.34)*.34+vec3(1.05,.5,.28)*(exp(-vP.y/15.)*.85+exp(-vP.y/60.)*.13));mur+=ciel(reflect(d,n))*.10;
    float opaque=uEnvOK>.5?mix(1.,1.-F,vitre):1.;vec3 c=mix(mur,uEnvOK>.5?dedans*vec3(.80,.92,1.):dedans*(1.-F)+ciel(reflect(d,n))*F,vitre*(1.-F)/max(vitre*(1.-F)+1.-vitre,1e-3));
    gl_FragColor=vec4(brume(c,vP),opaque);${FIN}
  }`

// Colle plusieurs géométries en une, avec une couleur par morceau. Une couleur négative = la teinte de l'auto.
export function coller(T,l){
  const p=[],n=[],c=[],uv=[]
  for(const {g,m,k=[1,1,1]} of l){const x=(g.index?g.toNonIndexed():g.clone());if(m)x.applyMatrix4(m);p.push(...x.attributes.position.array);n.push(...x.attributes.normal.array);uv.push(...x.attributes.uv?.array||new Array(x.attributes.position.count*2).fill(0));for(let i=0;i<x.attributes.position.count;i++)c.push(...k);x.dispose()}
  const r=new T.BufferGeometry();r.setAttribute('position',new T.Float32BufferAttribute(p,3));r.setAttribute('normal',new T.Float32BufferAttribute(n,3));r.setAttribute('uv',new T.Float32BufferAttribute(uv,2));r.setAttribute('aCouleur',new T.Float32BufferAttribute(c,3));return r
}
function auto(T){
  const B=(x,y,z,a,b,c,k,px=1)=>{const g=new T.BoxGeometry(a,b,c);const q=g.attributes.position;if(px!==1)for(let i=0;i<q.count;i++)if(q.getY(i)>0){q.setX(i,q.getX(i)*px);q.setZ(i,q.getZ(i)*(px-.12))}g.computeVertexNormals();return {g,m:new T.Matrix4().makeTranslation(x,y,z),k}}
  const V=[-1,0,0],N=[.02,.02,.025]
  return coller(T,[B(0,.52,0,1.82,.5,4.4,V,.95),B(0,.98,.25,1.62,.5,2.35,N,.84),B(0,1.235,.25,1.3,.03,1.6,V),
    B(-.62,.6,-2.2,.38,.16,.06,[5,4.6,3.8]),B(.62,.6,-2.2,.38,.16,.06,[5,4.6,3.8]),B(-.62,.66,2.2,.42,.13,.06,[4,.12,.05]),B(.62,.66,2.2,.42,.13,.06,[4,.12,.05]),
    ...[-1,1].flatMap(x=>[-1.35,1.4].map(z=>({g:new T.CylinderGeometry(.33,.33,.22,10).rotateZ(Math.PI/2),m:new T.Matrix4().makeTranslation(x*.82,.33,z),k:N})))])
}
export const NEONS=['POUTINE 24 H','CHEZ BOULON','KARAOKÉ','HÔTEL VERTIGE','CINÉMA','RAMEN','PIZZA','BOWLING','DÉPANNEUR','DENTISTE DE NUIT','CAFÉ','JAZZ','BEIGNES','ARCADE','TACOS','CHAPEAUX POUR CHATS']
/* Rouge : le tube blanc du néon. Vert : la lueur autour. */
function atlas(T,textes,debout){
  const C=document.createElement('canvas');C.width=C.height=2048;const c=C.getContext('2d');c.fillStyle='#000';c.fillRect(0,0,2048,2048);c.globalCompositeOperation='lighter';c.lineJoin=c.lineCap='round';c.textAlign='center';c.textBaseline='middle'
  const cases=[]
  const tube=(tracer,l)=>{for(const [w,s,b] of [[l*2.6,'rgba(0,255,0,.18)',l*3],[l*1.5,'rgba(0,255,0,.45)',l],[l,'rgb(255,0,0)',0]]){c.save();c.lineWidth=w;c.strokeStyle=s;c.shadowColor='#0f0';c.shadowBlur=b;tracer();c.restore()}}
  textes.forEach((t,i)=>{
    const x=i%2*1024,y=(i>>1)*128,l=[...t].length;c.font='800 '+Math.min(92,1560/l)+'px "Arial Rounded MT Bold",Arial,sans-serif'
    tube(()=>c.strokeText(t,x+512,y+67,900),7);tube(()=>{c.beginPath();c.roundRect(x+22,y+14,980,100,26);c.stroke()},4);cases.push([x/2048,1-(y+128)/2048,.5,128/2048])
  })
  debout.forEach((t,i)=>{
    const x=i*128,y=1024,L=[...t];c.font='800 '+Math.min(92,820/L.length)+'px Arial,sans-serif';const h=Math.min(118,930/L.length)
    L.forEach((k,j)=>tube(()=>c.strokeText(k,x+64,y+512+(j-(L.length-1)/2)*h),8));tube(()=>{c.beginPath();c.roundRect(x+10,y+12,108,1000,30);c.stroke()},4);cases.push([x/2048,0,128/2048,.5])
  })
  const m=new T.CanvasTexture(C);m.generateMipmaps=true;m.minFilter=T.LinearMipmapLinearFilter;m.anisotropy=8;return {texture:m,cases}
}
const VIFS=[[1,.05,.32],[.05,.75,1],[1,.42,.03],[.55,.12,1],[.08,1,.42],[1,.85,.12],[1,.1,.8],[.15,.35,1]]

export function ville(T,renderer,{nb=1}={}){
  const scene=new T.Group(),R=hasard(88),u={uT:{value:0},uHaut:{value:HAUT},uOnde:{value:-1e4},uBrume:{value:1},uDetail:{value:1},uEnv:{value:null},uEnvOK:{value:0},uOeil:{value:new T.Vector3()},uPhoto:{value:new T.Vector3()},uInverse:{value:0}},oeilM={value:new T.Vector3()},M_={uInverse:{value:1},uOeil:oeilM},envers=[]
  const jeter=[],garde=x=>(jeter.push(x),x),mat=(v,f,o={},plus={})=>garde(new T.ShaderMaterial({vertexShader:v,fragmentShader:f,uniforms:{...u,...plus},...o}))
  const inst=(base,n,at)=>{const g=new T.InstancedBufferGeometry();g.index=base.index;for(const k in base.attributes)g.setAttribute(k,base.attributes[k]);for(const k in at)g.setAttribute(k,new T.InstancedBufferAttribute(new Float32Array(at[k].flat()),at[k][0].length));g.instanceCount=n;return garde(g)}
  const pose=(g,m,ordre=0)=>{const o=new T.Mesh(g,m);o.frustumCulled=false;o.matrixAutoUpdate=false;o.renderOrder=ordre;scene.add(o);return o}
  const cube=garde(new T.BoxGeometry(1,1,1)),carre=garde(new T.PlaneGeometry(1,1))
  // ---------- Les tours ----------
  const murs=[],traits=[],neons=[],taches=[],textes=NEONS.slice(0,16),debout=['HÔTEL','KARAOKÉ','CINÉMA','RAMEN','ARCADE','JAZZ','BAR LAITIER','BOULON','PHARMACIE','SUSHI','DANSE','THÉÂTRE','VERTIGE','POUTINE','GARAGE','MUSÉE'],{texture,cases}=atlas(T,textes,debout);garde(texture)
  const mur=(x0,x1,y,h,z0,z1,style,teinte)=>murs.push({p:[(x0+x1)/2,y,(z0+z1)/2],t:[x1-x0,h,z1-z0],s:style,c:teinte})
  const teintes=[[.34,.36,.40],[.50,.44,.37],[.42,.22,.16],[.10,.11,.14],[.56,.55,.53],[.30,.27,.27],[.20,.25,.30]]
  const enseigne=(x,y,z,l,h,angle,i,c,genre=0)=>{neons.push({p:[x,y,z],f:[l,h,angle,genre],u:cases[i]||[0,0,0,0],c});if(y<60)taches.push([x+Math.sin(angle)*6,z+Math.cos(angle)*6,c,(l+h)*.9+7])}
  function tour(x0,x1,z0,z1,h,pres){
    const g=R(),type=h>150?(R()<.6?0:3):h>70?[0,1,1,2,3][R()*5|0]:[1,2,2,1][R()*4|0],c=type===0?teintes[[0,3,6][R()*3|0]]:type===3?teintes[3]:type===2?teintes[2+(R()<.35?3:0)]:teintes[[1,4,5][R()*3|0]],l=type===0?1.5+R():2.2+R()*1.4,part=.28+R()*.3
    let y=0,a=x0,b=x1,d=z0,e=z1,reste=h
    const etages=h>110?2+(R()*2|0):1
    for(let i=0;i<etages;i++){
      const t=i===etages-1?reste:Math.round(reste*(.45+R()*.25)/ETAGE)*ETAGE;mur(a,b,y,t,d,e,[g+i*.01,type,l,part],c);y+=t;reste-=t
      // Muret et machines de toit.
      if(pres||R()<.4){traits.push([(a+b)/2,y+.45,d+.15,b-a,.9,.3,...c],[(a+b)/2,y+.45,e-.15,b-a,.9,.3,...c],[a+.15,y+.45,(d+e)/2,.3,.9,e-d,...c],[b-.15,y+.45,(d+e)/2,.3,.9,e-d,...c])}
      if(i<etages-1){const m=2+R()*3.5;a+=m;b-=m*R()+1;d+=m;e-=m;if(R()<.5){const v=VIFS[R()*8|0].map(x=>x*2.4);traits.push([(a+b)/2,y+.95,e+m,b-a+m*2,.14,.14,...v],[(a+b)/2,y+.95,d-m,b-a+m*2,.14,.14,...v])}}
    }
    for(let i=0,n=pres?6:2;i<n;i++){const l=1.4+R()*3,p=1.4+R()*3;traits.push([a+2+R()*(b-a-4),y+.9,d+2+R()*(e-d-4),l,1.8,p,.33,.34,.36])}
    if(h>120){const q=8+R()*22;traits.push([(a+b)/2,y+q/2,(d+e)/2,.3,q,.3,.3,.3,.32],[(a+b)/2,y+q,(d+e)/2,.7,.7,.7,2.6,.05,.04])}
    // Arêtes lumineuses sur quelques tours.
    if(h>90&&R()<.34){const v=VIFS[R()*8|0].map(x=>x*2.6);for(const [x,z] of [[x0,z1],[x1,z1],[x0,z0],[x1,z0]])traits.push([x,h*.25,z,.22,h*.5,.22,...v])}
    return y
  }
  const Lx=AVENUE.pas-AVENUE.l,Lz=RUE.pas-RUE.l
  for(let i=-7;i<=7;i++)for(let j=-6;j<=6;j++){
    const X=AVENUE.c+AVENUE.l/2+i*AVENUE.pas,Z=RUE.c+RUE.l/2+j*RUE.pas,loin=Math.hypot(X+Lx/2,Z+Lz/2)
    if(j===-1&&(i===0||i===-1))continue
    const nx=loin>330?1:2,nz=loin>330?1:2
    for(let a=0;a<nx;a++)for(let b=0;b<nz;b++){
      const l=Lx/nx,p=Lz/nz,m=a||nx<2?0:.0,x0=X+a*l+m,z0=Z+b*p,pres=loin<190
      // Autour de nous, des toits à toutes les hauteurs : c'est ce qui donne l'échelle du vide.
      let h=pres?[62,118,176,232,90,148,205,40][(i*3+j*5+a*2+b+800)%8]+R()*16:30+Math.pow(R(),1.7)*210
      if(!pres&&R()<.035)h=330+R()*110
      h=Math.round(h/ETAGE)*ETAGE;const jeu=.0+R()*1.5,x1=x0+l-jeu,z1=z0+p-jeu,y=tour(x0,x1,z0,z1,h,pres)
      const faces=[[(x0+x1)/2,z1+.35,0,x1-x0],[(x0+x1)/2,z0-.35,Math.PI,x1-x0],[x1+.35,(z0+z1)/2,Math.PI/2,z1-z0],[x0-.35,(z0+z1)/2,-Math.PI/2,z1-z0]]
      if(loin<430)for(const [x,z,an,L] of faces){
        if(R()<(pres?.75:.35)){const t=.8+R()*.7;enseigne(x+Math.cos(an)*(R()-.5)*L*.4,8+R()*12,z-Math.sin(an)*(R()-.5)*L*.4,14*t,1.75*t,an,R()*16|0,VIFS[R()*8|0])}
        if(R()<(pres?.6:.3)&&h>40){const H=14+R()*22;enseigne(x+Math.cos(an)*(R()-.5)*L*.8,h*.35+R()*h*.35,z-Math.sin(an)*(R()-.5)*L*.8,H/8,H,an,16+(R()*16|0),VIFS[R()*8|0])}
        if(R()<(pres?.16:.06)&&h>60){const H=16+R()*14;enseigne(x,h*.6,z,Math.min(L*.7,H*1.3),H,an,-1,VIFS[R()*8|0],1)}
      }
      if(pres&&R()<.5)enseigne((x0+x1)/2,y+4.2,(z0+z1)/2,22,2.75,Math.PI*(R()*4|0)/2,R()*16|0,VIFS[R()*8|0])
    }
  }
  murs.sort((a,b)=>Math.hypot(a.p[0],a.p[2])-Math.hypot(b.p[0],b.p[2]))
  // Nos deux tours : du verre miroir, d'une seule pièce jusqu'en bas.
  murs.unshift({p:[(TOUR_A.x0+TOUR_A.x1)/2,0,(TOUR_A.z0+TOUR_A.z1)/2],t:[34,HAUT+14.4,TOUR_A.z1-TOUR_A.z0],s:[.317,9,1.7,.34],c:[.13,.15,.18]},{p:[(TOUR_B.x0+TOUR_B.x1)/2,0,(TOUR_B.z0+TOUR_B.z1)/2],t:[TOUR_B.x1-TOUR_B.x0,HAUT-.4,TOUR_B.z1-TOUR_B.z0],s:[.713,0,1.9,.4],c:[.16,.15,.15]})
  // La ville retournée ne garde que ce qui est devant la vitre.
  const retourner=(g,v,f,o,plus,ordre)=>{const x=pose(g,mat(v,f,o,{...plus,...M_}),ordre);envers.push(x);return x},devant=l=>l.filter(x=>(x.p?x.p[2]:x[2])>FACE)
  const gM=l=>inst(cube,l.length,{iPos:l.map(m=>m.p),iTaille:l.map(m=>m.t),iTeinte:l.map(m=>m.c),iStyle:l.map(m=>m.s)}),gT=l=>inst(cube,l.length,{iPos:l.map(t=>t.slice(0,3)),iTaille:l.map(t=>t.slice(3,6)),iTeinte:l.map(t=>t.slice(6,9))})
  pose(gM(murs),mat(SOMMET,MURS));pose(gT(traits),mat(TRAITS_V,TRAITS_F))
  retourner(gM(devant(murs)),SOMMET,MURS,{side:T.BackSide},{},3);retourner(gT(devant(traits)),TRAITS_V,TRAITS_F,{side:T.BackSide},{},3)
  const glace=garde(new T.PlaneGeometry(TOUR_A.x1-TOUR_A.x0,HAUT+14.4));glace.translate((TOUR_A.x0+TOUR_A.x1)/2,(HAUT+14.4)/2,FACE)
  pose(glace,mat('varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',GLACE_F,{transparent:true}),5)
  const nd=devant(neons),atM={iPos:nd.map(n=>n.p),iForme:nd.map(n=>n.f),iUV:nd.map(n=>n.u),iTeinte:nd.map(n=>n.c)};const at={iPos:neons.map(n=>n.p),iForme:neons.map(n=>n.f),iUV:neons.map(n=>n.u),iTeinte:neons.map(n=>n.c)}
  pose(inst(carre,neons.length,at),mat(ENSEIGNES_V,ENSEIGNES_F,{side:T.DoubleSide},{uAtlas:{value:texture},uHalo:{value:0}}))
  const halos=pose(inst(carre,neons.length,at),mat(ENSEIGNES_V,ENSEIGNES_F,{side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending},{uAtlas:{value:texture},uHalo:{value:1}}),6)
  retourner(inst(carre,nd.length,atM),ENSEIGNES_V,ENSEIGNES_F,{side:T.DoubleSide},{uAtlas:{value:texture},uHalo:{value:0}},3)
  retourner(inst(carre,nd.length,atM),ENSEIGNES_V,ENSEIGNES_F,{side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending},{uAtlas:{value:texture},uHalo:{value:1}},4.5)
  // ---------- La rue : la lueur des enseignes y est peinte d'avance ----------
  const C=document.createElement('canvas');C.width=C.height=1024;const c=C.getContext('2d');c.fillStyle='#000';c.fillRect(0,0,1024,1024);c.globalCompositeOperation='lighter'
  for(const [x,z,k,r] of taches){const X=(x/900+.5)*1024,Y=(.5-z/900)*1024,Q=r/900*1024*1.5,g=c.createRadialGradient(X,Y,0,X,Y,Q);const q=a=>`rgba(${k.map(v=>Math.round(v*255)).join()},${a})`;g.addColorStop(0,q(.5));g.addColorStop(.4,q(.17));g.addColorStop(1,q(0));c.fillStyle=g;c.fillRect(X-Q,Y-Q,Q*2,Q*2)}
  const sol=garde(new T.CanvasTexture(C));sol.colorSpace=T.SRGBColorSpace;sol.anisotropy=4
  const plan=garde(new T.PlaneGeometry(2400,2400));plan.rotateX(-Math.PI/2)
  pose(plan,mat('varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',SOL,{},{uTaches:{value:sol}}),1)
  retourner(plan,`varying vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position.xy,${(2*FACE).toFixed(2)}-position.z,1.);}`,SOL,{side:T.DoubleSide},{uTaches:{value:sol}},3.1)
  const dome=garde(new T.SphereGeometry(1,32,20)),mdome=mat('varying vec3 vP;void main(){vP=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*500.,1.);gl_Position=p.xyww;}',DOME,{side:T.BackSide,depthWrite:false});pose(dome,mdome,2)
  retourner(dome,'varying vec3 vP;void main(){vP=vec3(position.xy,-position.z);vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*500.,1.);gl_Position=p.xyww;}',DOME,{side:T.BackSide,depthWrite:false},{},3.2)
  // ---------- Ce qui bouge en bas ----------
  const voies=[],k=garde(auto(T)),peinture=[[.55,.03,.03],[.6,.6,.62],[.03,.035,.05],[.75,.42,.02],[.04,.10,.30],[.75,.75,.75],[.02,.22,.16]]
  const file=(axe,fixe,sens,n)=>{const L=1000,v=sens*(6+R()*5);for(let i=0;i<n;i++)voies.push({v:[axe,fixe,(i+R()*.55)*L/n,v],a:[L,1,0,0],c:peinture[R()*7|0]})}
  for(let i=-2;i<=2;i++){const x=AVENUE.c+i*AVENUE.pas;file(1,x+2.3,-1,i===0?34:16);file(1,x-2.3,1,i===0?34:16)}
  for(let j=-2;j<=2;j++){const z=RUE.c+j*RUE.pas;for(const [q,s] of [[1.9,1],[5.6,1],[-1.9,-1],[-5.6,-1]])file(0,z+q,s,j===0?30:12)}
  const trafic=mat(TRAFIC_V,TRAFIC_F);pose(inst(k,voies.length,{iVoie:voies.map(v=>v.v),iAllure:voies.map(v=>v.a),iTeinte:voies.map(v=>v.c)}),trafic)
  const Mt=(x,y,z,a=1,b=1,c=1)=>new T.Matrix4().makeScale(a,b,c).setPosition(x,y,z),manteau=[.07,.062,.075],gens=[],g=garde(coller(T,[
    {g:new T.CylinderGeometry(.15,.25,.62,12),m:Mt(0,.98,0,1,1,.72),k:manteau},{g:new T.SphereGeometry(.2,12,8),m:Mt(0,1.31,0,1.05,.55,.66),k:manteau},...[-1,1].map(x=>({g:new T.CapsuleGeometry(.052,.46,3,8),m:Mt(x*.235,1.06,0),k:manteau})),
    ...[-1,1].map(x=>({g:new T.CylinderGeometry(.06,.05,.68,8),m:Mt(x*.09,.36,x*.09),k:[.03,.035,.05]})),...[-1,1].map(x=>({g:new T.BoxGeometry(.09,.07,.24),m:Mt(x*.09,.035,x*.09-.04),k:[.02,.018,.016]})),
    {g:new T.CylinderGeometry(.045,.05,.1,8),m:Mt(0,1.44,0),k:[.45,.30,.22]},{g:new T.SphereGeometry(.105,12,10),m:Mt(0,1.57,0,.88,1.1,1),k:[.45,.30,.22]},{g:new T.SphereGeometry(.112,12,8,0,7,0,1.7),m:Mt(0,1.60,.012,.95,1.1,1.05),k:[.05,.03,.02]},
    {g:new T.CylinderGeometry(.008,.008,.95,5),m:Mt(.24,1.45,-.05),k:[.12,.12,.13]},{g:new T.SphereGeometry(.60,16,4,0,7,0,1.02),m:Mt(.16,1.36,-.03),k:[-1,0,0]}]))
  for(let i=0;i<260;i++){const axe=R()<.5?1:0,rang=(R()*3|0)-1,b=R()<.5?1:-1,s=R()<.5?1:-1;gens.push({v:axe?[1,AVENUE.c+rang*AVENUE.pas+b*(5.2+R()*1.3),R()*420,s*(.8+R()*.8)]:[0,RUE.c+rang*RUE.pas+b*(8.1+R()*(rang===0&&b<0?.5:2.2)),R()*420,s*(.8+R()*.8)],a:[420,1,1,0],c:VIFS[R()*8|0].map(x=>x*.75+.05)})}
  // De près, de vrais passants; ceux des autres rues sont vus de loin, un modèle léger suffit.
  const leger=garde(coller(T,[{g:new T.CylinderGeometry(.2,.17,1.3,6),m:Mt(0,.68,0),k:manteau},{g:new T.OctahedronGeometry(.12),m:Mt(0,1.53,0),k:[.45,.30,.22]},{g:new T.ConeGeometry(.6,.26,9,1,true),m:Mt(.1,1.92,0),k:[-1,0,0]}]))
  const pres_=v=>v.v[0]>.5?v.v[1]>-17&&v.v[1]<-1:v.v[1]>-1&&v.v[1]<3,foule=[gens.filter(pres_),gens.filter(v=>!pres_(v))]
  foule.forEach((l,i)=>pose(inst(i?leger:g,l.length,{iVoie:l.map(v=>v.v),iAllure:l.map(v=>v.a),iTeinte:l.map(v=>v.c)}),trafic))
  // Des nappes de nuages sous nos pieds : elles glissent, et le fond paraît encore plus loin.
  const nuages=Array.from({length:14},()=>[(R()-.5)*840,120+R()*105,(R()-.35)*520,90+R()*130]);pose(inst(carre,14,{iNuage:nuages}),mat(NUAGES_V,NUAGES_F,{transparent:true,depthWrite:false,side:T.DoubleSide}),5)
  // ---------- Le miroir : la ville photographiée tout autour ----------
  const boite=garde(new T.WebGLCubeRenderTarget(512,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})),oeil=new T.CubeCamera(.3,1400,boite);  const V=new T.Vector3()
  /* D'un coup au chargement, puis une face par image pour ne jamais accrocher. */
  function photo(sc,x,y,z){
    oeil.position.set(x,y,z);V.copy(u.uOeil.value);u.uOeil.value.set(x,y,z);u.uEnvOK.value=0;u.uEnv.value=null;for(const x of envers)x.visible=false;oeil.update(renderer,sc);for(const x of envers)x.visible=true;u.uPhoto.value.set(x,y,z);u.uEnv.value=boite.texture;u.uEnvOK.value=1;u.uOeil.value.copy(V)
  }
  return {scene,u,halos,texture:boite.texture,photo,
    tick(t,oeil){u.uT.value=t;u.uOeil.value.copy(oeil);oeilM.value.set(oeil.x,oeil.y,2*FACE-oeil.z)},
    get compte(){return {murs:murs.length,traits:traits.length,neons:neons.length,autos:voies.length}},
    COMMUN,FACADE,FIN,
    fermer(){for(const x of jeter)x.dispose();boite.dispose()}
  }
}
