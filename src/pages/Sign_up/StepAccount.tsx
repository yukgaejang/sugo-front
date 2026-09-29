import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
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
  const [showPolicy, setShowPolicy] = useState(false);

  const [codeSent, setCodeSent] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(CODE_SECONDS);

  const [confirmError, setConfirmError] = useState(false);

  // 인증번호 타이머
  useEffect(() => {
    if (!codeSent || secondsLeft <= 0) return;
    const t = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [codeSent, secondsLeft]);

  // 팝업이 열려 있을 때 Esc 키로 닫기
  useEffect(() => {
    if (!showPolicy) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowPolicy(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showPolicy]);

  const update = (key: TextKey, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  // 인증번호 발송 / 재발송
  const handleSendCode = () => {
    // TODO: 인증번호 발송 API 호출 (`${form.email}${EMAIL_DOMAIN}`)
    setCodeSent(true);
    setSecondsLeft(CODE_SECONDS);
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

    // TODO: 인증번호 확인 API 호출 후 성공하면 다음 단계로
    onNext();
  };

  // 개인정보 수집 및 이용 안내 팝업
  const policyModal =
    showPolicy &&
    createPortal(
      <div className="modal-overlay" onClick={() => setShowPolicy(false)}>
        <div
          className="modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="policy-title"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="modal-close"
            onClick={() => setShowPolicy(false)}
            aria-label="닫기"
          >
            <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
              <path
                d="M4 4l20 20M24 4L4 24"
                stroke="#000"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </button>

          <h2 id="policy-title" className="modal-title">
            개인정보 수집 및 이용 안내
          </h2>

          <div className="modal-section">
            <h3>1. 수집 항목</h3>
            <p>이름, 이메일 주소, 비밀번호</p>
          </div>

          <div className="modal-section">
            <h3>2. 수집 목적</h3>
            <ul>
              <li>회원 식별 및 관리</li>
              <li>서비스 제공 및 공지사항 전달</li>
            </ul>
          </div>

          <div className="modal-section">
            <h3>3. 보유 및 이용 기간</h3>
            <ul>
              <li>회원 탈퇴 시까지</li>
            </ul>
          </div>

          <div className="modal-section">
            <h3>4. 이용약관 안내</h3>
            <ul>
              <li>타인의 명의를 도용하거나 불법적인 서비스 이용 금지</li>
              <li>서버 점검이나 업데이트 시 서비스가 일시 중단될 수 있음</li>
            </ul>
          </div>

          <p className="modal-note">
            ※ 이용자는 개인정보 수집 및 이용에 대한 동의를 거부할 권리가
            있으며, 동의를 거부할 경우 회원가입이 제한될 수 있습니다.
          </p>
        </div>
      </div>,
      document.body
    );

  return (
    <>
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
            onChange={(e) => update("code", e.target.value)}
          />
          {codeSent && (
            <span className="timer">{formatTime(secondsLeft)}</span>
          )}
        </div>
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
        <button
          type="button"
          className="agree-link"
          onClick={() => setShowPolicy(true)}
        >
          개인정보 처리방침
        </button>
        <span className="agree-suffix">에 동의합니다</span>
      </div>

      {/* 다음 버튼 */}
      <button type="submit" className="login-button" disabled={!canNext}>
        다음
      </button>

    </form>
    {policyModal}
    </>
  );
}

export default StepAccount;