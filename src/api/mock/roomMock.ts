import {
  CLOSED_MESSAGE,
  GRADED_MESSAGE,
  MAX_SUBMIT_FILES,
  MAX_SUBMIT_FILE_SIZE,
  FILE_TOO_BIG_MESSAGE,
  normalizeSubmissionTypes,
  type Answer,
  type Assessment,
  type MySubmission,
  type Question,
  type RoomDetail,
  type ScoreItem,
  type SubmissionResult,
  type SubmitBody,
  type UploadProgress,
} from "../room";
import {
  authorName,
  isTeacherUser,
  className,
  db,
  fail,
  findAssessment,
  findRoom,
  isOpen,
  loginRequired,
  me,
  nextId,
  ok,
  roomTitle,
  submissionFiles,
  type DbFile,
  type DbQuestion,
  type DbRoom,
  type DbUser,
} from "./db";

// room.ts의 API 함수들과 같은 이름 / 같은 응답 모양의 더미 버전
// (방 상세 / Q&A는 학생과 선생님이 같이 사용)

// 이 방의 학생이거나 담당 선생님인지
const isMember = (room: DbRoom, user: DbUser) =>
  user.role === "TEACHER" ? room.teacherIds.includes(user.userId) : room.studentIds.includes(user.userId);

// 로그인 + 방 참여 여부를 확인하고 통과하면 방을 돌려줌 (실패면 에러 문구)
const accessRoom = (roomId: number): { room: DbRoom; user: DbUser } | string => {
  const user = me();
  if (!user) return "로그인이 필요합니다";
  const room = findRoom(roomId);
  if (!room) return "존재하지 않는 방입니다";
  if (!isMember(room, user)) return "참여하지 않은 방입니다";
  return { room, user };
};

// 비밀댓글 작성자: 그 방 선생님과 본인에게는 실명 + (비밀댓글), 다른 학생에게는 익명 - 서버와 같은 모양
const questionAuthor = (q: DbQuestion, room: DbRoom, userId: number) => {
  if (!q.anonymous) return authorName(q.authorId);
  if (room.teacherIds.includes(userId) || q.authorId === userId) return `${authorName(q.authorId)} (비밀댓글)`;
  return "익명";
};

// 답글 작성자: 익명 질문에 작성자 본인이 단 답글은 질문과 똑같이 가림
const answerAuthor = (authorId: number, q: DbQuestion, room: DbRoom, userId: number) =>
  q.anonymous && authorId === q.authorId ? questionAuthor(q, room, userId) : authorName(authorId);

const toQuestion = (q: DbQuestion, room: DbRoom, userId: number): Question => ({
  questionId: q.questionId,
  content: q.content,
  authorName: questionAuthor(q, room, userId),
  createdAt: q.createdAt,
  secret: q.secret ?? false,
  mine: q.authorId === userId,
  anonymous: q.anonymous ?? false,
  answers: q.answers.map((a) => ({
    answerId: a.answerId,
    content: a.content,
    authorName: answerAuthor(a.authorId, q, room, userId),
    fromTeacher: isTeacherUser(a.authorId),
    mine: a.authorId === userId,
    createdAt: a.createdAt,
  })),
});

const mySubmission = (assessmentId: number, studentId: number) =>
  db.submissions.find((s) => s.assessmentId === assessmentId && s.studentId === studentId);

/* =========================
   방 정보 / 수행평가
========================= */

export const getRoom = (roomId: number) => {
  const access = accessRoom(roomId);
  if (typeof access === "string") return fail(access);

  const { room } = access;
  return ok<RoomDetail>({
    roomId: room.roomId,
    subject: room.subject,
    title: roomTitle(room),
    className: className(room),
  });
};

export const getAssessments = (roomId: number) => {
  const access = accessRoom(roomId);
  if (typeof access === "string") return fail(access);

  return ok<Assessment[]>(
    db.assessments
      .filter((a) => a.roomId === roomId)
      .map((a) => {
        const mine = mySubmission(a.assessmentId, access.user.userId);
        return {
          assessmentId: a.assessmentId,
          title: a.title,
          description: a.description,
          dueAt: a.dueAt,
          submissionTypes: normalizeSubmissionTypes(a.submissionTypes),
          submitted: mine !== undefined,
          graded: mine !== undefined && mine.score !== null,
          rejected: null, // 더미는 기각하면 제출물을 지워서 사유가 남지 않음
        };
      })
  );
};

/* =========================
   제출 (학생)
========================= */

