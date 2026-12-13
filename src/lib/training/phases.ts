// 서버·클라이언트 양쪽에서 쓰는 상수 (서버 전용 모듈을 가져오지 않도록 분리)
export const PHASES = ["기획", "모집", "운영", "정산", "완료"] as const;
export type Phase = (typeof PHASES)[number];
