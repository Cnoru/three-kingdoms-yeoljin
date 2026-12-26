// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 청룡: 관우의 넷째 무장기에서만 나오는 큰 용. 그림 두 장을 길을 따라 휘는 띠와 판에 입힌다.
//   assets/fx/azure.webp 머리 둘과 앞발 하나(2048×1024), assets/fx/azure-body.webp 옆으로 이어 붙는 몸통(1024×256)
//   azure(fx, c, { which 0 첫째 용 1 둘째 용, … })   c는 무장기의 자리(skills.js와 같다). 길이와 폭은 c.k의 L, w, v에서 온다
import { F, R, TAU, V4, rnd, rr, rs, clamp01, smooth, easeOut } from './core.js';
import { like } from './bits.js';
import { G } from './matter.js';
import { loadTexture } from '../gfx.js';
import { side, clods, ringDust, paint, sparks } from './moves.js';
import { ringAt } from './states.js';
import { CAST as OLD } from './skills.js';

// 그림판의 자리(px). 머리마다 [칸의 왼쪽, 목의 가운데 x y, 턱이 도는 축 x y, 눈 x y], 앞발 [왼쪽 위 오른쪽 아래, 어깨 x y]
const HEAD = [[0, 341, 464, 628, 322, 687, 195], [1024, 314, 478, 556, 318, 679, 177]], PAW = [14, 690, 520, 1012, 118, 796];
const PX = .0146;                                         // 머리 그림 1px의 길이(m). 뿔 끝에서 수염 끝까지 9m쯤: 말 탄 병사(3m)를 한입에 삼킬 크기
const STRIP = 2.712;                                      // 몸통 그림 한 장의 길이(높이의 배수)
const f1 = x => (Number.isInteger(x) ? x + '.' : String(x));

export const pics = { head: null, body: null };
export async function load(path) { const [a, b] = await Promise.all([loadTexture(path + 'azure.webp', { repeat: false, aniso: 4 }), loadTexture(path + 'azure-body.webp', { repeat: true, aniso: 8 })]); pics.head = a; pics.body = b; }

