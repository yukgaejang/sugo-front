import { useState } from "react";
import { EMAIL_DOMAIN } from "./types";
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
  // 학번은 이 화면에서만 쓰니까 여기서 따로 관리
  const [studentId, setStudentId] = useState("");

  const isStudent = form.role === "student";

  // 선생님: 이름 + 역할이면 가입 가능 / 학생: 학번까지 필요
  const canSubmit =
    form.name.trim() !== "" &&
    form.role !== "" &&
    (!isStudent || studentId.trim() !== "");

  const selectRole = (role: Exclude<Role, "">) => {
    setForm({ ...form, role });
    // 선생님으로 바꾸면 입력해둔 학번은 지움
    if (role === "teacher") setStudentId("");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    // TODO: 회원가입 API 호출
    console.log("회원가입 요청", {
      email: `${form.email}${EMAIL_DOMAIN}`,
      name: form.name,
      role: form.role,
      ...(isStudent && { studentId }),
    });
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

      {/* 역할 선택 (학생이면 아래에 학번 칸이 붙으니 간격을 넓게) */}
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

      {/* 학번 (학생을 선택했을 때만 나타남) */}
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
      <button type="submit" className="login-button" disabled={!canSubmit}>
        Sign Up
      </button>

    </form>
  );
}

export default StepProfile;