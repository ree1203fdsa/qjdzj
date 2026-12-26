import type { JobId } from '../types';

export interface JobDef { id: JobId; name: string; base: number; color: string; desc: string }
export const JOBS: Record<JobId, JobDef> = {
  manager: { id: 'manager', name: '관리자', base: 120, color: '#3e5f9e', desc: '지휘실, 통신실, 중앙 통제 센터' },
  engineer: { id: 'engineer', name: '기술자', base: 110, color: '#c9822e', desc: '발전, 정수, 산소, 서버' },
  doctor: { id: 'doctor', name: '의사', base: 150, color: '#dfe6e8', desc: '의료실, 첨단 의료센터' },
  scientist: { id: 'scientist', name: '과학자', base: 145, color: '#7fb3bd', desc: '연구소, 온실, 서버실' },
  cook: { id: 'cook', name: '요리사', base: 85, color: '#b9574a', desc: '식당, 식품 가공실, 식량 창고' },
  guard: { id: 'guard', name: '경비원', base: 95, color: '#39464f', desc: '보안실, 훈련실' },
  farmer: { id: 'farmer', name: '농업 전문가', base: 95, color: '#6d9a4c', desc: '수경재배 농장, 지하 온실' },
  mechanic: { id: 'mechanic', name: '정비사', base: 90, color: '#8a6d4a', desc: '대기 중이면 낡은 시설을 알아서 고친다' },
};
export const JOB_IDS = Object.keys(JOBS) as JobId[];

const FAMILY = '김이박최정강조윤장임한오서신권황안송류홍전고문양손배백허남심노하곽성차주우구민유진';
const GIVEN = ['서준', '민재', '도윤', '하준', '지호', '태현', '승우', '정훈', '성민', '재혁', '상철', '영호', '동욱', '기태', '병관', '서연', '지우', '하은', '수빈', '예린', '은정', '미경', '선영', '혜진', '유나', '소희', '다인', '경란', '보람', '나래', '한결', '가온', '이든', '해솔', '윤슬', '라온', '지안', '시온'];
export const randomName = () => FAMILY[Math.floor(Math.random() * FAMILY.length)] + GIVEN[Math.floor(Math.random() * GIVEN.length)];