export function define(P) {
  // uP=(목이 온 거리, 몸길이, 몸통의 반지름, 색띠) uQ=(높이, 끝에서 솟는 세기, 크기, 빛) uPath=(옆 치우침, 굽이의 처음 각, 솟기 시작하는 거리, 위아래 굽이가 옆 굽이의 몇 배로 잦은지)
  // uWave=(옆으로 굽이치는 폭, 위아래 폭, 굽이의 길이, 그림의 위아래 ±1) uBox=(턱이 벌어진 각: 그림 그대로가 0, 머리 0이나 1, 발을 젓는 자리, 물들임)
  const LANE = /* glsl */`vec3 way(float d){ float k=d/uWave.z*TAU,am=smoothstep(0.,uWave.z*.5,d),up=max(0.,d-uPath.z); return W(d,max(uQ.x*mix(.62,1.,am)+sin(k*uPath.w+uPath.y+1.2)*uWave.y*am,.7)+up*up*uQ.y,uPath.x+sin(k+uPath.y)*uWave.x*am); }`,
    // 다른 무장기의 용이 나는 길: 곧게 가거나 둘레를 돈다. uPath=(옆 치우침, -, 1m마다 오르는 높이, 도는 길의 기울기) uRing=(도는 반지름(0이면 곧은 길), 처음 각, 도는 쪽 ±1, 1m마다 조여드는 반지름)
    RING = /* glsl */`vec3 way(float d){ float k=d/uWave.z*TAU,am=smoothstep(0.,uWave.z*.6,d),s=sin(k)*uWave.x*am,h=max(uQ.x+uPath.z*d+sin(k*1.31+1.1)*uWave.y*am,.9),q=max(uRing.x-uRing.w*d,1.6)+s,a=uRing.y+uRing.z*d/max(uRing.x,.01); return uRing.x<.01?W(d,h,uPath.x+s):W(cos(a)*q,max(h-uPath.w*sin(a),.9),sin(a)*q); }`;
  // 도는 용은 화면에서 나아가는 쪽이 바뀐다. 머리와 발은 늘 바로 서고, 몸통은 모로 구르며 등과 배를 바꾼다
  const vert = ring => { const UP = ring ? 'if(dot(ay,uCamU)<0.) ay=-ay;' : ''; return /* glsl */`uniform vec4 uPath,uWave${ring ? ',uRing' : ''};
    ${ring ? RING : LANE}
    void axes(float d,float e,float lead,out vec3 p,out vec3 ax,out vec3 ay){ p=way(max(d,0.)); vec3 t=normalize(way(max(d+e,.6))-way(max(d-e,0.)))+vec3(uPlace.z,0.,uPlace.w)*lead${ring ? '*step(uRing.x,.01)' : ''},V=normalize(p-cameraPosition); ax=t-V*dot(t,V); ax=length(ax)>.12?normalize(ax):uCamR; ay=cross(ax,V)${ring ? '' : '*uWave.w'}; }
    vec3 plate(vec3 p,vec3 ax,vec3 ay,vec2 uv,vec4 b,vec2 j,float u,float a){ vec2 q=vec2(mix(b.x,b.z,uv.x),mix(b.w,b.y,uv.y)); UV=vec2(q.x/2048.,1.-q.y/1024.); vec2 m=rot((q-j)*vec2(u,-u),a); return p+ax*m.x+ay*m.y; }
    vec3 surf(vec2 uv,float i){ float D=uP.x,L=uP.y,g=uQ.z*mix(.30,1.,smoothstep(-2.,9.,D)); vec3 p,ax,ay,o=vec3(0.); K=1.;
      if(i<.5||(i>2.5&&i<3.5)){ float s=1.-uv.y,d=D-.9*uQ.z-s*L; axes(d,.8,0.,p,ax,ay); float r=uP.z*g*(.80+.28*smoothstep(0.,.14,s))*pow(max(1.-s*.995,0.),.52)*smoothstep(0.,8.,d); K=smoothstep(.2,5.,d); if(d<=0.) r=0.; float v=uv.x; UV=vec2(-s*L/(uP.z*uQ.z/.38*${f1(STRIP)}),v); if(i<.5){ UV=vec2(s,v*2.-1.); o=p+ay*(v*2.-1.)*r*2.6; } else ${ring ? '{ float f=smoothstep(.35,-.35,dot(ay,uCamU)); UV.y=mix(v,1.-v,f); o=p+ay*(v-mix(.397,.603,f))/.38*r; }' : 'o=p+ay*(v-.397)/.38*r;'} }
      else if(i<4.5||i>5.5){ bool far=i<2.5,hind=(i>1.5&&i<2.5)||(i>3.5&&i<4.5); float s=hind?L*.46:(far?-1.6:.9)*uQ.z,d=D-s; if(d<1.) K=0.; else { axes(d,1.6,.5,p,ax,ay); ${UP} float u=${f1(PX)}*.92*g*(hind?.82:1.)*smoothstep(0.,6.,d),a=sin(uBox.z+(far?2.4:0.)+(hind?1.4:0.))*.34+(hind?-.42:-.26); K=far?.50:1.; o=plate(p+ay*uP.z*g*(far?-.10:-.62),ax,ay,uv,vec4(${PAW.slice(0, 4).map(f1)}),vec2(${PAW.slice(4).map(f1)}),u,a); } }
      else { axes(D,3.2,.9,p,ax,ay); ${UP} float h=uBox.y; o=plate(p,ax,ay,uv,vec4(h*1024.,0.,h*1024.+1024.,683.),h<.5?vec2(${HEAD[0].slice(1, 3).map(f1)}):vec2(${(HEAD[1][1] + 1024) + '.'},${f1(HEAD[1][2])}),${f1(PX)}*g,-.10+.05*sin(uAge*7.)+uBox.x*.10); } return o; }`; }, frag = /* glsl */`uniform sampler2D uBody;
    // 턱의 여닫음: 턱 축 둘레의 각을 구부려 읽는다. 위턱과 아래턱은 그대로 돌고, 볼과 갈기는 부드럽게 따라 늘어난다
    float turn(float a,float o){ float A=-o*.36,B=o*.64; float k0=-1.92,k1=-.44,k2=.70,k3=1.75,k4=2.95; if(a<k0) return a-A*smoothstep(-2.95,k0+A,a); if(a<k1+A) return a-A; if(a<k2+B) return mix(k1,k2,(a-k1-A)/(k2+B-k1-A)); if(a<k3+B) return a-B; return mix(k3,k4,sat((a-k3-B)/(k4-k3-B)))+max(0.,a-k4); }
    void main(){ float row=uP.w,n=texture(uNoise,vUv*vec2(2.1,1.7)+uSeed).r,g=texture(uNoise,vUv*vec2(1.3,7.)+uSeed).a,lit=uQ.w;
      if(vI<.5){ float s=vUv.x,y=abs(vUv.y),st=texture(uNoise,vec2(s*2.6+uAge*1.4,vUv.y*.9+uSeed)).a,q=(1.-smoothstep(.12,1.,y))*smoothstep(1.,.55,s)*smoothstep(0.,.05,s)*(1.-uOut); D=vec4(0.); lay(ramp(row,.04),q*.40); L=ramp(row,.66)*q*q*(.35+.9*smoothstep(.45,.75,st))*lit; show(uAlpha,vFog); return; }
      if(vI>2.5&&vI<3.5){ float v=vUv.y; v=v<.13?v*1.75:mix(.2275,1.,(v-.13)/.87); vec4 t=textureGrad(uBody,vec2(vUv.x,v),dFdx(vUv),dFdy(vUv)); float s=1.-0.,m=-vUv.x*6.; float a=smoothstep(.12,.72,t.a),l=max(t.g,t.b); if(a<.01) discard; vec3 c=t.rgb; c*=c*.55+.62; c=mix(c,c.bgr*vec3(.45,.95,1.05),.28*smoothstep(.05,.30,c.b-c.g)); float bel=smoothstep(.235,.15,v),br=texture(uNoise,vec2(vUv.x*1.7,v*.55)+uSeed).r; c=mix(c,ramp(row,.10+.62*l),bel*.62); c=mix(c,ramp(row,.12+.80*l),uBox.w); c*=(.46+.62*smoothstep(.02,.30,v)+.26*smoothstep(.40,.72,v)-.12*smoothstep(.72,.80,v))*(.74+.52*br); c=mix(c,INK*1.4,smoothstep(.075,.018,v)*.85);
        float w=pow(.5+.5*sin(m*2.1+uAge*17.),5.); a*=vK; float k=sat(uOut*1.35-.05); c=mix(c,ramp(row,.96),k*.7); a*=fray(n*.5+g*.5,k)*smoothstep(0.,.012,-vUv.x+.012); D=vec4(c*a,a)*uAlpha; L=ramp(row,.80)*(l*l*(.16+.95*w)+k*.5)*lit*a*uAlpha; show(1.,vFog); return; }
      vec2 uv=vUv; bool head=vI>4.5&&vI<5.5; float eye=0.,thr=0.;
      if(head){ float h=uBox.y; vec2 q=vec2(uv.x*2048.-h*1024.,(1.-uv.y)*1024.),J=h<.5?vec2(${HEAD[0].slice(3, 5).map(f1)}):vec2(${HEAD[1].slice(3, 5).map(f1)}),E=h<.5?vec2(${HEAD[0].slice(5).map(f1)}):vec2(${HEAD[1].slice(5).map(f1)}),d=q-J; float r=length(d),a=atan(d.y,d.x),b=turn(a,uBox.x); q=J+r*vec2(cos(b),sin(b)); uv=vec2((q.x+h*1024.)/2048.,1.-q.y/1024.); if(q.x<4.||q.x>1020.||q.y<1.||q.y>682.) discard; eye=exp(-dot((q-E)*vec2(1.,1.5),(q-E)*vec2(1.,1.5))/420.); thr=exp(-dot(q-J-vec2(70.,30.),q-J-vec2(70.,30.))/9000.); }
      vec4 t=texture(uMap,uv); float a=smoothstep(.04,.62,t.a),l=max(t.r,max(t.g,t.b)),gd=smoothstep(.02,.20,t.r-t.b); vec3 c=t.rgb; float near=textureLod(uMap,uv,3.2).a,wide=textureLod(uMap,uv,5.2).a;
      c=mix(c,ramp(row,.10+.84*l),uBox.w*(1.-gd)); c*=mix(.72,1.12,sat(l*1.4)); c*=vK; float k=sat(uOut*1.35-.05); c=mix(c,ramp(row,.96),k*.7); float fa=a*fray(n*.6+g*.4,k);
      D=vec4(0.); lay(ramp(row,.03),smoothstep(.05,.75,near)*.62*(1.-k)); lay(c,fa); L=ramp(row,.62)*wide*(1.-a)*.34*lit*vK*(1.-k)+ramp(row,.85)*(l*l*.20+k*.5)*fa*(1.-gd)*lit*vK; if(head) L+=(vec3(1.,.80,.34)*eye*(.85+.3*sin(uAge*31.))+vec3(.95,.10,.05)*thr*.10*fa)*(1.-k); show(uAlpha,vFog); }`;
  const opt = (n, more = {}) => ({ order: 44, seg: [4, 84], inst: 7, n, pull: 2.6, uniforms: () => ({ uMap: { value: null }, uBody: { value: null }, uPath: { value: V4() }, uWave: { value: V4(0, 0, 30, 1) }, ...(more.ring ? { uRing: { value: V4() } } : {}) }) });
  P.surf('azure', vert(false), frag, opt(2)); P.surf('drake', vert(true), frag, opt(4, { ring: true }));
  // 머리 앞에서 양옆으로 갈라지는 바람: 배의 이물처럼 길의 폭을 가득 채우며 땅을 훑는다. 이 앞줄이 지나는 곳에 선 병사가 쓰러진다. uP=(폭의 절반, 양옆이 뒤로 처지는 거리, 온 거리, 색띠) uQ=(꼬리의 길이, 짙기)
  P.decal('azure-bow', /* glsl */`void main(){ float w=uP.x,y=vP.y,b=abs(y)/w; if(b>1.02) discard; float n=texture(uNoise,vXZ*.11).r-.5,u=uP.z-uP.y*pow(b,1.7)-vP.x+n*1.1; if(u<-.2||u>uQ.x*1.6) discard;
      vec2 q=vec2(abs(y)*.86-u*.50,abs(y)*.50+u*.86); float t=uAge*2.2,st=texture(uNoise,vec2(q.x*.20+uSeed,q.y*.026-t*.35)).a*.6+texture(uNoise,vec2(q.x*.52,q.y*.06-t*.6)).g*.4,k=exp(-max(u,0.)/uQ.x*1.7)*smoothstep(1.02,.94,b),ln=smoothstep(.95,.25,abs(u-.55))*(.55+.45*brush(1.,y*.06+uSeed,.5)),br=smoothstep(.50,.66,st+.16*k);
      lay(ramp(uP.w,.05),k*(.30+.35*br)*uQ.y); lay(ramp(uP.w,steps(.42+.62*(st-.35),5.,.45)),br*k*.80*uQ.y); lay(vec3(.94,1.,.97),max(ln*.92,smoothstep(.62,.72,st)*k*.7)*uQ.y*smoothstep(1.02,.94,b)); L+=ramp(uP.w,.72)*(ln*.45+br*k*.22+k*.10)*uQ.y; show(uAlpha*(1.-uOut),vFog); }`, { order: 15, seg: [30, 24], n: 3 });
  // 용이 훑고 간 땅: 몸이 지난 굽이를 따라 파인 고랑과 그 속의 빛. uP=(길이, 폭의 절반, 온 거리, 색띠) uQ=(옆으로 굽이치는 폭, 굽이의 길이, 처음 각, 빛)
  P.decal('azure-rut', /* glsl */`void main(){ float d=vP.x,am=smoothstep(0.,uQ.y*.5,d),y=vP.y-sin(d/uQ.y*TAU+uQ.z)*uQ.x*am; if(d<0.||d>uP.z) discard; float n=texture(uNoise,vXZ*.13).r,m=texture(uNoise,vXZ*.47+.3).g,fresh=exp(-(uP.z-d)*.045),w=uP.y*(.80+.45*(n-.5)+.3*(m-.5))*smoothstep(0.,5.,d)*smoothstep(uP.x+1.,uP.x-9.,d),e=abs(y)/max(w,.05); if(e>1.6) discard;
      float st=brush(1.,d*.045+uSeed,sat(.5+.5*y/max(w,.05))),in_=smoothstep(1.02,.72,e+(m-.5)*.35),rim=smoothstep(1.45,1.05,e+(m-.5)*.4)*(1.-in_),ck=smoothstep(.50,.64,texture(uNoise,vec2(d*.017-uAge*.10,y*.12+uSeed)).a*.7+brush(4.,d*.03-uAge*.2,sat(.5+.5*y/max(w,.05)))*.3); lay(soil(.10+.22*m),in_*(.62+.3*st)*uAlpha); lay(soil(.52+.4*m),rim*.75*step(.38,m+.2*n)); lay(ramp(uP.w,.05),in_*ck*.6);
      float sh=exp(-pow((d-uP.z+1.)/7.5,2.)-pow(vP.y/4.6,2.)); lay(vec3(.004,.010,.012),sh*.55*(1.-uOut)*uBox.w/max(uBox.w,.01)); L+=ramp(uP.w,.70)*(in_*ck*(.35+1.5*fresh)+in_*exp(-e*e*5.)*fresh*.55)*uQ.w; float a=fray(n*.6+m*.4,uOut); D*=a; show(1.,vFog); }`, { order: 11, seg: [60, 6], n: 3 });
}

