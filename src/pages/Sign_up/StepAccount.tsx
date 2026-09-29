import { useEffect, useState } from "react";
import openEye from "../../assets/open_eye.png";
import closeEye from "../../assets/close_eye.png";
import { EMAIL_DOMAIN } from "./types";
import type { SignupForm } from "./types";

type Props = {
  form: SignupForm;
  setForm: React.Dispatch<React.SetStateAction<SignupForm>>;
  onNext: () => void;
};

type TextKey = "email" | "code" | "password" | "passwordConfirm";

const CODE_SECONDS = 180; // 인증번호 유효시간 3분

function formatTime(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function StepAccount({ form, setForm, onNext }: Props) {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [agree, setAgree] = useState(false);

  const [codeSent, setCodeSent] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(CODE_SECONDS);

  const [confirmError, setConfirmError] = useState(false);
  const [codeError, setCodeError] = useState(false); // 인증번호 오류 상태 추가

  // 인증번호 타이머
  useEffect(() => {
    if (!codeSent || secondsLeft <= 0) return;
    const t = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [codeSent, secondsLeft]);

  const update = (key: TextKey, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  // 인증번호 발송 / 재발송
  const handleSendCode = () => {
    // TODO: 인증번호 발송 API 호출 (`${form.email}${EMAIL_DOMAIN}`)
    setCodeSent(true);
    setSecondsLeft(CODE_SECONDS);
    setCodeError(false); // 재발송 시 에러 리셋
  };

  const canSendCode = form.email.trim() !== "";
  const canNext =
    form.email.trim() !== "" &&
    form.code.trim() !== "" &&
    form.password !== "" &&
    form.passwordConfirm !== "" &&
    agree;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canNext) return;

    if (form.password !== form.passwordConfirm) {
      setConfirmError(true);
      return;
    }

    // TODO: 서버 인증번호 확인 API 연동
    // 백엔드 연동 전 테스트용 조건문 (필요 시 수정/삭제)
    const isCodeValid = form.code === "123456"; // 예시 인증번호

    if (!isCodeValid) {
      setCodeError(true);
      return;
    }

    onNext();
  };

  return (
    <form onSubmit={handleSubmit} noValidate>

      {/* 이메일 + 인증번호 발송 */}
      <div className="input-group">
        <label htmlFor="email">이메일</label>
        <div className="input-row">
          <div className="field">
            <input
              type="text"
              id="email"
              className="email-input"
              placeholder="이메일을 입력하세요"
              autoComplete="off"
              value={form.email}
              onChange={(e) =>
                update("email", e.target.value.replace(/[@\s]/g, ""))
              }
            />
            <span className="email-domain">{EMAIL_DOMAIN}</span>
          </div>
          <button
            type="button"
            className="side-button"
            disabled={!canSendCode}
            onClick={handleSendCode}
          >
            인증번호 발송
          </button>
        </div>
      </div>

      {/* 인증번호 */}
      <div className="input-group code-group">
        <label htmlFor="code">인증번호</label>
        <div className="field">
          <input
            type="text"
            id="code"
            className="code-input"
            placeholder="인증번호를 입력하세요"
            autoComplete="off"
            value={form.code}
            onChange={(e) => {
              update("code", e.target.value);
              setCodeError(false); // 입력 변경 시 에러 초기화
            }}
          />
          {codeSent && (
            <span className="timer">{formatTime(secondsLeft)}</span>
          )}
        </div>
        {codeError && (
          <p className="error-message">인증번호가 틀렸습니다</p>
        )}
        {codeSent && (
          <button
            type="button"
            className="resend-button"
            onClick={handleSendCode}
          >
            인증번호 재발송
          </button>
        )}
      </div>

      {/* 비밀번호 */}
      <div className="input-group">
        <label htmlFor="password">비밀번호</label>
        <div className="password-wrap">
          <input
            type={showPassword ? "text" : "password"}
            id="password"
            placeholder="비밀번호를 입력하세요"
            value={form.password}
            onChange={(e) => {
              update("password", e.target.value);
              setConfirmError(false);
            }}
          />
          {form.password.length > 0 && (
            <button
              type="button"
              className="eye-button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? "비밀번호 숨기기" : "비밀번호 보기"}
            >
              <img src={showPassword ? openEye : closeEye} alt="" />
            </button>
          )}
        </div>
      </div>

      {/* 비밀번호 확인 */}
      <div className="input-group last">
        <label htmlFor="passwordConfirm">비밀번호 확인</label>
        <div className="password-wrap">
          <input
            type={showConfirm ? "text" : "password"}
            id="passwordConfirm"
            placeholder="비밀번호를 다시 입력해주세요"
            value={form.passwordConfirm}
            onChange={(e) => {
              update("passwordConfirm", e.target.value);
              setConfirmError(false);
            }}
          />
          {form.passwordConfirm.length > 0 && (
            <button
              type="button"
              className="eye-button"
              onClick={() => setShowConfirm(!showConfirm)}
              aria-label={showConfirm ? "비밀번호 숨기기" : "비밀번호 보기"}
            >
              <img src={showConfirm ? openEye : closeEye} alt="" />
            </button>
          )}
        </div>
        {confirmError && (
          <p className="error-message">비밀번호가 일치하지 않습니다</p>
        )}
      </div>

      {/* 개인정보 처리방침 동의 */}
      <div className="agree">
        <label className="agree-check">
          <input
            type="checkbox"
            checked={agree}
            onChange={(e) => setAgree(e.target.checked)}
          />
          <span className="agree-box" />
        </label>
        <button type="button" className="agree-link">
          개인정보 처리방침
        </button>
        <span className="agree-suffix">에 동의합니다</span>
      </div>

      {/* 다음 버튼 */}
      <button type="submit" className="login-button" disabled={!canNext}>
        다음
      </button>

    </form>
  );
}

export default StepAccount;