import { useState } from 'react';
import { EXPENSE_CATS, INCOME_CATS, LEDGER_NAME, RES_NAME } from '../../game/data/resources';
import { borrow, loanLimit, repay } from '../../game/engine/actions';
import { store, useGame } from '../../game/store';
import type { LedgerCat, LedgerDay, ResId } from '../../game/types';
import { LineChart, PairBars } from '../chart';
import { dateOf, fmt, played, signed } from '../format';
import { Dock, Section, Tabs } from '../kit';

const sum = (l: LedgerDay | undefined, c: LedgerCat[]) => c.reduce((a, k) => a + (l?.items[k] ?? 0), 0);
export function StatsPanel() {
  const { s, d } = useGame(), [tab, setTab] = useState<'book' | 'trend' | 'growth'>('book'), [res, setRes] = useState<ResId>('water'), [span, setSpan] = useState(84);
  const L = s.ledger, now = L[L.length - 1], prev = L[L.length - 2], week = L.slice(-8, -1), avg = (k: LedgerCat) => (week.length ? week.reduce((a, l) => a + (l.items[k] ?? 0), 0) / week.length : 0);
  const h = s.history.slice(-span), lab = h.map((p) => `${dateOf(p.t).short} ${dateOf(p.t).clock}`);
  const block = (title: string, cats: LedgerCat[]) => { const used = cats.filter((c) => L.some((l) => l.items[c])); return <tbody><tr className="bg-raised"><th scope="rowgroup" className="px-4 py-1.5 text-left">{title}</th>{[sum(now, cats), sum(prev, cats), cats.reduce((a, c) => a + avg(c), 0)].map((v, i) => <td key={i} className="num px-3 text-[16px]">{fmt(v)}</td>)}</tr>{used.map((c) => <tr key={c} className="row"><td className="px-4 py-1 text-left text-sub">{LEDGER_NAME[c]}</td><td className="num px-3 text-[15px]">{fmt(now?.items[c] ?? 0)}</td><td className="num px-3 text-[15px] text-sub">{fmt(prev?.items[c] ?? 0)}</td><td className="num px-3 text-[15px] text-dim">{fmt(avg(c))}</td></tr>)}</tbody>; };
  const profit = (l?: LedgerDay) => sum(l, INCOME_CATS) - sum(l, EXPENSE_CATS);
  return (
    <Dock title="통계" width={720} onClose={() => store.open(null)} aside={<span className="text-[13px] text-sub">플레이 {played(s.playSeconds)}</span>}>
      <Tabs value={tab} onChange={setTab} items={[['book', '회계'], ['trend', '추이'], ['growth', '발전 기록']]} />
      {tab === 'book' && <>
        <Section title={`지금 속도면 하루 ${signed(d.net)}원`}><p className="mb-3 text-[13px] text-sub">거주비 {fmt(d.rent)} + 지원금 {fmt(d.grant)} + 영업 {fmt(d.service)} − 급여 {fmt(d.salary)} − 유지비 {fmt(d.upkeep)}{d.interest > 0 && ` − 이자 ${fmt(d.interest)}`}</p><PairBars rows={L.slice(-20).map((l) => ({ label: dateOf((l.day - 1) * 1440).short, a: sum(l, INCOME_CATS), b: sum(l, EXPENSE_CATS) }))} /></Section>
        <div className="overflow-x-auto"><table className="w-full min-w-[380px] text-right"><thead className="bg-well text-[12.5px] text-dim"><tr><th className="px-4 py-2 text-left font-medium">항목</th><th className="px-3 font-medium">오늘</th><th className="px-3 font-medium">어제</th><th className="px-3 font-medium">지난 7일 평균</th></tr></thead>{block('수입', INCOME_CATS)}{block('지출', EXPENSE_CATS)}<tfoot><tr className="bg-raised"><th className="px-4 py-2 text-left">손익</th>{[profit(now), profit(prev), week.length ? week.reduce((a, l) => a + profit(l), 0) / week.length : 0].map((v, i) => <td key={i} className={`num px-3 text-[17px] ${v < 0 ? 'text-red' : 'text-[#8fe0d3]'}`}>{signed(v)}</td>)}</tr></tfoot></table></div>
        <Section title={`대출 ${fmt(s.loan)}원`} aside={<span className="text-[12.5px] text-dim">한도 {fmt(loanLimit(s))}원, 이자 하루 1.5%</span>}><div className="flex flex-wrap gap-2"><button className="btn" onClick={() => store.act((st) => borrow(st, 5000), 'good')}>5,000원 빌리기</button><button className="btn" onClick={() => store.act((st) => borrow(st, 20000), 'good')}>20,000원 빌리기</button><button className="btn" disabled={!s.loan} onClick={() => store.act((st) => repay(st, 5000))}>5,000원 갚기</button><button className="btn" disabled={!s.loan} onClick={() => store.act((st) => repay(st, st.loan))}>전액 갚기</button></div></Section>
      </>}
      {tab === 'trend' && <>
        <div className="flex flex-wrap gap-1.5 px-4 pt-4">{([[36, '3일'], [84, '7일'], [360, '30일']] as const).map(([v, l]) => <button key={v} aria-pressed={span === v} className={`btn btn-sm ${span === v ? 'btn-go' : ''}`} onClick={() => setSpan(v)}>{l}</button>)}</div>
        <Section title="자금"><LineChart lines={[{ name: '자금', data: h.map((p) => p.r.money) }]} labels={lab} unit="원" /></Section>
        <Section title="인원"><LineChart lines={[{ name: '거주민', data: h.map((p) => p.pop) }, { name: '직원', data: h.map((p) => p.staff) }]} labels={lab} unit="명" /></Section>
        <Section title="안정도와 만족도"><LineChart lines={[{ name: '안정도', data: h.map((p) => p.stab) }, { name: '만족도', data: h.map((p) => p.satis) }]} labels={lab} /></Section>
        <Section title="자원 보유량" aside={<select aria-label="자원 선택" className="field" value={res} onChange={(e) => setRes(e.target.value as ResId)}>{(['power', 'water', 'food', 'oxygen', 'iron', 'copper', 'parts', 'rp'] as ResId[]).map((r) => <option key={r} value={r}>{RES_NAME[r]}</option>)}</select>}><LineChart lines={[{ name: RES_NAME[res], data: h.map((p) => p.r[res]) }]} labels={lab} /></Section>
      </>}
      {tab === 'growth' && <>
        <Section title="지금까지"><dl className="grid grid-cols-2 gap-x-6 sm:grid-cols-3">{([['운영 일수', `${dateOf(s.time).day}일`], ['개방한 층', `${s.floors.length}층`], ['지은 시설', `${s.counters.built}곳`], ['업그레이드', `${s.counters.upgrades}회`], ['완성한 기술', `${s.techs.length}/30`], ['해결한 사건', `${s.counters.resolved}건`], ['채용', `${s.counters.hired}명`], ['거래 물량', fmt(s.counters.traded)], ['달성한 목표', `${s.objective}개`]] as const).map(([k, v]) => <div key={k} className="row py-2"><dt className="text-[13px] text-sub">{k}</dt><dd className="num text-[22px] leading-6">{v}</dd></div>)}</dl></Section>
        <Section title="발전 기록"><ol>{[...s.growth].reverse().map((r, i) => <li key={i} className="row grid grid-cols-[64px_1fr] gap-3 py-2.5"><span className="num text-[15px] text-sub">{dateOf(r.t).day}일째</span><div><b>{r.title}</b><p className="text-[13px] text-sub">{r.detail}</p></div></li>)}</ol></Section>
      </>}
    </Dock>
  );
}