const K = { mist: null };
const bits = () => K.mist ? K : Object.assign(K, {
  mist: like(G.puff, { row: R.jade, lit: 0, v0: .74, v1: .40, alpha: .34, add: .25, s0: 2.2, s1: 6.2, life: .75, grav: -1 }), spume: like(G.puff, { row: R.jade, v0: .92, v1: .60, alpha: .46, add: .18, s0: 1.4, s1: 3.6, life: .5 }),
  fire: like(G.mote, { row: R.gold, v0: 1.05, v1: .8, add: .7, s0: 1.1, s1: .15, life: .32, grav: 0, turb: .2 }), scale: like(G.leaf, { row: R.jade, v0: .95, s0: .9, s1: .7, life: 1.1, grav: 3, spin: 9 }), dash: like(G.dash, { row: R.jade, s0: .52, s1: .08, life: .34, stretch: .10 }),
});

// 언월도에서 용이 튀어나와 길을 달린다. 턱이 찢어질 듯 벌어지고(.2초), 몸은 땅을 훑으며 굽이치고, 길의 끝에서 하늘로 솟구치며 빛으로 흩어진다
export function azure(fx, c, { which = 0, k = 1, body = 46, w = 1.8, amp = 2.7, lift = 1.25, wave = 33, ph = 0, h = 3.5, mul = 1, lead = -3.2, row = R.jade, tint = 0, light = 1, wait = 0, out = .55 } = {}) {
  if (!pics.head || !pics.body) return; const B = bits(), { L, v } = c.k, g = k, T = L / v, S = body * g, W = wave * g, A = amp * g, y0 = h * g, rise = L - 13 * g;
  const way = d => { const q = d / W * TAU, am = smooth(0, W * .5, d), up = Math.max(0, d - rise); return [d, Math.sin(q + ph) * A * am, Math.max(.7, y0 * (.62 + .38 * am) + Math.sin(q * mul + ph + 1.2) * lift * g * am) + up * up * .040 / g]; };
  fx.later(wait, () => {
    const p = fx.piece('azure').at(c.x, c.z, c.dx, c.dz), V = d => { const [f, s, y] = way(Math.max(0, d)), [X, Z] = side(c, f, s); return [X, y + fx.h(X, Z), Z]; }, u = p.u, cr = F.uCamR.value, flip = c.dx * cr.x + c.dz * cr.z < 0 ? -1 : 1; u.uMap.value = pics.head; u.uBody.value = pics.body; u.uPath.value.set(0, ph, rise, mul); u.uWave.value.set(A, lift * g, W, flip);
    const bow = fx.piece('azure-bow').at(c.x, c.z, c.dx, c.dz), rut = fx.piece('azure-rut').at(c.x, c.z, c.dx, c.dz, L / 2, 0, L / 2 + 1, A + 5 * g); let m = 0, d0 = 1, e0 = 0, f0 = 0;
    // 목이 v로 달리되 처음엔 언월도에서 튀어나오며 앞서 나간다
    fx.run([p, rut, bow], T + out + 1.9, (t, dt) => {
      const run = Math.min(t, T + out), D = lead * g + v * run, o = smooth(T + .02, T + out, t), burst = easeOut(clamp01(t / .20), 2), jaw = -.95 + 1.10 * burst + .10 * Math.sin(t * 15) * burst + .16 * smooth(T - .30, T, t); p.mesh.visible = t < T + out;
      p.at(c.x, c.z, c.dx, c.dz).t(t, o).P(D, S, w, row).Q(y0, .040 / g, g, light); u.uBox.value.set(jaw, which ? 1 : 0, t * 11 + ph, tint); u.uAlpha.value = smooth(0, .05, t); bow.at(c.x, c.z, c.dx, c.dz, Math.min(L, v * t) - 9 * g, 0, 11 * g, c.k.w / 2 + 1).t(t, smooth(T - .04, T + .22, t)).P(c.k.w / 2, 4.5 * g, Math.min(L, v * t), row).Q(9 * g, .95); bow.mesh.visible = t < T + .22; rut.t(t, smooth(T + .7, T + out + 1.9, t)).P(L, 2.5 * g, Math.min(L, v * t), row).Q(A, W, ph, 1.05 * (1 - smooth(T, T + 1.2, t)));
      if (dt <= 0) return; const H = V(D + 5 * g), N = V(D); if (t < T + .1) fx.lamp?.keep('azure' + which, H[0], H[1], H[2], 26 * g, 1.0, [.25, .95, .80]);
      // 몸이 다 빠져나올 때까지 언월도가 가른 자리에서 빛이 새어 나온다
      if (D - S < 6 && t < T + .1) for (f0 += dt * 70; f0 >= 1; f0--) { const [X, Z] = side(c, rr(1, 5), rs(1.6)), Y = fx.h(X, Z) + y0 * .62; fx.glow.put(B.dash, 0, X, Y + rs(1.8), Z, c.dx * rr(14, 40), rr(-6, 10), c.dz * rr(14, 40) + rs(8), rr(.9, 1.6)); if (rnd() < .35) fx.fire.put(B.mist, 0, X, Y + rs(1.4), Z, c.dx * 9, rs(2), c.dz * 9, rr(.7, 1.1)); if (rnd() < .10) fx.glow.put(paint('jade').star, 0, X, Y, Z, 0, 0, 0, rr(1, 1.8)); }
      // 머리가 지나는 자리: 흙이 양옆으로 갈라지고 땅이 튄다
      for (const F1 = Math.min(L, v * t); d0 < F1; d0 += 1.5) { const [f, s] = way(d0), [X, Z] = side(c, f, s), Y = fx.h(X, Z), a = d0 / L; for (const q of [-1, 1]) { const nx = -c.dz * q, nz = c.dx * q; fx.soft.put(G.puff, 0, X + nx * 2.2 * g, Y + .7, Z + nz * 2.2 * g, nx * rr(8, 15) + c.dx * 7, rr(1, 3.6), nz * rr(8, 15) + c.dz * 7, rr(.8, 1.25) * g); if (rnd() < .7) fx.soft.put(B.mist, rnd() * .06, X + nx * 2, Y + 1.2, Z + nz * 2, nx * rr(5, 11) + c.dx * 9, rr(1, 4), nz * rr(5, 11) + c.dz * 9, g); if (rnd() < .8) fx.soft.put(G.chunk, 0, X + nx * 2, Y + .4, Z + nz * 2, nx * rr(5, 12) + c.dx * rr(2, 9), rr(6, 14), nz * rr(5, 12) + c.dz * rr(2, 9), rr(.9, 1.7)); fx.glow.put(B.dash, 0, X + nx * rr(1, 4), Y + rr(.8, 3.6), Z + nz * rr(1, 4), c.dx * rr(26, 48) + nx * 8, rs(3), c.dz * rr(26, 48) + nz * 8, rr(.8, 1.4)); } if (a < .97 && (d0 / 1.5 | 0) % 4 === 0) clods(fx, X, Z, 1.6 * g, 5, 9, 6, 14, 1.25); }
      if (t > T + out * .8) return;
      for (m += dt * 90; m >= 1; m--) { const s = rnd() * .9, d = D - s * S; if (d < 0) continue; const P = V(d), Q = V(d + 1), l = Math.hypot(Q[0] - P[0], Q[1] - P[1], Q[2] - P[2]) || 1, q = [(Q[0] - P[0]) / l, (Q[1] - P[1]) / l, (Q[2] - P[2]) / l]; fx.glow.put(B.dash, 0, P[0] + rs(2 * g), P[1] + rs(2 * g), P[2] + rs(2 * g), q[0] * rr(14, 34), q[1] * 20 + rs(2), q[2] * rr(14, 34), rr(.7, 1.3)); if (rnd() < .25) fx.soft.put(B.scale, 0, P[0] + rs(1.5), P[1] + rs(1.5), P[2] + rs(1.5), q[0] * 9 + rs(5), rr(0, 6), q[2] * 9 + rs(5), rr(.8, 1.3)); }
      // 눈에서 꼬리를 끄는 불
      for (e0 += dt * 80; e0 >= 1; e0--) { const e = eyeAt(fx, [c.dx, c.dz], N, V(D + 3.2 * g), V(D - 3.2 * g), which, g, flip); if (e) fx.fire.put(B.fire, 0, e[0] + rs(.15), e[1] + rs(.15), e[2] + rs(.15), c.dx * v * .35 + rs(1), rr(.5, 3), c.dz * v * .35 + rs(1), rr(.8, 1.3) * g); }
    });
  });
}
// 눈의 자리(세계 좌표). 셰이더의 plate와 같은 셈
function eyeAt(fx, dir, p, a, b, which, g, flip) {
  const C = fx.gfx.camera.position, vx = p[0] - C.x, vy = p[1] - C.y, vz = p[2] - C.z, l = Math.hypot(vx, vy, vz), V = [vx / l, vy / l, vz / l], tl = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) || 1, t = [(a[0] - b[0]) / tl + dir[0] * .9, (a[1] - b[1]) / tl, (a[2] - b[2]) / tl + dir[1] * .9], k = t[0] * V[0] + t[1] * V[1] + t[2] * V[2]; let x = [t[0] - V[0] * k, t[1] - V[1] * k, t[2] - V[2] * k]; const n = Math.hypot(...x); if (n < .12) return null; x = x.map(q => q / n);
  const y = [(x[1] * V[2] - x[2] * V[1]) * flip, (x[2] * V[0] - x[0] * V[2]) * flip, (x[0] * V[1] - x[1] * V[0]) * flip], H = HEAD[which ? 1 : 0], U = PX * g, mx = (H[5] - H[1]) * U, my = -(H[6] - H[2]) * U, r = -.10, c = Math.cos(r), s = Math.sin(r), X = mx * c - my * s, Y = mx * s + my * c; return [p[0] + x[0] * X + y[0] * Y, p[1] + x[1] * X + y[1] * Y, p[2] + x[2] * X + y[2] * Y];
}

