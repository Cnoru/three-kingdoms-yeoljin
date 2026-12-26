// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 땅에 남는 그림: 붓 고리, 갈라짐, 먹 터짐, 그을음, 물길, 말발굽 길, 소용돌이, 문양 … 짙은 물감을 먼저 깔고 밝은 물감과 빛은 그 위에 조금만.
// 모두 놓인 자리가 가운데이고 x가 나아가는 쪽이다. 길이는 m. 색은 색띠의 줄 번호로 받는다
import { ZONE } from './glsl.js';
export function defineMarks(P) {
  // 퍼지는 붓 고리. uP=(끝 반지름, 붓 폭, 색띠, 톱니 수) uQ=(처음 반지름 비율, 퍼지는 기세, 안쪽 번짐)
  P.decal('ring', /* glsl */`void main(){
    float k=sat(uAge/uLife),e=mix(uQ.x,1.,1.-pow(1.-k,max(uQ.y,1.))),R=uP.x*e,r=length(vP),a=atan(vP.y,vP.x)/TAU,u=fract(a+uSeed*7.),w=uP.y*.70*mix(1.30,.72,k)*(1.12-.55*u)*mix(.22,1.,smoothstep(0.,.10,u))*mix(.14,1.,smoothstep(1.,.70,u));
    float z=(.30*sin(a*TAU*4.+uSeed*40.)+.17*sin(a*TAU*9.+uSeed*90.))*w*.42+step(.5,uP.w)*(abs(fract(a*uP.w)*2.-1.)-.5)*w*.8,d=(r-R-z)/w; if(d>1.7||d<-6.) discard; float U=u*max(2.,floor(R*.42)),n=texture(uNoise,vXZ*.18).b,g=texture(uNoise,vec2(d*.42+uSeed,U*.16)).a,g2=texture(uNoise,vec2(d*.95+uSeed*3.,U*.34)).g;
    float F=smoothstep(0.,.05,k)*(1.-smoothstep(.80,1.,k)),th=clamp(u*.30+k*.92-.26,0.,.96),end=smoothstep(0.,.03,u)*smoothstep(1.,.90,u),s1=smoothstep(th,th+.26,brush(1.,U,.5+d*.46)*.72+g*.30+n*.10)*end,s2=smoothstep(th,th+.36,brush(4.,U*1.3+.3,.5+(d+1.4)*.34)*.85+n*.2),ws=exp(min(d,0.)*.85)*smoothstep(1.,.1,d);
    lay(ramp(uP.z,.08),ws*(.20+.14*n)*F*uQ.z*(1.-k)); lay(ramp(uP.z,.42),s2*.42*F); lay(ramp(uP.z,.09),smoothstep(th*.8,th*.8+.3,brush(0.,U,.5+d*.36))*.62*F*end); float x=steps(.34+.36*g+.26*g2+.16*d,6.,.5); lay(ramp(uP.z,x),s1*.95*F); L+=ramp(uP.z,.5)*s1*.10*F*(1.-k); show(uAlpha,vFog); }`, { order: 13, seg: [28, 28], n: 14 });
  // 갈라진 땅. uP=(반지름이나 길이, 0 둘레 1 부채, 색띠, 틈의 불빛) uQ=(번지는 시간, 둘레의 어둠, 부채의 폭 비율)
  P.decal('crack', /* glsl */`vec2 spot(vec2 p){ return uP.y<.5?rot(p/uP.x*.98,uSeed*TAU):vec2(p.x/uP.x*2.-1.,p.y/(uP.x*uQ.z)); }
  void main(){ if(uP.y>.5&&vP.x<0.) discard; float R=uP.x,g=max(1.-pow(1.-sat(uAge/max(uQ.x,.01)),2.5),.02),n=fbm(vXZ*.14),k=1.-smoothstep(.15,1.,uOut),r=length(vP)/R,ed=smoothstep(g,g*.80-.02,r),b=texture(uNoise,vXZ*vec2(.21,.33)).a,p=mark(uP.y,spot(vP)); if(uP.y>.5) p*=smoothstep(1.12,.90,abs(vP.y)/(vP.x*uQ.z+1.3)); vec2 c=cracks(p)*ed;
    // 둘레의 그을린 흙, 틈, 빛을 받는 판의 모서리
    float fan=uP.y>.5?smoothstep(1.05,.55,abs(vP.y)/(vP.x*uQ.z+.6)+(n-.5)*.5)*smoothstep(0.,2.2,vP.x):1.,lip=smoothstep(.47,.60,mark(uP.y,spot(vP-vec2(.17,.21))))*ed*(1.-c.x); lay(soil(.27+.10*step(.5,b)),smoothstep(1.,.25,r+(n-.5)*.7)*uQ.y*k*ed*fan*(.75+.5*b)); lay(ramp(11.,.08),c.y*.62*k); lay(soil(.62+.2*b),lip*.62*k*smoothstep(1.05,.5,r)); lay(soil(.17),c.x*k*.95);
    float hot=uP.w*exp(-uAge*2.1),deep=smoothstep(.60,.96,p)*ed,q=sat(hot*1.3)*k,x=steps(sat(.16+deep*.62+(b-.5)*.34)*(.55+.45*sat(hot)),6.,.4); lay(ramp(uP.z,x),smoothstep(.05,.32,deep+(b-.5)*.24)*q); L+=ramp(uP.z,.44)*(deep*.42+max(c.y-c.x,0.)*.26)*hot*k; show(uAlpha,vFog); }`, { order: 12, seg: [28, 28], n: 5 });
  // 파헤쳐진 땅: 가운데가 파이고 뒤집힌 흙이 둘레로 튀어 나간다. 땅의 빛깔에서 조금 짙은 흙빛만 쓴다. uP=(반지름, -, -, 짙기)
  P.decal('burst', /* glsl */`void main(){
    float k=sat(uAge/uLife),g=1.-pow(1.-sat(k*5.),3.),R=uP.x*max(g,.05),r=length(vP)/R; if(r>1.) discard; float n=fbm(vXZ*.12),n2=texture(uNoise,vXZ*.37).r,m=texture(uNoise,vXZ*.90).g,f=fray(n*.6+m*.4,smoothstep(.45,1.,k))*uP.w,a0=uSeed*TAU;
    vec2 q=rot(vP/(R*1.02),a0),q1=rot((vP-vec2(.14,.20))/(R*1.02),a0); float s=mark(2.,q),s1=mark(2.,q1),a=smoothstep(.20,.46,s+(m-.5)*.34),lit=sat((s-s1)*1.6)*a,sh=smoothstep(.22,.52,s1)*(1.-a),e=r+(n-.5)*.36+(n2-.5)*.20,pit=smoothstep(.42,.24,e),rim=smoothstep(.10,.03,abs(e-.40)); vec2 c=cracks(mark(0.,q*1.10))*smoothstep(.98,.55,r);
    lay(ramp(11.,.12),sh*.40*f); lay(mix(soil(.32+.14*m),soil(.46+.18*n2),step(.52,m)),a*.92*f); lay(soil(.68+.16*m),lit*.75*f); lay(soil(.20+.12*m+.08*n2),pit*.90*f); lay(soil(.58+.20*n2),rim*(.35+.45*m)*f); lay(ramp(11.,.07),c.x*.62*f);
    D.rgb*=mix(vec3(1.),day(),.5); show(uAlpha,vFog); }`, { order: 13, seg: [16, 16], n: 6 });
  // 타서 그을린 땅과 번지는 불길. uP=(반지름, 번진 정도 0~1, 색띠, 아직 뜨거움 0~1)
  P.decal('burnt', /* glsl */`void main(){
    float R=uP.x,r=length(vP)/R,n=fbm(vXZ*.080+uSeed),m=texture(uNoise,vXZ*.19).r,on=1.-smoothstep(.15,1.,uOut); if(r>1.3) discard; float q=uP.y*1.55-(r+(n-.5)*.95),m2=texture(uNoise,vXZ*.47+uSeed).g,lim=smoothstep(1.20,.84,r+(n-.5)*.55+(m2-.5)*.24),t=uAge,W=uP.w;
    lay(vec3(.034,.024,.017),smoothstep(0.,.09,q)*lim*(.50+.34*m)*on*(1.-.84*vWet)); lay(vec3(.17,.145,.125),smoothstep(.56,.80,m2*.6+m*.4)*smoothstep(.05,.3,q)*lim*on*.42*(1.-vWet)); { float sh=smoothstep(.45,.80,texture(uNoise,vXZ*vec2(.055,.21)+vec2(t*.05,t*.11)).r); lay(ramp(uP.z,.30+.42*sh),vWet*(.24+.50*sh)*smoothstep(0.,.09,q)*lim*on*W); L+=ramp(uP.z,.5)*vWet*sh*.30*lim*on*W; } float gl=(texture(uNoise,vXZ*.13+vec2(t*.01,0.)).b*.62+m2*.38)*(1.-.55*vWet),ve=smoothstep(.60,.76,gl)*smoothstep(0.,.05,q)*lim*(.35+.65*smoothstep(.35,.7,n)); lay(ramp(uP.z,.20+.34*W*(.6+.4*sin(t*5.+n*20.))),ve*.62*on*smoothstep(0.,.25,W)); L+=ramp(uP.z,.40)*ve*.26*on*W*(.7+.3*sin(t*6.+n*20.));
    float e=exp(-abs(q)*15.)*lim*on*smoothstep(1.03,.9,uP.y); lay(ramp(uP.z,.50),e*.95); lay(ramp(uP.z,.82),smoothstep(.55,.95,e+.25*(m-.5))); L+=ramp(uP.z,.46)*exp(-abs(q)*7.)*lim*on*.35*smoothstep(1.03,.9,uP.y);
    float a=atan(vP.y,vP.x)/TAU,v=(r*R-R*.93*uP.y+(n-.5)*R*.2)/(1.1+R*.10),tg=brush(6.,a*floor(R*1.1+2.)+t*.12,sat(v))*smoothstep(-.02,.14,v)*step(v,1.); lay(ramp(uP.z,mix(.84,.34,sat(v*.9))),tg*on*W*.9); show(uAlpha,vFog); }`, { order: 11, seg: [20, 20], n: 8 });
  // 불길이 지나간 곧은 길. uP=(선두, 절반 폭, 뒤가 식는 길이, 색띠) uQ=(이제까지의 끝에서 식은 정도)
  P.decal('scorch', /* glsl */`void main(){
    float d=vP.x,y=vP.y/uP.y,h=uP.x-5.*pow(min(abs(y),1.),1.7)*smoothstep(0.,6.,uBox.z*2.-2.-uP.x); if(d<-1.||d>h+1.) discard; float n=fbm(vXZ*.09),m=texture(uNoise,vXZ*.21).r,old=sat((h-d)/uP.z+uQ.x),e=smoothstep(1.10,.80,abs(y)+(n-.5)*.55)*smoothstep(-1.,1.5,d)*smoothstep(h+.6,h-1.,d),k=1.-smoothstep(.2,1.,uOut),t=uAge;
    lay(vec3(.020,.012,.008),e*(.70+.24*m)*k*(1.-.84*vWet)); { float sh=smoothstep(.45,.80,texture(uNoise,vXZ*vec2(.055,.21)+vec2(t*.05,t*.11)).r); lay(ramp(uP.w,.30+.42*sh),vWet*(.24+.50*sh)*e*k*(1.-old*.8)); } float gl=texture(uNoise,vXZ*.10).b*(1.-.55*vWet),ve=smoothstep(.58,.80,gl)*e; lay(ramp(uP.w,mix(.78,.22,old)),ve*.9*k*(1.-old*.75)); L+=ramp(uP.w,.45)*ve*(1.-old)*k*(.65+.35*sin(t*7.+n*24.));
    float rim=smoothstep(.62,.86,abs(y)+(n-.5)*.5)*smoothstep(1.16,.98,abs(y)+(n-.5)*.3)*smoothstep(-.5,1.,d)*step(d,h),tg=brush(6.,d*.16-t*.2,sat((abs(y)-.72)*2.6))*rim; lay(ramp(uP.w,mix(.86,.30,old)),tg*k*(1.-old)); show(uAlpha,vFog); }`, { order: 11, seg: [48, 10], n: 3 });
  // 물에 잠긴 길에서 진창으로. uP=(선두, 절반 폭, 물 길이)
  P.decal('flood', /* glsl */`void main(){
    float d=vP.x,h=uP.x,y=vP.y/uP.y; if(d<-1.||d>h) discard; float t=uAge,n=fbm(vXZ*.072),e=smoothstep(1.06,.84,abs(y)+(n-.5)*.26)*smoothstep(-1.,3.5,d)*smoothstep(h,h-1.4,d),old=h-d+uOut*uP.z*1.3,wt=e*(1.-smoothstep(uP.z*.45,uP.z,old+(n-.5)*12.)),mud=e*(1.-smoothstep(.35,1.,uOut));
    lay(vec3(.040,.030,.020),mud*(.55+.25*n)); lay(ramp(9.,.42),smoothstep(.56,.68,fbm(vXZ*.05+.2))*mud*.45); vec2 f=vec2(d*.072-t*1.05,vP.y*.072); float a=fbm(f+vec2(0.,sin(d*.14)*.05)),b=texture(uNoise,f*vec2(.55,2.1)).a,c=texture(uNoise,f*1.3+.4).b;
    lay(ramp(9.,steps(.22+.36*a+.20*b,6.,.45)),wt*.94); float fo=max(smoothstep(.72,.88,c)*smoothstep(.35,.6,a),smoothstep(.70,.86,b)*.7),ed=smoothstep(.76,.98,abs(y)+(n-.5)*.18); lay(ramp(9.,.93),(fo*.80+ed*.70)*wt); show(uAlpha,vFog); }`, { order: 11, seg: [56, 12], n: 2 });
  // 짓밟힌 길: 붓결과 말발굽 자국. uP=(선두, 절반 폭, 길이, 색띠)
  P.decal('hooves', /* glsl */`void main(){
    float d=vP.x,h=uP.x,y=vP.y/uP.y; if(d<0.||d>h) discard; float n=fbm(vXZ*.086),old=sat((h-d)/uP.z*.9+uOut),e=smoothstep(1.05,.72,abs(y)+(n-.5)*.35)*smoothstep(0.,4.,d)*smoothstep(h,h-4.,d),k=e*(1.-smoothstep(.4,1.,old+n*.25)),ln=brush(1.,d*.025,fract(y*2.+7.))*step(abs(y),1.),w=brush(4.,d*.019-uAge*.35,.5+y*.5);
    lay(ramp(11.,.12),e*(.42+.3*n)*(1.-smoothstep(.7,1.,uOut))); lay(ramp(uP.w,.46),ln*k*.45); lay(ramp(uP.w,.76),w*k*.62);
    vec2 g=vec2(d+h11(floor(vP.y/1.5))*6.,vP.y)/vec2(2.3,1.5),c=floor(g),f=fract(g)-.5; f=(f+(vec2(h21(c),h21(c+9.))-.5)*vec2(.62,.44))*vec2(2.3,1.5); f=rot(f,(h21(c+5.)-.5)*.7); float ho=smoothstep(.13,.05,abs(length(f)-.32))*step(-.24,f.x)*step(.30,h21(c+2.)); lay(soil(.20),ho*k*.8); show(uAlpha,vFog); }`, { order: 11, seg: [48, 10], n: 2 });
  // 날이 땅을 가른 자국(곧은 것). uP=(선두, 절반 폭, 색띠, 빛) — 가운데 깊은 골, 둘레에 마른 붓
  P.decal('gash', /* glsl */`void main(){
    float d=vP.x,h=uP.x; if(d<0.||d>h) discard; float u=d/max(uBox.z*2.,1.),w=uP.y*(.35+.65*smoothstep(0.,.12,u))*(.55+.45*smoothstep(1.,.7,u))*pow(sat((h-d)/5.),.6)+.001,y=vP.y/w+(texture(uNoise,vec2(d*.10,uSeed)).r-.5)*.5,n=fbm(vXZ*.14),k=1.-smoothstep(.15,1.,uOut+(n-.5)*.3),old=sat((h-d)/16.)+uAge*.25;
    lay(ramp(11.,.12),brush(1.,d*.05+uSeed,.5+y*.42)*.75*k); lay(ramp(uP.z,.46),brush(4.,d*.045-uAge*.2,.5+y*.5)*.65*k*(1.-old*.6)); lay(soil(.16),smoothstep(.34,.12,abs(y)+(n-.5)*.35)*k*.92);
    float hot=uP.w*exp(-old*2.6); lay(ramp(uP.z,.90),smoothstep(.22,.06,abs(y)+(n-.5)*.12)*sat(hot*1.3)*k); L+=ramp(uP.z,.45)*exp(-y*y*2.2)*hot*k*.6; show(uAlpha,vFog); }`, { order: 12, seg: [40, 6], n: 6 });
  // 휘두른 날이 땅에 남긴 둥근 자국. uP=(반지름, 절반 각, 그어진 정도 0~1, 색띠) uQ=(빛, 폭)
  P.decal('scar', /* glsl */`void main(){
    float R=uP.x,r=length(vP),a=atan(vP.y,vP.x),u=(a+uP.y)/(2.*uP.y); if(uP.y<3.1&&(u<0.||u>1.)) discard; if(u>uP.z) discard; float n=fbm(vXZ*.13),k=1.-smoothstep(.12,1.,uOut+(n-.5)*.3),w=uQ.y*(uP.y>3.1?1.:pow(max(sin(PI*u),0.),.45)),y=(r-R*.88)/max(w,.05);
    lay(ramp(11.,.12),brush(1.,a*R*.06+uSeed,.5+(y+.4)*.32)*.70*k); lay(ramp(uP.w,.44),brush(4.,a*R*.05,.5+(y+1.2)*.26)*.55*k); lay(soil(.16),smoothstep(.55,.25,abs(y)+(n-.5)*.4)*k*.92); float hot=uQ.x*exp(-uAge*2.4);
    lay(ramp(uP.w,.88),smoothstep(.40,.12,abs(y)+(n-.5)*.2)*sat(hot*1.4)*k); L+=ramp(uP.w,.45)*exp(-y*y)*hot*.6*k; show(uAlpha,vFog); }`, { order: 12, seg: [32, 32], n: 4 });
  // 도는 소용돌이. uP=(반지름, 도는 빠르기, 색띠, 짙기) uQ=(퍼지는 시간, 밝은 줄)
  P.decal('vortex', /* glsl */`void main(){
    float R=uP.x,r=length(vP)/R,t=uAge,g=1.-pow(1.-sat(t/max(uQ.x,.01)),2.),n=fbm(vXZ*.09),on=1.-smoothstep(.1,1.,uOut); if(r>1.1) discard; float e=smoothstep(g*1.08,g*.55,r+(n-.5)*.30),w=mark(3.,rot(vP/(R*max(g,.1)*1.04),-t*uP.y)),w2=mark(3.,rot(vP/(R*max(g,.1)*.72),-t*uP.y*1.7+1.));
    lay(ramp(uP.z,.08),e*uP.w*(.55+.4*n)*on); lay(ramp(uP.z,.16),max(w,w2)*uP.w*on); float dry=smoothstep(.18,.62,w*.7+w2*.5)*brush(4.,r*2.-t*.5,fract(atan(vP.y,vP.x)/TAU*3.)); lay(ramp(uP.z,uQ.y),dry*.75*on); show(uAlpha,vFog); }`, { order: 11, seg: [24, 24], n: 3 });
  // 땅에 새긴 문양. uP=(반지름, 땅 자국 번호 5 구름 6 번개 7 방패, 색띠, 도는 빠르기) uQ=(그려지는 시간, 밝기, 테두리 고리)
  P.decal('emblem', /* glsl */`void main(){
    float R=uP.x,r=length(vP)/R,t=uAge,a=atan(vP.y,vP.x)/TAU,n=fbm(vXZ*.12),on=1.-smoothstep(.1,1.,uOut),dr=smoothstep(0.,1.,t/max(uQ.x,.01)); if(r>1.12) discard; float s=mark(uP.y,rot(vP/(R*(1.6-.6*dr)*.98),t*uP.w+uSeed*3.))*fray(n,1.-dr),dry=smoothstep(.02,.32,texture(uNoise,vXZ*.12).a+.02);
    lay(ramp(uP.z,.06),smoothstep(1.05,.55,r+(n-.5)*.25)*.34*on*dr); lay(ramp(uP.z,.10),smoothstep(.02,.32,s)*.72*on); lay(ramp(uP.z,uQ.y),smoothstep(.30,.62,s)*(.55+.45*dry)*on); L+=ramp(uP.z,.45)*s*.16*(1.+sin(t*3.))*on;
    float d=(r-1.0)*R/.42,g=step(fract(a+.25),dr*1.02)*uQ.z; lay(ramp(uP.z,.08),brush(0.,a*R*.5,.5+d*.36)*g*.8*on); lay(ramp(uP.z,.82),brush(1.,a*R*.5,.5+d*.5)*g*.95*on); show(uAlpha,vFog); }`, { order: 12, seg: [18, 18], n: 6 });
  // 북: 붉은 테, 놋쇠 못, 세 갈래 소용돌이. uP=(반지름, 울림 0~1, 켜짐)
  P.decal('drum', /* glsl */`void main(){
    float R=uP.x*(1.+.05*uP.y),r=length(vP)/R,a=atan(vP.y,vP.x),n=fbm(vXZ*.13),on=uP.z*(1.-smoothstep(.1,1.,uOut)); if(r>1.22) discard; vec2 cr=normalize(uCamR.xz),q=vec2(dot(vP,cr),dot(vP,vec2(cr.y,-cr.x)))/R; float dry=smoothstep(.0,.30,texture(uNoise,vXZ*.10).a+.06),sk=smoothstep(.80,.78,r+(n-.5)*.02);
    lay(vec3(.014,.010,.008),smoothstep(1.10,.99,r+(n-.5)*.07)*.88*on); lay(ramp(6.,.34+.2*n),smoothstep(1.02,.99,r)*(1.-sk)*.96*on); lay(mix(vec3(.70,.52,.29),vec3(.92,.78,.50),n+.25*uP.y),sk*.95*on); float nd=length(vec2((abs(fract(a/TAU*22.)-.5))*TAU*.905/22.,r-.905)); lay(ramp(3.,.80),smoothstep(.052,.036,nd)*on);
    float w=0.; for(int i=0;i<3;i++){ vec2 p=rot(q,float(i)*TAU/3.+uAge*.25); float th=atan(p.y,p.x),l=length(p); w=max(w,smoothstep(.04,-.02,abs(l-.33-.075*th)-.105*smoothstep(-2.6,1.6,th))*step(l,.70)); } lay(ramp(6.,.36),w*sk*(.5+.5*dry)*.95*on); lay(ramp(3.,.9),exp(-pow((r-.55*(1.-uP.y)-.2)*8.,2.))*uP.y*.6*sk*on); L+=ramp(3.,.5)*uP.y*.3*smoothstep(1.2,.7,r)*on; show(uAlpha,vFog); }`, { order: 13, seg: [10, 10], n: 3 });
  // 비처럼 쏟아질 자리: 도는 붓 고리와 어른거리는 그림자. uP=(반지름, 색띠, 그림자의 크기, 끝나는 시각)
  P.decal('rainzone', /* glsl */`void main(){
    float R=uP.x,r=length(vP),a=atan(vP.y,vP.x)/TAU,n=fbm(vXZ*.10),on=smoothstep(0.,.15,uAge)*(1.-smoothstep(.1,1.,uOut)),sg=smoothstep(.25,.5,fract(a*3.-uAge*.16)),u=a*R*.32+uAge*.06; lay(vec3(.030,.030,.032),smoothstep(R*1.02,R*.55,r+(n-.5)*4.)*(.26+.18*n)*on); lay(vec3(.018,.016,.016),brush(0.,u,.5+(r-R)/2.0)*.62*on*sg); lay(ramp(uP.y,.78),brush(1.,u,.5+(r-R)/1.35)*sg*.9*on);
    vec2 g=vXZ/uP.z,c=floor(g),f=fract(g)-.5; float tk=floor(uAge*9.+h21(c)*7.),h=h21(c+tk*3.7),sh=smoothstep(.34,.10,length(rot(f,.6)*vec2(1.,3.2)))*step(.70,h)*step(r,R*.96); lay(vec3(.012,.012,.012),sh*.5*on*step(uAge,uP.w)); show(uAlpha,vFog); }`, { order: 12, seg: [20, 20], n: 3 });
  // 구름 그늘 아래 번개가 기는 땅. uP=(반지름)
  P.decal('stormfloor', /* glsl */`void main(){
    float R=uP.x,r=length(vP),a=atan(vP.y,vP.x)/TAU,t=uAge,n=fbm(vXZ*.065+t*vec2(.05,.03)),n2=fbm(rot(vP,t*.5)*.05+uSeed),on=smoothstep(0.,.15,t)*(1.-smoothstep(.1,1.,uOut)); if(r>R*1.25) discard; lay(vec3(.020,.016,.045),smoothstep(R*1.18,R*.45,r+(n-.5)*6.)*(.50+.30*n2)*on); lay(vec3(.010,.008,.024),mark(3.,rot(vP/(R*1.12),-t*.8))*.55*on);
    float z=(abs(fract(a*26.+t*.6)*2.-1.)-.5)*1.2+(texture(uNoise,vec2(a*3.,t*.9)).r-.5)*1.5,dd=r-R*.98-z,ln=smoothstep(.32,.08,abs(dd)),fk=.6+.4*step(.4,h11(floor(t*18.)+floor(a*13.))); lay(ramp(8.,.80),ln*fk*on); L+=ramp(8.,.42)*(ln*.5+exp(-dd*dd*.7)*.25)*fk*on;
    float m=texture(uNoise,vXZ*.040+vec2(0.,t*.12)).b,ar=smoothstep(.86,.97,m)*step(.62,h11(floor(t*11.)+floor(vXZ.x*.3)*7.+floor(vXZ.y*.3)*13.))*smoothstep(R,R*.8,r); L+=ramp(8.,.72)*ar*on*.9; show(uAlpha,vFog); }`, { order: 11, seg: [20, 20], n: 2 });
  // 홀리는 땅: 보랏빛 얼룩과 거품 고리. uP=(반지름, 번진 정도, 색띠 0이면 보랏빛)
  P.decal('venom', /* glsl */`void main(){
    float R=uP.x,W=uP.z>.5?uP.z:2.,r=length(vP)/R,t=uAge,n=fbm(vXZ*.080),n2=fbm(rot(vP,t*.12)*.065+uSeed),on=uP.y*(1.-smoothstep(.2,1.,uOut)); if(r>1.2) discard; float big=fbm(vXZ*.025+uSeed*3.),rr=r+(n-.5)*.50+(big-.5)*.7,e=smoothstep(1.02,.52,rr); lay(ramp(W,.06),e*(.56+.25*n2)*on); lay(ramp(W,.34),smoothstep(.50,.62,n2)*e*.60*on); float w=mark(3.,rot(vP/(R*1.02),-t*.5)); lay(ramp(W,.16),w*e*.7*on); lay(ramp(W,.58),smoothstep(.3,.7,w)*brush(4.,r*2.-t*.3,fract(atan(vP.y,vP.x)/TAU*4.))*e*.55*on);
    vec2 g=vXZ/1.8,c=floor(g),f=fract(g)-.5; float h=h21(c),b=fract(t*(.35+.4*h)+h*9.),d=length(f-(vec2(h21(c+3.),h21(c+7.))-.5)*.25); lay(ramp(W,.74),smoothstep(.075,.0,abs(d-.40*sqrt(b)))*(1.-b)*step(.45,h)*e*on*.9); show(uAlpha,vFog); }`, { order: 11, seg: [20, 20], n: 2 });
  // 돌격 앞머리의 활처럼 휜 붓 자국 세 겹. uP=(나아가는 거리, 절반 폭, 짙기, 색띠)
  P.decal('bow', /* glsl */`void main(){
    float k=sat(uAge/uLife),e=1.-pow(1.-k,2.4),y=vP.y/uP.y; if(abs(y)>1.) discard; float n=.22*sin(vP.y*.33+uSeed*40.)+.12*sin(vP.y*.82+uSeed*90.),X=uP.x*e*(1.-.60*y*y)-uP.x*.10+n,w=max(.05,sqrt(1.-y*y))*(.80-.25*k),d=(X-vP.x)/w,o=(1.-smoothstep(.40,1.,k))*smoothstep(1.,.72,abs(y)); if(d<-.6) discard;
    float b0=brush(0.,vP.y*.03+uSeed,(d+.5)/3.2),b1=brush(1.,vP.y*.03+uSeed,d/2.),b2=brush(4.,vP.y*.022+uSeed*2.,(d-2.2)/3.),b3=brush(4.,vP.y*.017+uSeed*5.,(d-5.)/5.5),t=exp(-max(d,0.)*.17)*step(0.,d);
    lay(soil(.24),t*.40*o*(.6+.5*n)); lay(soil(.60),b3*.45*o); lay(soil(.80),b2*.70*o); lay(vec3(.075,.045,.025),b0*.62*o); lay(ramp(uP.w,.92),b1*.95*o); show(uAlpha*uP.z,vFog); }`, { order: 13, seg: [16, 20], n: 5 });
  // 바람이 앞으로 뻗는 땅의 붓결. uP=(반지름, 색띠)
  P.decal('gust', /* glsl */`void main(){
    float q=sat(uAge/uLife),R=uP.x*(1.-(1.-q)*(1.-q)),r=length(vP),a=atan(vP.y,vP.x)/TAU,k=1.-q; for(int i=0;i<4;i++){ float f=float(i),rr=R*(1.-f*.13),w=1.8-f*.25,seg=smoothstep(.40,.58,texture(uNoise,vec2(a*1.5+f*.3,f*.21+uAge*.05)).r),v=.5+(r-rr)/(w*2.); lay(ramp(uP.y,.12),brush(0.,a*(5.+f)+uAge*.8,v)*seg*k*.35); lay(ramp(uP.y,.84-.08*f),brush(4.,a*(5.+f)+uAge*.8*(1.+f*.2),v)*seg*k*.9); } show(uAlpha,vFog); }`, { order: 13, seg: [28, 28], n: 2 });
  // 적이 무장기를 쓰려 할 때의 예고: 끊어 그은 주홍 붓 테가 서고, 안쪽이 쓰는 사람 쪽부터 차오른다. uP=모양의 크기 넷 uQ=(모양 0~3, 준비 시간)
  P.decal('zone', ZONE + /* glsl */`void main(){ float al,pe,sd,d=zone(int(uQ.x+.5),vP,uP,al,pe,sd),n=fbm(vXZ*.13),px=.7*length(fwidth(vP)),k=sat(uAge/uQ.y),on=1.-smoothstep(0.,1.,uOut); d+=(n-.5)*.5; if(d>1.4) discard; bool ring=uQ.x<.5; float reach=ring?1.-sat(-d/max(uP.x,1.)):al/max(uP.x,1.),ins=step(d,0.),hw=max(.30,px*1.6),sg=fract(pe/2.6+uAge*.6),gap=smoothstep(0.,.12,sg)*smoothstep(.78,.64,sg);
    float fill=ins*smoothstep(k*1.05+.02,k*1.05-.08,reach); lay(INK,ins*(.16+.16*exp(d*.6))*on); lay(ramp(6.,.44),fill*(.20+.16*n)*on); lay(ramp(6.,.60),fill*smoothstep(.10,.0,abs(reach-k))*.55*on); lay(INK,brush(0.,pe*.08,.5+.5*d/(hw*2.))*gap*.70*on); float b=brush(1.,pe*.10+.4,.5+.5*d/hw); lay(ramp(6.,steps(.52+.30*b,5.,.5)),max(b,smoothstep(hw,hw*.4,abs(d))*.6)*gap*on); L+=ramp(6.,.5)*b*gap*.18*on; show(uAlpha,vFog); }`, { order: 13, seg: [28, 20], n: 3 });
  // 때리는 순간의 테: 쓰러지는 넓이의 끝을 가늘고 밝게 긋고 곧 사라진다. 앞으로 나아가는 것은 물결이 지나는 대로 그어진다. uP=모양의 크기 넷 uQ=(모양 0~3, 색띠, 나아가는 빠르기(0이면 한꺼번에), 한 자리에 남는 시간)
  P.decal('edge', ZONE + /* glsl */`void main(){ float al,pe,sd,d=zone(int(uQ.x+.5),vP,uP,al,pe,sd),t=uAge-(uQ.z>0.?(max(al,0.)+LAG(uQ.x<.5||(uQ.x>1.5&&uQ.x<2.5),sd))/uQ.z:0.); if(d>.3||t<0.||t>uQ.w) discard; float px=.7*length(fwidth(vP)),hw=max(.15,px*1.25),k=t/uQ.w,f=pow(1.-k,1.3),n=texture(uNoise,vXZ*.23).r-.5,e=abs(d+hw+n*.12),ln=smoothstep(hw,hw*.45,e),b=.62+.38*brush(1.,pe*.09+uSeed,.5+.5*(d+hw)/(hw*1.2));
    lay(INK,smoothstep(hw*2.6,hw*1.1,e)*.42*f); lay(ramp(uQ.y,.62),exp(d*1.25)*step(d,0.)*.34*f); lay(mix(ramp(uQ.y,.94),vec3(1.,.98,.92),.5),ln*b*f); L+=ramp(uQ.y,.78)*(ln*.55+exp(d*1.6)*step(d,0.)*.12)*f; show(uAlpha,vFog); }`, { order: 16, seg: [32, 24], n: 10 });
  // 명령 표시(진짜 시계). uP=(0 버티기 1 전진 2 돌격 3 물러나기, 줄의 절반 폭, 옆으로 몇 개, 색띠), uQ=줄마다 앞줄이 앞서거나 뒤처진 거리(m)
  const ORDER = k => /* glsl */`float U,A,V;                                             // U 획을 따라간 거리, V 획의 폭 안에서 -1~1, A 있는 정도
    void ink(float w,float grow){ float a=brush(0.,U*.11+uSeed,.5+V*.5/grow); lay(INK*1.4,a*A*.72); lay(ramp(uP.w,.40),brush(0.,U*.10+uSeed,.5+V*.5)*A*.9); lay(ramp(uP.w,.80),brush(1.,U*.12+uSeed*2.,.5+V*.5)*A); L+=ramp(uP.w,.55)*brush(1.,U*.12+uSeed*2.,.5+V*.5)*A*.22; }
    float lead(float i){ return i<.5?uQ.x:i<1.5?uQ.y:i<2.5?uQ.z:uQ.w; }
    void main(){ float kd=uP.x,H=uP.y,k=sat(uAge/uLife),cw=2.*H/uP.z,e=1.-pow(1.-k,2.6); if(abs(vP.y)>H) discard; float ro=(vP.y+H)/cw; vec2 q=vec2(vP.x-lead(min(floor(ro),uP.z-1.)),(fract(ro)-.5)*cw); float fade=1.-smoothstep(.55,1.,k),n=(texture(uNoise,vXZ*.13).r-.5)*.34;
      if(kd<.5){ float R=min(cw*.36,2.7),g=1.+.45*pow(1.-sat(k*4.5),3.),r=length(q)/g; U=atan(q.y,q.x)*R; V=(r-R+n)/.42; A=fade*smoothstep(0.,.08,k); lay(INK,smoothstep(R*1.02,R*.7,r)*.34*A); ink(.42,1.7); float s=mark(7.,q/(R*g)*1.12)*step(r,R*.92); lay(ramp(uP.w,.62),s*A*.95); L+=ramp(uP.w,.5)*s*A*.12;
        float rs=clamp(ro-.5,0.,uP.z-1.); U=vP.y; V=(vP.x-mix(lead(floor(rs)),lead(min(floor(rs)+1.,uP.z-1.)),smoothstep(0.,1.,fract(rs)))-R-1.3-.34*cos((vP.y+H)*TAU/cw)+n*.55)/.40; A=fade*smoothstep(.02,.12,k)*smoothstep(H,H-1.,abs(vP.y)); if(abs(V)<1.8) ink(.46,1.7); }
      else if(kd<2.5){ float ch=step(1.5,kd),aw=min(cw*.43,3.3),sl=mix(.62,.92,ch),y=abs(q.y); for(int i=0;i<3;i++){ float f=float(i),x=-4.6+f*mix(3.0,2.9,ch)+e*mix(3.4,5.0,ch)-y*sl,w=mix(.62,.80,ch)*(1.-.62*y/aw)+.04; U=y+f*3.; V=(q.x-x+n*.7)/(w*sqrt(1.+sl*sl)*.86); A=smoothstep(f*.07,f*.07+.07,k)*(1.-smoothstep(.42+f*.10,.80+f*.10,k))*step(y,aw); if(abs(V)<1.9) ink(w,1.6);
          if(ch>.5){ V=(q.x-x+1.05+n)/(w*1.1); A*=.65; if(abs(V)<1.) lay(ramp(uP.w,.62),brush(4.,y*.1+f,.5+V*.5)*A); } } }
      else { float a=min(cw*.20,1.6),r,d,al; if(q.x>1.6){ r=length(q-vec2(1.6,0.)); d=r-a; al=3.2+(atan(q.y,q.x-1.6)+PI*.5)*a; } else if(q.y<0.){ d=-(q.y+a); al=q.x+1.6; } else { d=q.y-a; al=3.2+PI*a+1.6-q.x; }
        float Lm=3.2+PI*a+6.2,go=(1.-pow(1.-sat(k*2.4),2.))*(Lm+1.); U=al; V=(d+n*.6)/.50; A=fade*step(0.,al)*step(al,min(go,Lm))*smoothstep(-.1,.8,al); if(abs(V)<1.8) ink(.5,1.6);
        float hx=1.6-6.9,y=abs(q.y-a),x=hx+y*.95; U=y; V=(q.x-x+n*.6)/(.62*(1.-.5*y/2.1)); A=fade*step(Lm-.4,go)*step(y,2.1); if(abs(V)<1.8) ink(.6,1.6); }
      show(uAlpha${k},vFog); }`;
  P.decal('order', ORDER('*(uP.x<.5?.46:.74)'), { order: 14, seg: [20, 28], n: 3 }); P.decal('orderUp', ORDER('*.40'), { order: 51, seg: [20, 28], n: 3, over: true });
}
