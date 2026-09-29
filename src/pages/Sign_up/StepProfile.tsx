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
  const canSubmit = form.name.trim() !== "" && form.role !== "";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    // TODO: 회원가입 API 호출
    console.log("회원가입 요청", {
      email: `${form.email}${EMAIL_DOMAIN}`,
      name: form.name,
      role: form.role,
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

      {/* 역할 선택 */}
      <div className="input-group role-group">
        <label>역할 선택</label>
        <div className="role-buttons">
          {ROLES.map((r) => (
            <button
              key={r.value}
              type="button"
              className={`role-button ${form.role === r.value ? "selected" : ""}`}
              aria-pressed={form.role === r.value}
              onClick={() => setForm({ ...form, role: r.value })}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {/* 가입 버튼 */}
      <button type="submit" className="login-button" disabled={!canSubmit}>
        Sign Up
      </button>

    </form>
  );
}

export default StepProfile;