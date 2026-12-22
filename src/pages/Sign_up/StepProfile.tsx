import { useState } from "react";
import { useNavigate } from "react-router-dom";
import type { Role, SignupForm } from "./types";
import { signup } from "../../api/auth";
import { getErrorMessage } from "../../utils/error";
import { SPACE_ERROR, hasSpace } from "../../utils/auth";

type Props = {
  form: SignupForm;
  setForm: React.Dispatch<React.SetStateAction<SignupForm>>;
};

const ROLES: { value: Exclude<Role, "">; label: string }[] = [
  { value: "TEACHER", label: "선생님" },
  { value: "STUDENT", label: "학생" },
];

function StepProfile({ form, setForm }: Props) {
  const navigate = useNavigate();
  const [studentId, setStudentId] = useState("");
  // 선생님 코드: 아직 입력 제한 없음, 서버로도 보내지 않음 (API 정해지면 handleSubmit에 추가)
  const [teacherCode, setTeacherCode] = useState("");
  const [loading, setLoading] = useState(false);

  const isStudent = form.role === "STUDENT";
  const isTeacher = form.role === "TEACHER";

  // 공백이 들어가면 입력하는 동안 바로 오류 표시 + 버튼 막기
  const nameSpace = hasSpace(form.name);
  const codeSpace = isTeacher && hasSpace(teacherCode);

  const canSubmit =
    form.name.trim() !== "" &&
    !nameSpace &&
    !codeSpace &&
    form.role !== "" &&
    (!isStudent || studentId.trim() !== "");

  const selectRole = (role: Exclude<Role, "">) => {
    setForm({ ...form, role });
    if (role === "TEACHER") setStudentId("");
    else setTeacherCode("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || loading) return;

    setLoading(true);

    try {
      // Step 3: 백엔드 최종 회원가입 API 호출
      await signup({
        email: form.email,
        password: form.password,
        name: form.name,
        role: form.role,
        ...(isStudent && studentId ? { studentNum: Number(studentId) } : {}),
      });

      // 1. 성공 팝업 띄우기
      alert("회원가입이 완료되었습니다!");
      // 2. 로그인 페이지로 이동
      navigate("/login");
    } catch (error) {
      console.error("회원가입 완료 오류:", error);
      alert(getErrorMessage(error, "회원가입 중 오류가 발생했습니다."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      {/* 이름 */}
      <div className="input-group">
        <label htmlFor="name">이름</label>
        <input
          type="text"
          id="name"
          placeholder="이름을 입력하세요"
          autoComplete="off"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
        {nameSpace && <p className="error-message">{SPACE_ERROR}</p>}
      </div>

      {/* 역할 선택 */}
      <div
        className="input-group role-group"
        style={form.role !== "" ? { marginBottom: 32 } : undefined}
      >
        <label>역할 선택</label>
        <div className="role-buttons">
          {ROLES.map((r) => (
            <button
              key={r.value}
              type="button"
              className={`role-button ${form.role === r.value ? "selected" : ""}`}
              aria-pressed={form.role === r.value}
              onClick={() => selectRole(r.value)}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* 학번 */}
      {isStudent && (
        <div className="input-group" style={{ marginBottom: 14 }}>
          <label htmlFor="studentId">학번</label>
          <input
            type="text"
            inputMode="numeric"
            id="studentId"
            placeholder="학번을 입력하세요"
            autoComplete="off"
            value={studentId}
            onChange={(e) => setStudentId(e.target.value.replace(/\D/g, ""))}
          />
        </div>
      )}

      {/* 선생님 코드 */}
      {isTeacher && (
        <div className="input-group" style={{ marginBottom: 14 }}>
          <label htmlFor="teacherCode">코드</label>
          <input
            type="text"
            id="teacherCode"
            placeholder="코드를 입력하세요"
            autoComplete="off"
            value={teacherCode}
            onChange={(e) => setTeacherCode(e.target.value)}
          />
          {codeSpace && <p className="error-message">{SPACE_ERROR}</p>}
        </div>
      )}

      {/* 가입 버튼 */}
      <button
        type="submit"
        className="login-button"
        disabled={!canSubmit || loading}
      >
        {loading ? "처리 중..." : "Sign Up"}
      </button>
    </form>
  );
}

export default StepProfile;