import { MOCK_INVITE_CODE_LENGTH } from "../client";
import { getUser, type Role } from "../../utils/auth";
import { classLabel } from "../../utils/roomName";
import type { SubmissionMethod } from "../room";

// 서버 연동 전 화면 작업용 더미 "DB"
// 실제 서버처럼 학생 / 선생님이 같은 데이터를 공유함
//  - 선생님이 방을 만들면 그 초대 코드로 학생이 참여할 수 있고
//  - 선생님이 수행평가를 등록하면 그 방 학생에게 보이고
//  - 학생이 제출하면 선생님 채점 화면에 뜨고, 채점하면 학생 점수 확인에 뜸
// "지금 로그인한 사람"은 로그인 때 저장한 user 정보(localStorage)로 판단 (실제 서버는 토큰으로 판단)
// 바뀐 내용은 localStorage에 저장돼서 새로고침 / 학생↔선생님 전환 후에도 유지됨
// (처음 상태로 되돌리려면 브라우저 localStorage의 "sugo-mock-db" 삭제)

/* =========================
   테이블 모양
========================= */

export type DbUser = { userId: number; name: string; role: Role };

export type DbRoom = {
  roomId: number;
  grade: number;
  classNums: number[]; // 반 번호 (작은 반부터, 두 반 이상이면 합반)
  subject: string;
  inviteCode: string; // 학생 / 공동 담당 교사 모두 이 코드로 참여
  teacherIds: number[];
  studentIds: number[];
};

export type DbAssessment = {
  assessmentId: number;
  roomId: number;
  subject: string;
  title: string;
  description: string;
  dueAt: string; // ISO
  submissionTypes?: SubmissionMethod[]; // 예전 저장본에는 없음 → 링크 + 파일
};

export type DbSubmission = {
  submissionId: number;
  assessmentId: number;
  studentId: number;
  link: string | null;
  files?: DbFile[]; // 여러 파일 제출
  // 예전 저장본(파일 하나)과의 호환용 - 새로 저장할 때는 null (읽을 때는 submissionFiles 사용)
  fileName: string | null;
  fileUrl: string | null;
  submittedAt: string;
  score: number | null;
};

// 제출 파일: url은 작은 파일이면 파일 내용(data:), 크면 이 탭에서만 열리는 임시 주소(blob:), 저장 공간이 꽉 차서 뺐으면 null
export type DbFile = { name: string; url: string | null; size: number | null };

// 제출물의 파일 목록 (예전 저장본의 fileName / fileUrl도 읽음)
export const submissionFiles = (s: DbSubmission): DbFile[] =>
  s.files ?? (s.fileName ? [{ name: s.fileName, url: s.fileUrl, size: null }] : []);

export type DbAnswer = { answerId: number; authorId: number; content: string; createdAt: string };

export type DbQuestion = {
  questionId: number;
  roomId: number;
  authorId: number;
  content: string;
  createdAt: string;
  secret?: boolean; // 비밀글 (더미 데이터는 기본 false)
  anonymous?: boolean; // 비밀댓글: 학생에게는 익명, 선생님에게는 실명
  answers: DbAnswer[];
};

export type DbTodo = {
  todoId: number;
  userId: number;
  content: string;
  dueDate: string;
  done: boolean;
};

/* =========================
   초기 데이터 — 처음 사용하는 것처럼 비어 있음
   (방 / 수행평가 / 제출 / Q&A / 할 일은 화면에서 직접 만들면 여기에 쌓임)
========================= */

let lastId = 0;
export const nextId = () => ++lastId;

export const db = {
  users: [] as DbUser[], // 로그인하면 자동으로 추가됨 (아래 me())
  rooms: [] as DbRoom[],
  assessments: [] as DbAssessment[],
  submissions: [] as DbSubmission[],
  questions: [] as DbQuestion[],
  todos: [] as DbTodo[],
};

/* =========================
   저장 / 불러오기 (localStorage)
========================= */

const STORAGE_KEY = "sugo-mock-db";
const STORAGE_VERSION = 3; // db 모양 / 초기 데이터를 바꾸면 올려서 예전 저장본을 무시

const loadDb = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (saved?.version !== STORAGE_VERSION) return;
    Object.assign(db, saved.db);
    lastId = saved.lastId;
  } catch {
    // 저장본이 깨졌으면 초기 데이터로 시작
  }
};