// 언월도에서 터져 나오는 순간: 날에 모인 푸른 빛이 갈라지고 땅이 움푹 꺼진다
export function birth(fx, c, k = 1) {
  const T = paint('jade'), [x, z] = side(c, 3.2, 0), y = fx.h(x, z); fx.glow.put(T.star, 0, x, y + 3.2, z, 0, 0, 0, 3.4 * k); fx.glow.put(T.burst, 0, x, y + 3, z, 0, 0, 0, 2.2 * k); ringAt(fx, x, z, 8 * k, 1.3, R.jade, { life: .45 }); ringDust(fx, x, z, 1.6, 16, 15, G.puff, 1.1); clods(fx, x, z, 1.4, 12, 11, 6, 14, 1.2); sparks(fx, T.dash, x, y + 3, z, 26, 34, -4, 12, 1.3);
}

// 청룡참. 강화하면 둘째 용이 첫째의 길을 감으며 뒤따른다. 길의 폭이 넓은 장수일수록 용도 크다
export const CAST = {
  cheongryong(fx, c) {
    if (c.k.k !== 'line') return OLD.cheongryong(fx, c); const g = Math.min(1.35, Math.max(.8, (c.k.w / 20) ** .7)); if (!c.echo) { birth(fx, c, g); azure(fx, c, { k: g }); return; }
    birth(fx, c, g * .8); azure(fx, c, { which: 1, k: g, amp: c.k.w * .25 / g, lift: 2.5, wave: 46, ph: Math.PI * .9, h: 5.0, row: R.blue, tint: .10 });
  },
};
export const SND = { cheongryong: [['dragon', 1.15], ['roar-wave', .7, .05], ['water-wave', .8, .11], ['earth-crack', .55, .26]] };
