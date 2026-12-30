import type { ClassInfo } from "../student";
import { loadRoomColors } from "../../utils/roomColor";
import { normalizeSubmissionTypes } from "../room";
import type {
  AssessmentBody,
  CreateRoomBody,
  RoomStudent,
  Submission,
  TeacherAssessment,
  TeacherRoom,
} from "../teacher";
import {
  className,
  db,
  fail,
  findAssessment,
  findRoom,
  isOpen,
  makeInviteCode,
  me,
  nextId,
  ok,
  roomTitle,
  submissionFiles,
  userName,
  type DbAssessment,
  type DbRoom,
  type DbSubmission,
  type DbUser,
} from "./db";

// teacher.ts의 API 함수들과 같은 이름 / 같은 응답 모양의 더미 버전
// 학생 쪽과 같은 db를 쓰므로 여기서 만든 방 / 수행평가 / 채점 결과가 학생 화면에 그대로 보임

const toTeacherRoom = (room: DbRoom): TeacherRoom => ({
  roomId: room.roomId,
  title: roomTitle(room),
  className: className(room),
  subject: room.subject,
  studentCount: room.studentIds.length,
  openCount: db.assessments.filter((a) => a.roomId === room.roomId && isOpen(a.dueAt)).length,
  inviteCode: room.inviteCode,
  color: loadRoomColors()[room.roomId] ?? null, // 더미는 이 브라우저에 저장
});

const toTeacherAssessment = (a: DbAssessment): TeacherAssessment => {
  const room = findRoom(a.roomId)!;
  const submissions = db.submissions.filter((s) => s.assessmentId === a.assessmentId);
  return {
    ...a,
    submissionTypes: normalizeSubmissionTypes(a.submissionTypes),
    className: className(room),
    totalCount: room.studentIds.length,
    submittedCount: submissions.length,
    gradedCount: submissions.filter((s) => s.score !== null).length,
  };
};

// 더미 제출 파일(data: 주소)은 브라우저가 새 창으로 여는 걸 막아서, 열 수 있는 임시 주소(blob:)로 바꿔서 줌
// 같은 파일은 한 번 만든 주소를 다시 씀 (채점 목록을 다시 불러올 때마다 blob이 쌓이지 않게, 탭을 닫으면 정리됨)
const blobUrls = new Map<string, string>();
const openableUrl = (url: string | null) => {
  if (!url?.startsWith("data:")) return url;
  const cached = blobUrls.get(url);
  if (cached) return cached;
  try {
    const [head, body] = url.split(",", 2);
    const type = head.match(/^data:([^;]*)/)?.[1] || "application/octet-stream";
    const bytes = Uint8Array.from(atob(body), (c) => c.charCodeAt(0));
    const blobUrl = URL.createObjectURL(new Blob([bytes], { type }));
    blobUrls.set(url, blobUrl);
    return blobUrl;
  } catch {
    return null;
  }
};

const toSubmission = (s: DbSubmission): Submission => ({
  submissionId: s.submissionId,
  studentName: userName(s.studentId),
  link: s.link,
  files: submissionFiles(s).map((f) => ({ name: f.name, url: openableUrl(f.url) })),
  submittedAt: s.submittedAt,
  score: s.score,
});

// 로그인한 선생님 확인 (아니면 에러 문구)
const teacher = (): DbUser | string => {
  const user = me();
  if (!user) return "로그인이 필요합니다";
  if (user.role !== "TEACHER") return "선생님만 사용할 수 있습니다";
  return user;
};

const isMine = (room: DbRoom | undefined, user: DbUser) =>
  room !== undefined && room.teacherIds.includes(user.userId);

/* =========================
   내 클래스 / 방 만들기 / 방 참여
========================= */

export const getTeacherRooms = () => {
  const user = teacher();
  if (typeof user === "string") return fail(user);
  return ok(db.rooms.filter((r) => isMine(r, user)).map(toTeacherRoom));
};

