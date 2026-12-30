import { useDeferredValue, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import Header from "../../components/layout/Header";
import PageStatus from "../../components/common/PageStatus";
import {
  createAssessment,
  getAssessment,
  getTeacherRooms,
  updateAssessment,
  type TeacherAssessment,
  type TeacherRoom,
} from "../../api/teacher";
import { CAN_SUBMIT_FILE, DEFAULT_SUBMISSION_TYPES, SUBMISSION_METHODS, type SubmissionMethod } from "../../api/room";
import { useApi } from "../../hooks/useApi";
import { fromDateTimeInput, toDateTimeInput, todayKey } from "../../utils/date";
import { getErrorMessage } from "../../utils/error";
import Markdown from "../../components/common/LazyMarkdown";
import MarkdownHelp from "./MarkdownHelp";
import DueDatePicker from "./DueDatePicker";
import "../Teacher_room/teacherRoom.css";
import "../Teacher_room/teacherPage.css";
import "./assessmentForm.css";

const MAX_CONTENT_LENGTH = 10000; // 서버 수행평가 내용 글자 수 제한
const COUNT_SHOW_FROM = 9000; // 이만큼 쓰면 글자 수를 보여줌

// 내용 아래 글자 수 안내
// - 넘침: 제한이 생기기 전(백엔드 PR #32)에 등록한 긴 내용을 수정할 때 (maxLength는 이미 있는 글자를 자르지 않음)
const contentCountText = (length: number) => {
  const count = `${length.toLocaleString()} / ${MAX_CONTENT_LENGTH.toLocaleString()}자`;
  const over = length - MAX_CONTENT_LENGTH;
  if (over > 0) return `${count} · ${over.toLocaleString()}자를 줄여주세요`;
  if (over === 0) return `최대 ${MAX_CONTENT_LENGTH.toLocaleString()}자까지 쓸 수 있어요`;
  return count;
};

// 수행평가 등록: /teacher/room/:id/assessments/new
// 수행평가 수정: /teacher/assessments/:assessmentId/edit
function AssessmentFormPage() {
  const params = useParams();
  const isEdit = params.assessmentId !== undefined;
  const roomIdParam = Number(params.id);
  const assessmentId = Number(params.assessmentId);

  // 이 화면을 연 방 (+ 수정이면 기존 내용)
  // - 대상 반은 따로 고르지 않음: 방을 만들 때 학년 / 반을 정했으니, 등록하면 이 방에만 올라감
  const { data, error, reload } = useApi(async () => {
    const [roomRes, assessmentRes] = await Promise.all([
      getTeacherRooms(),
      isEdit ? getAssessment(assessmentId) : Promise.resolve(null),
    ]);
    const original = assessmentRes?.data ?? null;
    const roomId = original?.roomId ?? roomIdParam;
    const room = roomRes.data.find((r) => r.roomId === roomId);
    if (!room) throw new Error("담당하지 않는 방입니다");
    return { room, original };
  }, [isEdit, assessmentId, roomIdParam]);

  return (
    <div className="student-page">
      <Header homePath="/teacher" />
      {data ? (
        // 불러온 값으로 폼을 처음 채우기 위해 key로 다시 만듦
        <AssessmentFormBody
          key={`${data.room.roomId}-${data.original?.assessmentId ?? "new"}`}
          room={data.room}
          original={data.original}
        />
      ) : (
        <PageStatus error={error} onRetry={reload} homePath="/teacher" />
      )}
    </div>
  );
}

// 제출 방식: 링크 / 파일 / 수기 중 여러 개 (학생 제출 화면도 이에 맞춰 칸을 보여 줌, 학생은 그중 하나로 냄)
const METHOD_LABEL: Record<SubmissionMethod, string> = { LINK: "링크", FILE: "파일", PAPER: "수기" };
const ONLY_HINT: Record<SubmissionMethod, string> = {
  LINK: "Google Docs, Notion 등 링크로만 받아요",
  FILE: "PDF, 한글, 이미지 등 파일로만 받아요",
  PAPER: "종이로 받아요. 학생은 [제출했어요]만 눌러요",
};
// 파일 제출이 꺼진 환경(실제 서버에서 파일 저장소 준비 전, client.ts의 FILE_UPLOAD)에서는 학생이 파일을 낼 수 없음
// → 안 고른 [파일]은 막고, 예전에 파일로 저장된 수행평가면 실제로 받을 수 있는 방식으로 안내
const submitTypeHint = (types: SubmissionMethod[]) => {
  const usable = CAN_SUBMIT_FILE ? types : types.filter((t) => t !== "FILE");
  if (usable.length === 0) return "지금은 파일 제출이 꺼져 있어서 학생이 낼 수 없어요. 다른 방식도 골라 주세요";
  const names = usable.map((t) => METHOD_LABEL[t]).join("·");
  if (usable.length < types.length) return `지금은 파일 제출이 꺼져 있어서 ${names}${usable.length > 1 ? " 중 하나" : ""}로만 받아요`;
  return usable.length === 1 ? ONLY_HINT[usable[0]] : `${names} 중 하나로 받아요`;
};
const sameTypes = (a: SubmissionMethod[], b: SubmissionMethod[]) => a.join() === b.join(); // 둘 다 화면 순서

type BodyProps = {
  room: TeacherRoom; // 이 화면을 연 방 (여기에 등록, 등록 후 돌아갈 방)
  original: TeacherAssessment | null; // 수정이면 기존 수행평가
};

function AssessmentFormBody({ room, original }: BodyProps) {
  const navigate = useNavigate();
  const isEdit = original !== null;

  // 폼 입력값 (수정이면 기존 값으로, 등록이면 방의 과목으로 시작)
  const [subject, setSubject] = useState(original?.subject ?? room.subject);
  const [title, setTitle] = useState(original?.title ?? "");
  const [dueAt, setDueAt] = useState(original ? toDateTimeInput(original.dueAt) : ""); // "YYYY-MM-DDTHH:mm"
  const [description, setDescription] = useState(original?.description ?? "");
  const [submitTypes, setSubmitTypes] = useState<SubmissionMethod[]>(original?.submissionTypes ?? DEFAULT_SUBMISSION_TYPES);
  const typeChangedAfterSubmit =
    original !== null && original.submittedCount > 0 && !sameTypes(submitTypes, original.submissionTypes);
  // 누르면 켜고 끔 (하나는 꼭 남김), 순서는 화면 순서대로
  const toggleType = (m: SubmissionMethod) =>
    setSubmitTypes((prev) =>
      prev.includes(m) ? (prev.length > 1 ? prev.filter((t) => t !== m) : prev) : SUBMISSION_METHODS.filter((t) => t === m || prev.includes(t))
    );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const showCount = description.length >= COUNT_SHOW_FROM;
  // 미리보기는 한 박자 늦게 그려도 되니, 글이 길어도 입력이 버벅이지 않게 미룸
  const previewText = useDeferredValue(description);

  const canSubmit =
    subject.trim() !== "" &&
    title.trim() !== "" &&
    dueAt !== "" &&
    description.trim() !== "";

  // 방 화면에서 들어왔으면 뒤로가기(히스토리 중복 방지), 주소로 바로 들어왔으면 방 화면으로
  const goBackToRoom = () => {
    const historyIndex = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (historyIndex > 0) navigate(-1);
    else navigate(`/teacher/room/${room.roomId}`, { replace: true });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || saving) return;

    const dueIso = fromDateTimeInput(dueAt);
    if (!isEdit && new Date(dueIso).getTime() <= Date.now()) {
      setError("마감일시는 지금 이후로 설정하세요");
      return;
    }

    const body = {
      subject: subject.trim(),
      title: title.trim(),
      description: description.trim(),
      dueAt: dueIso,
      submissionTypes: submitTypes,
    };

    setSaving(true);
    setError("");
    try {
      if (original) await updateAssessment(original.assessmentId, body);
      else await createAssessment([room.roomId], body);
      goBackToRoom();
    } catch (err) {
      setError(getErrorMessage(err, isEdit ? "수정하지 못했습니다" : "등록하지 못했습니다"));
      setSaving(false);
    }
  };

  return (
    <main className="room-page teacher-page assessment-form-page fit-screen">
      <div className="room-title">
        <h1>{isEdit ? "수행평가 수정" : "수행평가 등록"}</h1>
        <p>
          {room.title} 수행평가 {isEdit ? "수정" : "등록"}
        </p>
      </div>

      <form className="card assessment-form" onSubmit={handleSubmit} noValidate>
        {/* 왼쪽: 기본 정보 */}
        <div className="form-left">
          <label className="form-field">
            <span className="form-label">과목명</span>
            <input
              type="text"
              placeholder="과목명을 입력하세요"
              maxLength={20}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            />
          </label>

          <label className="form-field">
            <span className="form-label">수행평가 제목</span>
            <input
              type="text"
              placeholder="수행평가 제목을 입력하세요"
              maxLength={50}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>

          <div className="form-field">
            <span className="form-label">마감일시</span>
            {/* 브라우저 기본 날짜 창 대신 우리 색 달력 + 시간 선택 (DueDatePicker.tsx) */}
            <DueDatePicker
              value={dueAt}
              onChange={setDueAt}
              minDate={isEdit ? undefined : todayKey()}
              placeholder="마감일시를 입력하세요"
            />
          </div>

          <div className="form-field">
            <span className="form-label" id="submit-type-label">
              제출 방식 <span className="submit-type-multi">여러 개 고를 수 있어요</span>
            </span>
            <div className="submit-types" role="group" aria-labelledby="submit-type-label">
              {SUBMISSION_METHODS.map((m) => {
                const on = submitTypes.includes(m);
                return (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={on}
                    className={`submit-type ${on ? "selected" : ""}`}
                    onClick={() => toggleType(m)}
                    disabled={m === "FILE" && !CAN_SUBMIT_FILE && !on}
                  >
                    {METHOD_LABEL[m]}
                  </button>
                );
              })}
            </div>
            <p className="submit-type-hint">
              {submitTypeHint(submitTypes)}
              {/* 이미 낸 제출물은 바뀐 방식과 상관없이 그대로 남음 (다시 낼 때부터 바뀐 방식으로) */}
              {typeChangedAfterSubmit && ` · 이미 낸 ${original.submittedCount}명의 제출물은 그대로예요`}
            </p>
          </div>
        </div>

        {/* 오른쪽: 내용 + 등록 버튼 */}
        <div className="form-right">
          {/* 내용: 마크다운으로 작성 (오른쪽 위 "마크다운 사용법"에서 쓰는 법 / 학생 화면에 보이는 모양 안내) */}
          <div className="form-field form-content">
            <div className="content-head">
              <label htmlFor="assessment-content" className="form-label">
                내용
              </label>
              <MarkdownHelp />
            </div>

            <textarea
              id="assessment-content"
              placeholder="내용을 입력하세요"
              value={description}
              maxLength={MAX_CONTENT_LENGTH}
              onChange={(e) => setDescription(e.target.value)}
              aria-describedby={showCount ? "assessment-content-count" : undefined}
            />
            {/* 거의 다 찼을 때만 글자 수 안내 (평소엔 숨김)
                스크린리더에는 입력칸 설명으로만 연결해서 한 글자마다 읽히지 않게 함 */}
            {showCount && (
              <p
                id="assessment-content-count"
                className={description.length >= MAX_CONTENT_LENGTH ? "content-count full" : "content-count"}
              >
                {contentCountText(description.length)}
              </p>
            )}
            {/* 미리보기: 쓰는 대로 학생 화면에 보일 모양 (마크다운이 잘 적용됐는지 바로 확인)
                화면 낭독기가 입력한 내용을 한 번 더 읽지 않게 숨김 (내용은 입력칸에서 이미 읽힘) */}
            <section className="content-preview" aria-hidden="true">
              <p className="content-preview-title">미리보기 · 학생 화면에 이렇게 보여요</p>
              <div className="content-preview-body">
                {previewText.trim() ? (
                  <Markdown>{previewText}</Markdown>
                ) : (
                  <p className="content-preview-empty">내용을 쓰면 여기에 바로 보여요</p>
                )}
              </div>
            </section>
            {/* 다 찼을 때만 스크린리더가 한 번 읽어 줌 (화면엔 안 보임, 미리 놓아 둬야 읽힘) */}
            <p className="sr-only" role="status">
              {description.length === MAX_CONTENT_LENGTH ? contentCountText(MAX_CONTENT_LENGTH) : ""}
            </p>
          </div>

          {error && <p className="inline-error">{error}</p>}

          <button type="submit" className="form-submit" disabled={!canSubmit || saving}>
            {saving ? "저장 중..." : isEdit ? "수정하기" : "등록하기"}
          </button>
        </div>
      </form>
    </main>
  );
}

export default AssessmentFormPage;
