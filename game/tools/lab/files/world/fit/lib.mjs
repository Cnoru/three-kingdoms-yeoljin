// 원본: https://github.com/Cnoru/three-kingdoms-yeoljin
// 수정본도 광고 없이 무료로만 배포해야 하며, 첫 화면과 소개 글에 원본 주소와 수정본 주소를 모두 표시해야 합니다.
// 자세한 조건은 LICENSE.md에 있습니다. 이 표시는 지울 수 없습니다.
// Changed versions must also be free of charge and without ads, and must show the links to the original and to the changed version. See LICENSE.md.
// 재는 도구가 함께 쓰는 것: 결과 읽기, 판의 앞뒤를 숫자로 바꾸기, 회귀
import fs from 'node:fs'; import zlib from 'node:zlib';
export const here = new URL('./', import.meta.url);
// 견본 싸움(fights.json). main 맞추는 데 쓰는 것, level 레벨 1 10 20 30, weary 지친 장수, place 장수의 자리를 제비로 정한 것, human 0번 편이 플레이어인 것(난이도), check 맞추는 데 쓰지 않고 견주기만 하는 것, duo 0번 편이 부대마다 병종을 섞은 진을 짠 것(견주기만), seen0 seen1 seen2 난이도마다 플레이어가 정말로 만난 싸움(견주기만), odds 어림(judge.js의 FIT). arts, wit, long은 아래에서 이것들로 만든다
let box = null; // arts는 main의 절반에서 만든다: 장수마다 배운 무장기를 제비로 덜어 낸 것. 저절로 두는 판에서는 누구나 같은 차례로 배우므로, 이것이 없으면 무장기의 힘이 레벨이나 장수의 힘에 섞인다
const less = L => { let h = 7; const r = () => (h = Math.imul(h ^ (h >>> 15), 2246822519) + 374761393 >>> 0) / 4294967296, cut = a => { const u = r(); return u < .4 ? [0, 0, 0, 0] : u < .75 ? a.map(v => (v && r() < .5 ? Math.floor(r() * v) : v)) : a; }; return L.filter((_, i) => i % 2 === 0).map(x => ({ ...x, s: { ...x.s, sides: x.s.sides.map(q => ({ ...q, officers: q.officers.map(o => ({ ...o, arts: cut(o.arts || [0, 0, 0, 0]) })) })) } })); };
// wit는 main의 나머지 절반에서 만든다: 장수마다 지력만 제비로 바꾼 것. 지력은 갈래와 무력을 따라다녀서, 이것이 없으면 지력(기력의 크기)의 힘이 갈래에 섞인다
const wits = L => { let h = 11; const r = () => (h = Math.imul(h ^ (h >>> 15), 2246822519) + 374761393 >>> 0) / 4294967296; return L.filter((_, i) => i % 2 === 1).map(x => ({ ...x, s: { ...x.s, sides: x.s.sides.map(q => ({ ...q, officers: q.officers.map(o => ({ ...o, int: 35 + Math.floor(r() * 66) })) })) } })); };
// long은 odds에서 고른다: 두 편 모두 넷이나 다섯이 나선 싸움. 판이 이어질수록 기력이 바닥난다
// tired는 똑같은 장수가 똑같은 병사로 들판에서 만나는 싸움이다. 0번 편만 체력이 60%다. 앞 절반은 한 명씩, 뒤 절반은 둘씩(quick.test.mjs가 적어 둔 값을 다시 잴 때)
const tired = L => [1, 2].flatMap(k => L.filter(x => x.s.sides[0].officers.length >= k).slice(0, 120).map(x => { const S = x.s.sides[0], O = S.officers.slice(0, k), n = S.troops.slice(0, k).map(m => Math.max(m, 40)), side = hp => ({ ...S, human: false, tactic: null, plan: null, mobs: undefined, officers: O.map(o => ({ ...o, target: null, hp: Math.round(o.hpMax * hp) })), troops: [...n] }); return { s: { ...x.s, kind: 'field', attacker: 0, wall: 0, per: k, zones: Array.from({ length: 5 }, () => ({ terrain: 'plain', up: null })), sides: [side(.6), side(1)] } }; }));
export const sets = name => { if (name === 'arts') return less(sets('main')); if (name === 'tired') return tired(sets('main')); if (name === 'wit') return wits(sets('main')); if (name === 'long') return sets('odds').filter(x => (x.s || x).sides.every(q => q.officers.length > 3)).slice(0, 200).map(x => (x.s ? x : { s: x })); box ||= JSON.parse(fs.readFileSync(new URL('./fights.json', here), 'utf8')); if (!box[name]) throw new Error('없는 견본 ' + name); return JSON.parse(zlib.gunzipSync(Buffer.from(box[name], 'base64')).toString()); };
// 한 싸움을 레벨 L로 옮기는 함수를 만든다: 능력과 무장기와 체력의 끝은 그 레벨의 것으로, 병사는 한도에 맞춰. at(p)는 그 게임의 src/p를 읽는다. 장수는 두 천하의 것을 모두 안다
export async function mover(at) {
  const { World } = await at('world/world.js'), { makeOff } = await at('world/people.js'), { autoArts, menAt } = await at('data/growth.js'), W = ['wide', 'y190'].map(map => World.create({ map, lord: 'liu', seed: 1 }));
  return (s, L) => ({ ...s, sides: s.sides.map(q => ({ ...q, officers: q.officers.map(o => { const w = W.find(x => x.s.officers[o.id]), r = w.s.officers[o.id]; r.lv = L; r.arts = [...autoArts(o.id, L)]; r.items = [...(o.items || [])]; const n = makeOff(w.s, o.id); return { ...o, ...n, hp: Math.max(1, Math.round(n.hpMax * o.hp / o.hpMax)), ult: o.ult || false }; }), troops: q.troops.map((n, i) => Math.max(1, Math.round(n / menAt(q.officers[i].lv) * menAt(L)))) })) });
}
export const sum = l => l.reduce((a, b) => a + b, 0), avg = l => (l.length ? sum(l) / l.length : 0), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sg = v => 1 / (1 + Math.exp(-v)), f2 = x => (Number.isFinite(x) ? x.toFixed(2) : '-'), f3 = x => (Number.isFinite(x) ? x.toFixed(3) : '-'), sd = l => { const m = avg(l); return Math.sqrt(avg(l.map(x => (x - m) ** 2))); };
export const load = (pick, ...names) => { const L = sets(pick), R = names.flatMap(n => fs.readFileSync(new URL(`./real-${n}.jsonl`, here), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l))); return { sets: L, R: R.map(r => ({ ...r, set: L[r.i], s: L[r.i].s })) }; };
// 판마다 한 줄. me/foe는 두 편, y는 0번 편이 이겼으면 1(비기면 .5)
export function bouts(R) {
  const out = [];
  for (const r of R) r.L.forEach((l, no) => {
    const s = r.s, siege = s.kind === 'siege', zone = s.zones[l.z], side = [l.a, l.b].map((v, t) => ({ t, i: v[0], o: s.sides[t].officers[v[0]], full: s.sides[t].troops[v[0]], men: v[1], hp: v[2], mp: v[3], tired: v[4], stay: v[5], left: l.men[t], hp1: l.hp[t], why: l.why[t], casts: l.casts[t], st: l.st[t], tactic: s.sides[t].tactic, wit: s.sides[t].wit, def: siege && t !== s.attacker, n: s.sides[t].officers.length }));
    out.push({ r, s, no, z: l.z, zone, siege, att: s.attacker, wall: s.wall, gb: l.gb, won: l.won, w: l.w, how: l.how, held: l.held, sec: l.sec, side, y: l.w === 0 ? 1 : l.w < 0 ? .5 : 0, last: no === r.L.length - 1 });
  });
  return out;
}
export function solveLin(M) { const K = M.length; for (let i = 0; i < K; i++) { let p = i; for (let j = i + 1; j < K; j++) if (Math.abs(M[j][i]) > Math.abs(M[p][i])) p = j; [M[i], M[p]] = [M[p], M[i]]; for (let j = 0; j < K; j++) if (j !== i) { const m = M[j][i] / M[i][i]; if (m) for (let c = i; c <= K; c++) M[j][c] -= m * M[i][c]; } } return M.map((r, i) => r[K] / r[i]); }
// 로지스틱 회귀. X: 숫자 줄, y 0~1, ridge: 저마다의 끌어당김(수 또는 배열), prior: 끌어당길 자리
export function logit(X, y, { ridge = 1, prior = null, w = null, it = 30 } = {}) {
  const K = X[0].length, lam = Array.isArray(ridge) ? ridge : Array(K).fill(ridge), b0 = prior || Array(K).fill(0); let b = [...b0], H;
  for (let k = 0; k < it; k++) {
    const g = lam.map((l, i) => -l * (b[i] - b0[i])); H = Array.from({ length: K }, (_, i) => { const r = Array(K).fill(0); r[i] = lam[i] + 1e-9; return r; });
    X.forEach((v, n) => { let z = 0; for (let i = 0; i < K; i++) z += v[i] * b[i]; const q = sg(z), W = w ? w[n] : 1, e = (y[n] - q) * W, h = Math.max(1e-4, q * (1 - q)) * W; for (let i = 0; i < K; i++) { if (!v[i]) continue; g[i] += e * v[i]; for (let j = 0; j < K; j++) if (v[j]) H[i][j] += h * v[i] * v[j]; } });
    const d = solveLin(H.map((r, i) => [...r, g[i]])); let m = 0; b = b.map((x, i) => { m = Math.max(m, Math.abs(d[i])); return x + clamp(d[i], -1.5, 1.5); }); if (m < 1e-5) break;
  }
  const inv = i => { const M = H.map((r, k) => [...r, k === i ? 1 : 0]); return Math.sqrt(Math.max(0, solveLin(M)[i])); };
  return { b, se: b.map((_, i) => inv(i)), P: X.map(v => sg(v.reduce((a, c, i) => a + c * b[i], 0))) };
}
export function linreg(X, y, ridge = 1e-3, w = null) { const K = X[0].length, M = Array.from({ length: K }, (_, i) => { const r = Array(K + 1).fill(0); r[i] = ridge; return r; }); X.forEach((v, n) => { const W = w ? w[n] : 1; for (let i = 0; i < K; i++) { M[i][K] += W * v[i] * y[n]; for (let j = 0; j < K; j++) M[i][j] += W * v[i] * v[j]; } }); const b = solveLin(M), e = y.map((q, n) => q - X[n].reduce((a, c, i) => a + c * b[i], 0)); return { b, sd: sd(e), r2: 1 - avg(e.map(x => x * x)) / Math.max(1e-9, sd(y) ** 2) }; }
export const nll = (P, y) => avg(P.map((p, i) => { const q = clamp(p, .01, .99); return -(y[i] * Math.log(q) + (1 - y[i]) * Math.log(1 - q)); }));
// 어림과 실제를 칸마다 견준다
export const calib = (P, y, cuts = [0, .1, .2, .3, .4, .5, .6, .7, .8, .9, 1.01]) => cuts.slice(1).map((hi, k) => { const I = P.map((p, i) => i).filter(i => P[i] >= cuts[k] && P[i] < hi); return I.length ? `${f2(avg(I.map(i => P[i])))}/${f2(avg(I.map(i => y[i])))}(${I.length})` : ''; }).filter(Boolean).join(' ');