const writeDb = () => localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: STORAGE_VERSION, lastId, db }));

// 제출 파일 내용(data:)을 빼고 이름 / 크기만 남김 → 빼낸 게 있으면 true
const dropSavedFileContents = () => {
  let dropped = false;
  for (const s of db.submissions) {
    for (const f of s.files ?? []) {
      if (f.url?.startsWith("data:")) {
        f.url = null;
        dropped = true;
      }
    }
    if (s.fileUrl?.startsWith("data:")) {
      s.fileUrl = null;
      dropped = true;
    }
  }
  return dropped;
};

const saveDb = () => {
  try {
    writeDb();
  } catch {
    // 저장 공간이 꽉 차면 제출 파일 내용을 빼고 다시 저장 (안 그러면 그 뒤 Q&A / 채점 등 모든 변경이 저장 안 됨)
    try {
      if (!dropSavedFileContents()) throw new Error();
      writeDb();
      console.warn("[더미 db] 저장 공간이 꽉 차서 제출 파일 내용을 빼고 저장했어요 (파일 이름 / 크기는 남음)");
    } catch {
      console.warn("[더미 db] localStorage에 저장하지 못했어요. 이번 화면에서만 유지돼요");
    }
  }
};

loadDb();

/* =========================
   공통 도우미
========================= */

export const className = (room: DbRoom) => classLabel(room.grade, room.classNums);
export const roomTitle = (room: DbRoom) => `${className(room)} ${room.subject}`;
export const findRoom = (roomId: number) => db.rooms.find((r) => r.roomId === roomId);
export const findAssessment = (assessmentId: number) =>
  db.assessments.find((a) => a.assessmentId === assessmentId);
export const isOpen = (dueAt: string) => new Date(dueAt).getTime() >= Date.now();

// Q&A 작성자 표시: 실명 (선생님은 "OOO 선생님") - 실제 서버와 같게
export const authorName = (userId: number) => {
  const user = db.users.find((u) => u.userId === userId);
  if (!user) return "알 수 없음";
  return user.role === "TEACHER" ? `${user.name} 선생님` : user.name;
};

// 선생님이 쓴 글인지 (Q&A "답변 완료" 표시용)
export const isTeacherUser = (userId: number) => db.users.find((u) => u.userId === userId)?.role === "TEACHER";

export const userName = (userId: number) =>
  db.users.find((u) => u.userId === userId)?.name ?? "알 수 없음";

// 지금 로그인한 사람 (처음 보는 사람이면 DB에 추가 - 실제 로그인한 계정도 더미 데이터를 쓸 수 있게)
export const me = (): DbUser | null => {
  const user = getUser();
  if (!user || !user.role) return null;

  let found = db.users.find((u) => u.userId === user.userId);
  if (!found) {
    found = { userId: user.userId, name: user.name, role: user.role };
    db.users.push(found);
  }
  return found;
};

// 영문 대문자 + 숫자 6자리 (헷갈리는 0/O, 1/I 제외), 겹치지 않게
export const makeInviteCode = () => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  do {
    code = Array.from({ length: MOCK_INVITE_CODE_LENGTH }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
  } while (db.rooms.some((r) => r.inviteCode === code));
  return code;
};

/* =========================
   응답 흉내
========================= */

// 실제 서버처럼 { success, code, message, data } 모양으로, 약간 늦게, 항상 복사본을 돌려줌
// (원본을 그대로 넘기면 db를 고칠 때 화면 state까지 같이 바뀌어 답글이 두 번 붙는 등의 문제가 생김)
// 응답할 때마다 db를 저장해 둠 (바뀐 게 없어도 저장 - 더미라 단순하게)
export const ok = <T>(data: T) => {
  saveDb();
  return new Promise<{ success: boolean; code: string; message: string; data: T }>((resolve) =>
    setTimeout(
      () => resolve({ success: true, code: "OK", message: "성공", data: structuredClone(data) }),
      200
    )
  );
};

// 실제 서버의 실패 응답처럼 에러 메시지를 담아 throw
export const fail = (message: string) =>
  new Promise<never>((_, reject) => setTimeout(() => reject(new Error(message)), 200));

export const loginRequired = () => fail("로그인이 필요합니다");
