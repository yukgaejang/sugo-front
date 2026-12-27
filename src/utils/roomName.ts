// 방(클래스) 이름의 반 부분: 2학년 1반 / 두 반 이상 같이 듣는 과목은 2학년 1·2반
// - 서버는 방 이름 하나만 받아서("2학년 1·2반 역사") 프론트가 이 모양으로 만들어 보냄
// - 다시 나눌 때는 serverCommon.ts의 splitClassroomName (1·2반도 반 부분으로 읽음)
export const classLabel = (grade: number, classNums: number[]) =>
  `${grade}학년 ${[...classNums].sort((a, b) => a - b).join("·")}반`;
