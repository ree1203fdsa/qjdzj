import { useState } from 'react';
import { FACILITIES } from '../../game/data/facilities';
import { RES_NAME, RES_UNIT, TRADABLE } from '../../game/data/resources';
import { buy, buyPrice, sell, sellPrice, setRation } from '../../game/engine/actions';
import { RATION } from '../../game/engine/derive';
import { roomById } from '../../game/engine/util';
import { store, useGame } from '../../game/store';
import type { Ration, ResId } from '../../game/types';
import { LineChart, Spark } from '../chart';
import { dateOf, fmt, signed } from '../format';
import { RES_COLOR, ResIcon } from '../icons';
import { Choice, Dock, Section } from '../kit';

const LIST: ResId[] = ['power', 'water', 'food', 'oxygen', 'iron', 'copper', 'parts'];
export function ResourcesPanel() {
  const { g, s, d } = useGame(), r = LIST.includes(g.resource) ? g.resource : 'water', [qty, setQty] = useState(50);
  const uses = Object.entries(d.rooms).map(([id, i]) => ({ id, v: (i.produce[r] ?? 0) - (i.consume[r] ?? 0) })).filter((x) => Math.abs(x.v) >= 0.5).sort((a, b) => b.v - a.v);
  const by = new Map<string, { v: number; n: number }>(); for (const u of uses) { const k = FACILITIES[roomById(s, u.id)!.fac!].name, o = by.get(k) ?? { v: 0, n: 0 }; by.set(k, { v: o.v + u.v, n: o.n + 1 }); }
  const roomUse = Object.values(d.rooms).reduce((a, i) => a + (i.consume[r] ?? 0), 0), life = d.cons[r] - roomUse, net = d.prod[r] - d.cons[r], days = net < 0 ? s.res[r] / -net : null;
  const h = s.history.slice(-120), auto = s.autoTrade[r] ?? { buyBelow: null, sellAbove: null }, trade = TRADABLE.includes(r), disc = 1 - d.stats.trade * 0.4;
  const setAuto = (k: 'buyBelow' | 'sellAbove', v: string) => store.act((st) => { st.autoTrade[r] = { ...auto, [k]: v === '' ? null : Math.max(0, Math.round(+v)) }; return null; });
  return (
    <Dock title="자원 관리" width={720} onClose={() => store.open(null)}>
      <div className="overflow-x-auto"><table className="w-full min-w-[430px] text-right"><thead className="bg-well text-[12.5px] text-dim"><tr>{['자원', '보유', '한도', '생산', '소비', '증감'].map((t, i) => <th key={t} scope="col" className={`px-4 py-2 font-medium ${i ? '' : 'text-left'}`}>{t}</th>)}</tr></thead>
        <tbody>{LIST.map((k) => { const v = d.prod[k] - d.cons[k]; return <tr key={k} onClick={() => { store.resource = k; store.bump(); }} className={`row cursor-pointer ${k === r ? 'bg-[#1a3f49]' : 'hover:bg-raised'}`}><td className="px-4 py-1.5 text-left"><button className="flex items-center gap-2 font-semibold"><ResIcon id={k} />{RES_NAME[k]}</button></td><td className="num px-4 text-[16px]">{fmt(s.res[k])}</td><td className="num px-4 text-[15px] text-dim">{fmt(d.caps[k])}</td><td className="num px-4 text-[15px]">{fmt(d.prod[k])}</td><td className="num px-4 text-[15px]">{fmt(d.cons[k])}</td><td className={`num px-4 text-[16px] ${v < -0.5 ? 'text-red' : ''}`}>{signed(v)}</td></tr>; })}</tbody></table></div>
      <Section title={`${RES_NAME[r]} 보유량 추이`} aside={days !== null && <span className={`text-[13px] ${days < 2 ? 'text-red' : 'text-amber'}`}>{days < 0.05 ? '바닥났다' : `${days.toFixed(1)}일 뒤 바닥난다`}</span>}><LineChart lines={[{ name: RES_NAME[r], data: h.map((p) => p.r[r]), color: RES_COLOR[r] }]} labels={h.map((p) => `${dateOf(p.t).short} ${dateOf(p.t).clock}`)} unit={RES_UNIT[r]} height={150} /></Section>
      <Section title="어디서 나오고 어디로 가는가"><dl className="grid gap-x-6 sm:grid-cols-2">{[...by].map(([k, o]) => <div key={k} className="row flex justify-between py-1"><dt className="text-sub">{k}{o.n > 1 && ` ${o.n}곳`}</dt><dd className={`num text-[15px] ${o.v < 0 ? 'text-[#e6b0a6]' : 'text-[#8fe0d3]'}`}>{signed(o.v)}</dd></div>)}{life > 0.5 && <div className="row flex justify-between py-1"><dt className="text-sub">사람 {d.heads}명</dt><dd className="num text-[15px] text-[#e6b0a6]">-{fmt(life)}</dd></div>}</dl>{!by.size && life <= 0.5 && <p className="text-sub">아직 이 자원을 다루는 시설이 없다.</p>}</Section>
      {trade ? <>
        <Section title={`${RES_NAME[r]} 거래`} aside={<Spark data={s.priceHistory[r]} color={RES_COLOR[r]} w={110} h={22} />}>
          <div className="mb-2.5 flex flex-wrap items-center gap-1.5">{[10, 50, 200, 1000].map((q) => <button key={q} aria-pressed={qty === q} className={`btn btn-sm num !text-[14px] ${qty === q ? 'btn-go' : ''}`} onClick={() => setQty(q)}>{fmt(q)}</button>)}<input aria-label="거래 수량" type="number" min={1} className="field num w-24" value={qty} onChange={(e) => setQty(Math.max(1, Math.round(+e.target.value) || 1))} /></div>
          <div className="grid grid-cols-2 gap-2"><button className="btn !min-h-12 !justify-between" onClick={() => store.act((st) => buy(st, r, qty), 'good')}><span>사기</span><span className="num text-[15px]">-{fmt(qty * buyPrice(s, r) * disc)}원</span></button><button className="btn btn-go !min-h-12 !justify-between" onClick={() => store.act((st) => sell(st, r, qty), 'good')}><span>팔기</span><span className="num text-[15px]">+{fmt(Math.min(qty, Math.floor(s.res[r])) * sellPrice(s, r, d.stats.trade))}원</span></button></div>
          <p className="mt-2 text-[12.5px] text-dim">시세 {s.prices[r].toFixed(1)}원. 여섯 시간마다 바뀌고 대량 거래는 값을 움직인다. 통신실이 있으면 더 유리하다.</p>
        </Section>
        <Section title="자동 거래"><div className="flex flex-wrap items-center gap-x-6 gap-y-2"><label className="flex items-center gap-2">보유량이 <input type="number" min={0} placeholder="끔" className="field num w-20" value={auto.buyBelow ?? ''} onChange={(e) => setAuto('buyBelow', e.target.value)} /> 아래면 산다</label><label className="flex items-center gap-2">보유량이 <input type="number" min={0} placeholder="끔" className="field num w-20" value={auto.sellAbove ?? ''} onChange={(e) => setAuto('sellAbove', e.target.value)} /> 위면 판다</label></div></Section>
      </> : <Section title="전력은 사고팔 수 없다"><p className="text-sub">발전실이 만든 전기는 축전지에 쌓인다. 모자라면 발전실을 늘리거나 급하지 않은 시설의 가동을 멈춘다.</p></Section>}
      <Section title="식량 배급"><Choice value={s.ration} items={(Object.keys(RATION) as Ration[]).map((k) => [k, RATION[k].name, RATION[k].note])} onChange={(v) => store.act((st) => setRation(st, v))} /></Section>
    </Dock>
  );
}