export const getTeacherRoom = (roomId: number) => {
  const user = teacher();
  if (typeof user === "string") return fail(user);

  const room = findRoom(roomId);
  if (!room) return fail("존재하지 않는 방입니다");
  if (!isMine(room, user)) return fail("담당하지 않는 방입니다");
  return ok(toTeacherRoom(room));
};

export const createRoom = (body: CreateRoomBody) => {
  const user = teacher();
  if (typeof user === "string") return fail(user);

  // 같은 반·과목 방도 또 만들 수 있음 (실제 서버와 같게)
  // 새 방: 만든 선생님이 담당, 학생은 초대 코드로 참여
  const classNums = [...body.classNums].sort((a, b) => a - b);
  const room: DbRoom = {
    roomId: nextId(),
    grade: body.grade,
    classNums,
    subject: body.subject,
    inviteCode: makeInviteCode(),
    teacherIds: [user.userId],
    studentIds: [],
  };
  db.rooms = [...db.rooms, room];
  return ok(toTeacherRoom(room));
};

// 방과 그 방의 수행평가 / 제출물 / Q&A를 모두 지움
export const deleteRoom = (roomId: number) => {
  const user = teacher();
  if (typeof user === "string") return fail(user);

  const room = findRoom(roomId);
  if (!room) return fail("존재하지 않는 방입니다");
  if (!isMine(room, user)) return fail("담당하지 않는 방입니다");

  const assessmentIds = db.assessments.filter((a) => a.roomId === roomId).map((a) => a.assessmentId);
  db.submissions = db.submissions.filter((s) => !assessmentIds.includes(s.assessmentId));
  db.assessments = db.assessments.filter((a) => a.roomId !== roomId);
  db.questions = db.questions.filter((q) => q.roomId !== roomId);
  db.rooms = db.rooms.filter((r) => r.roomId !== roomId);
  return ok(null);
};

export const findTeacherClassByCode = (code: string) => {
  const room = db.rooms.find((r) => r.inviteCode === code);
  if (!room) return fail("클래스를 찾지 못했습니다");
  return ok<ClassInfo>({ roomId: room.roomId, name: roomTitle(room), subject: room.subject });
};

// 공동 담당 교사로 참여
export const joinRoomAsTeacher = (code: string) => {
  const user = teacher();
  if (typeof user === "string") return fail(user);

  const room = db.rooms.find((r) => r.inviteCode === code);
  if (!room) return fail("클래스를 찾지 못했습니다");
  if (isMine(room, user)) return fail("이미 담당 중인 방입니다");

  room.teacherIds = [...room.teacherIds, user.userId];
  return ok(toTeacherRoom(room));
};

/* =========================
   수행평가
========================= */

export const getTeacherAssessments = () => {
  const user = teacher();
  if (typeof user === "string") return fail(user);

  return ok(
    db.assessments.filter((a) => isMine(findRoom(a.roomId), user)).map(toTeacherAssessment)
  );
};

export const getRoomAssessments = (roomId: number) => {
  const user = teacher();
  if (typeof user === "string") return fail(user);
  if (!isMine(findRoom(roomId), user)) return fail("담당하지 않는 방입니다");

  return ok(db.assessments.filter((a) => a.roomId === roomId).map(toTeacherAssessment));
};

export const getAssessment = (assessmentId: number) => {
  const user = teacher();
  if (typeof user === "string") return fail(user);

  const a = findAssessment(assessmentId);
  if (!a || !isMine(findRoom(a.roomId), user)) return fail("존재하지 않는 수행평가입니다");
  return ok(toTeacherAssessment(a));
};

// 선택한 반마다 하나씩 등록 → 각 반 학생 화면에 바로 보임
export const createAssessment = (roomIds: number[], body: AssessmentBody) => {
  const user = teacher();
  if (typeof user === "string") return fail(user);
  if (roomIds.length === 0) return fail("대상 반을 선택하세요");
  if (roomIds.some((id) => !isMine(findRoom(id), user))) return fail("담당하지 않는 방이 포함되어 있습니다");

  const created = roomIds.map((roomId): DbAssessment => ({ assessmentId: nextId(), roomId, ...body }));
  db.assessments = [...db.assessments, ...created];
  return ok(created.map(toTeacherAssessment));
};

