import { useState } from "react";
import { useNavigate } from "react-router-dom";
import type { Role, SignupForm } from "./types";

type Props = {
  form: SignupForm;
  setForm: React.Dispatch<React.SetStateAction<SignupForm>>;
};

const ROLES: { value: Exclude<Role, "">; label: string }[] = [
  { value: "teacher", label: "선생님" },
  { value: "student", label: "학생" },
];

function StepProfile({ form, setForm }: Props) {
  const navigate = useNavigate();
  const [studentId, setStudentId] = useState("");
  const [loading, setLoading] = useState(false);

  const isStudent = form.role === "student";

  const canSubmit =
    form.name.trim() !== "" &&
    form.role !== "" &&
    (!isStudent || studentId.trim() !== "");

  const selectRole = (role: Exclude<Role, "">) => {
    setForm({ ...form, role });
    if (role === "teacher") setStudentId("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || loading) return;

    setLoading(true);

    try {
      // TODO: 실제 회원가입 API 호출
      console.log("회원가입 요청", {
        email: form.email,
        name: form.name,
        role: form.role,
        ...(isStudent && { studentId }),
      });

      // 1. 성공 팝업 띄우기
      alert("회원가입이 완료되었습니다!");
      // 2. 로그인 페이지로 이동
      navigate("/login");
    } catch {
      alert("회원가입 중 오류가 발생했습니다.");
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
      </div>

      {/* 역할 선택 */}
      <div
        className="input-group role-group"
        style={isStudent ? { marginBottom: 32 } : undefined}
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