// 제출한 파일을 내려받기 / 채점 화면에서 열 수 있는 주소로
// 한 번에 낸 파일이 합쳐서 500KB까지만 내용을 그대로 저장(새로고침해도 열림),
// 나머지는 localStorage(보통 5MB, data:는 원래 크기의 약 4/3배)를 넘기지 않게 이 탭에서만 열리는 임시 주소(blob:)
const MAX_SAVED_TOTAL = 500 * 1024;
const toFileUrl = (file: File, savedSoFar: number) =>
  savedSoFar + file.size > MAX_SAVED_TOTAL
    ? Promise.resolve(URL.createObjectURL(file))
    : new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as string);
        reader.onerror = () => reject(new Error("파일을 읽지 못했어요"));
        reader.readAsDataURL(file);
      });

export const submitAssessment = async (assessmentId: number, body: SubmitBody, onProgress?: UploadProgress) => {
  const user = me();
  if (!user) return loginRequired();
  if (user.role !== "STUDENT") return fail("학생만 제출할 수 있습니다");

  const assessment = findAssessment(assessmentId);
  const room = assessment && findRoom(assessment.roomId);
  if (!assessment || !room) return fail("존재하지 않는 수행평가입니다");
  if (!room.studentIds.includes(user.userId)) return fail("참여하지 않은 방입니다");
  if (!isOpen(assessment.dueAt)) return fail("마감된 수행평가입니다");
  const files = body.files ?? [];
  // 제출 방식 (실제 서버와 같은 문구) - 수기를 받으면 링크·파일 없이도 낼 수 있음
  const types = normalizeSubmissionTypes(assessment.submissionTypes);
  const only = `${types.map((t) => ({ LINK: "링크", FILE: "파일", PAPER: "수기" })[t]).join(", ")}만 제출할 수 있는 수행평가입니다.`;
  if (body.link && !types.includes("LINK")) return fail(only);
  if (files.length > 0 && !types.includes("FILE")) return fail(only);
  if (!body.link && files.length === 0 && !types.includes("PAPER")) return fail("링크나 파일을 제출하세요");
  if (files.length > MAX_SUBMIT_FILES) return fail(`파일은 ${MAX_SUBMIT_FILES}개까지 낼 수 있어요`);
  if (files.some((f) => f.size > MAX_SUBMIT_FILE_SIZE)) return fail(FILE_TOO_BIG_MESSAGE);
  if (mySubmission(assessmentId, user.userId)?.score != null) return fail(GRADED_MESSAGE); // 실패할 요청이면 파일을 읽기 전에

  const saved: DbFile[] = [];
  let savedSize = 0;
  for (const [i, file] of files.entries()) {
    onProgress?.(i, files.length);
    const url = await toFileUrl(file, savedSize);
    if (url.startsWith("data:")) savedSize += file.size;
    saved.push({ name: file.name, url, size: file.size });
  }

  // 채점 전에 다시 제출하면 이전 제출물을 바꿈
  const submission = {
    submissionId: nextId(),
    assessmentId,
    studentId: user.userId,
    link: body.link ?? null,
    files: saved,
    fileName: null,
    fileUrl: null,
    submittedAt: new Date().toISOString(),
    score: null,
  };
  db.submissions = [
    ...db.submissions.filter((s) => !(s.assessmentId === assessmentId && s.studentId === user.userId)),
    submission,
  ];

  return ok<SubmissionResult>({ submissionId: submission.submissionId, submittedAt: submission.submittedAt });
};

// 이 수행평가에 내가 제출한 내용
export const getMySubmission = (assessmentId: number) => {
  const user = me();
  if (!user) return loginRequired();

  const mine = mySubmission(assessmentId, user.userId);
  if (!mine) return fail("제출한 내용이 없습니다");

  return ok<MySubmission>({
    link: mine.link,
    files: submissionFiles(mine),
    submittedAt: mine.submittedAt,
  });
};

// 제출 취소: 내 제출물을 지움 (마감 후 / 채점 후에는 안 됨)
export const cancelSubmission = (assessmentId: number) => {
  const user = me();
  if (!user) return loginRequired();

  const assessment = findAssessment(assessmentId);
  if (!assessment) return fail("존재하지 않는 수행평가입니다");
  if (!isOpen(assessment.dueAt)) return fail(CLOSED_MESSAGE);

  const mine = mySubmission(assessmentId, user.userId);
  if (!mine) return fail("제출한 내역이 없습니다");
  if (mine.score !== null) return fail(GRADED_MESSAGE);

  db.submissions = db.submissions.filter((s) => s !== mine);
  return ok(null);
};

/* =========================
   Q&A (학생 질문 / 선생님 답변 / 학생 답글)
========================= */