export const updateAssessment = (assessmentId: number, body: AssessmentBody) => {
  const user = teacher();
  if (typeof user === "string") return fail(user);

  const target = findAssessment(assessmentId);
  if (!target || !isMine(findRoom(target.roomId), user)) return fail("존재하지 않는 수행평가입니다");

  Object.assign(target, body);
  return ok(toTeacherAssessment(target));
};

// 수행평가 삭제 (제출물 / 점수도 함께 삭제)
export const deleteAssessment = (assessmentId: number) => {
  const user = teacher();
  if (typeof user === "string") return fail(user);

  const target = findAssessment(assessmentId);
  if (!target || !isMine(findRoom(target.roomId), user)) return fail("존재하지 않는 수행평가입니다");

  db.submissions = db.submissions.filter((s) => s.assessmentId !== assessmentId);
  db.assessments = db.assessments.filter((a) => a.assessmentId !== assessmentId);
  return ok(null);
};

/* =========================
   채점
========================= */

export const getSubmissions = (assessmentId: number) => {
  const user = teacher();
  if (typeof user === "string") return fail(user);

  const a = findAssessment(assessmentId);
  if (!a || !isMine(findRoom(a.roomId), user)) return fail("존재하지 않는 수행평가입니다");

  return ok(
    db.submissions
      .filter((s) => s.assessmentId === assessmentId)
      .sort((x, y) => x.submittedAt.localeCompare(y.submittedAt))
      .map(toSubmission)
  );
};

// 채점하면 학생의 "점수 확인"에 바로 반영
export const gradeSubmission = (submissionId: number, score: number) => {
  const user = teacher();
  if (typeof user === "string") return fail(user);
  if (!Number.isInteger(score) || score < 0 || score > 100) return fail("점수는 0~100 사이로 입력하세요");

  const submission = db.submissions.find((s) => s.submissionId === submissionId);
  const a = submission && findAssessment(submission.assessmentId);
  if (!submission || !a || !isMine(findRoom(a.roomId), user)) return fail("존재하지 않는 제출물입니다");

  submission.score = score;
  return ok(toSubmission(submission));
};

// 기각: 더미 데이터에는 임시 저장이 없어서 제출물을 지움 (학생은 다시 제출하면 됨)
export const rejectSubmission = (submissionId: number, reason: string) => {
  const user = teacher();
  if (typeof user === "string") return fail(user);
  const text = reason.trim();
  if (!text) return fail("기각 사유는 필수입니다.");
  if (text.length > 500) return fail("기각 사유는 500자 이하여야 합니다.");

  const submission = db.submissions.find((s) => s.submissionId === submissionId);
  const a = submission && findAssessment(submission.assessmentId);
  if (!submission || !a || !isMine(findRoom(a.roomId), user)) return fail("존재하지 않는 제출물입니다");
  if (submission.score !== null) return fail("채점이 끝난 과제는 기각할 수 없습니다.");

  db.submissions = db.submissions.filter((s) => s !== submission);
  return ok(null);
};

/* =========================
   방 학생 목록 (실제 서버와 같게: 이름순, 진행 중인 수행평가를 마감 빠른 순으로)
   더미 데이터에는 임시 저장이 없어서 제출했으면 SUBMITTED, 아니면 null
========================= */

export const getRoomStudents = (roomId: number) => {
  const user = teacher();
  if (typeof user === "string") return fail(user);

  const room = findRoom(roomId);
  if (!isMine(room, user)) return fail("담당하지 않는 방입니다");

  const open = db.assessments
    .filter((a) => a.roomId === roomId && isOpen(a.dueAt))
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt));

  const students: RoomStudent[] = room!.studentIds
    .map((studentId) => ({
      studentId,
      name: userName(studentId),
      email: "",
      submissions: open.map((a) => ({
        assessmentId: a.assessmentId,
        status: db.submissions.some((s) => s.assessmentId === a.assessmentId && s.studentId === studentId)
          ? ("SUBMITTED" as const)
          : null,
      })),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "ko"));
  return ok(students);
};