export const getQuestions = (roomId: number) => {
  const access = accessRoom(roomId);
  if (typeof access === "string") return fail(access);

  return ok(db.questions.filter((q) => q.roomId === roomId).map((q) => toQuestion(q, access.room, access.user.userId)));
};

export const createQuestion = (roomId: number, content: string, anonymous = false) => {
  const access = accessRoom(roomId);
  if (typeof access === "string") return fail(access);

  const question: DbQuestion = {
    questionId: nextId(),
    roomId,
    authorId: access.user.userId,
    content,
    createdAt: new Date().toISOString(),
    anonymous,
    answers: [],
  };
  db.questions = [...db.questions, question];
  return ok(toQuestion(question, access.room, access.user.userId));
};

// 서버처럼 작성자 본인만 수정
export const updateQuestion = (roomId: number, questionId: number, content: string) => {
  const access = accessRoom(roomId);
  if (typeof access === "string") return fail(access);
  const question = db.questions.find((q) => q.questionId === questionId && q.roomId === roomId);
  if (!question) return fail("존재하지 않는 질문입니다");
  if (question.authorId !== access.user.userId) return fail("본인이 작성한 질문만 수정할 수 있습니다");
  question.content = content;
  return ok(toQuestion(question, access.room, access.user.userId));
};

// 서버처럼 작성자 본인 또는 그 방 선생님만 삭제 (답변도 같이 지워짐)
export const deleteQuestion = (roomId: number, questionId: number) => {
  const access = accessRoom(roomId);
  if (typeof access === "string") return fail(access);
  const question = db.questions.find((q) => q.questionId === questionId && q.roomId === roomId);
  if (!question) return fail("존재하지 않는 질문입니다");
  if (question.authorId !== access.user.userId && !access.room.teacherIds.includes(access.user.userId)) {
    return fail("본인이 작성한 질문만 삭제할 수 있습니다");
  }
  db.questions = db.questions.filter((q) => q !== question);
  return ok(null);
};

export const createAnswer = (questionId: number, content: string) => {
  const question = db.questions.find((q) => q.questionId === questionId);
  if (!question) return fail("존재하지 않는 질문입니다");

  const access = accessRoom(question.roomId);
  if (typeof access === "string") return fail(access);

  const answer = {
    answerId: nextId(),
    authorId: access.user.userId,
    content,
    createdAt: new Date().toISOString(),
  };
  question.answers = [...question.answers, answer];

  return ok<Answer>({
    answerId: answer.answerId,
    content,
    authorName: answerAuthor(answer.authorId, question, access.room, access.user.userId),
    fromTeacher: isTeacherUser(answer.authorId),
    mine: true,
    createdAt: answer.createdAt,
  });
};

// 서버처럼 답변 수정은 쓴 사람만
export const updateAnswer = (roomId: number, answerId: number, content: string) => {
  const access = accessRoom(roomId);
  if (typeof access === "string") return fail(access);
  const answer = db.questions.filter((q) => q.roomId === roomId).flatMap((q) => q.answers).find((a) => a.answerId === answerId);
  if (!answer) return fail("글을 찾을 수 없습니다");
  if (answer.authorId !== access.user.userId) return fail("본인이 작성한 글만 수정할 수 있습니다");
  answer.content = content;
  return ok({ content });
};

// 서버처럼 답변 삭제는 쓴 사람 또는 그 방 선생님
export const deleteAnswer = (roomId: number, answerId: number) => {
  const access = accessRoom(roomId);
  if (typeof access === "string") return fail(access);
  const question = db.questions.find((q) => q.roomId === roomId && q.answers.some((a) => a.answerId === answerId));
  const answer = question?.answers.find((a) => a.answerId === answerId);
  if (!question || !answer) return fail("글을 찾을 수 없습니다");
  if (answer.authorId !== access.user.userId && !access.room.teacherIds.includes(access.user.userId)) {
    return fail("본인이 작성한 글만 삭제할 수 있습니다");
  }
  question.answers = question.answers.filter((a) => a !== answer);
  return ok(null);
};

/* =========================
   점수 확인 (학생)
========================= */

export const getScores = (roomId: number) => {
  const access = accessRoom(roomId);
  if (typeof access === "string") return fail(access);

  const { user } = access;
  return ok<ScoreItem[]>(
    db.assessments
      .filter((a) => a.roomId === roomId)
      .sort((a, b) => a.dueAt.localeCompare(b.dueAt))
      .map((a) => {
        const mine = mySubmission(a.assessmentId, user.userId);
        return {
          assessmentId: a.assessmentId,
          title: a.title,
          submitted: mine !== undefined,
          score: mine?.score ?? null,
        };
      })
  );
};
