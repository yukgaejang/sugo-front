import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import openEye from "../../assets/open_eye.png";
import closeEye from "../../assets/close_eye.png";
import type { SignupForm } from "./types";
import { sendSignupCode, resendSignupCode, verifySignup } from "../../api/auth";
import { getErrorMessage } from "../../utils/error";
import { SPACE_ERROR, hasSpace } from "../../utils/auth";
import { useBlurCheck } from "../../hooks/useBlurCheck";

type Props = {
  form: SignupForm;
  setForm: React.Dispatch<React.SetStateAction<SignupForm>>;
  onNext: () => void;
};

type TextKey = "email" | "code" | "password" | "passwordConfirm";

// 이메일 형식 (도메인 상관없이 이메일 형식이면 통과)
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const CODE_SECONDS = 180; // 인증번호 유효시간 3분

// 개인정보 처리방침 내용 (여기만 고치면 팝업 내용이 바뀜)
const POLICY_SECTIONS = [
  { title: "수집 항목", items: ["이름, 이메일 주소, 비밀번호"] },
  {
    title: "수집 목적",
    items: ["회원 식별 및 관리", "서비스 제공 및 공지사항 전달"],
  },
  { title: "보유 및 이용 기간", items: ["회원 탈퇴 시까지"] },
  {
    title: "이용약관 안내",
    items: [
      "타인의 명의를 도용하거나 불법적인 서비스 이용 금지",
      "서버 점검이나 업데이트 시 서비스가 일시 중단될 수 있음",
    ],
  },
];

function formatTime(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function StepAccount({ form, setForm, onNext }: Props) {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [showPolicy, setShowPolicy] = useState(false);

  const [codeSent, setCodeSent] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(CODE_SECONDS);

  const [confirmError, setConfirmError] = useState(false);
  const [loading, setLoading] = useState(false);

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
    // 이메일이나 인증번호를 고치면 인증을 다시 해야 함
    const resetVerified = key === "email" || key === "code";
    setForm((prev) => ({ ...prev, [key]: value, ...(resetVerified ? { verified: false } : {}) }));
  };

  // 독립된 이메일 인증번호 발송 / 재발송 API 연동
  const handleSendCode = async () => {
    if (loading) return;

    setLoading(true);
    try {
      if (!codeSent) {
        // 1. 최초 발송 요청: 신규 독립 API sendSignupCode 호출
        await sendSignupCode(form.email);
      } else {
        // 2. 재발송 요청
        await resendSignupCode(form.email);
      }

      alert("인증번호가 발송되었습니다. 이메일을 확인해 주세요!");
      setCodeSent(true);
      setSecondsLeft(CODE_SECONDS);
    } catch (error) {
      console.error("인증번호 발송 오류:", error);
      alert(getErrorMessage(error, "인증번호 발송에 실패했습니다."));
    } finally {
      setLoading(false);
    }
  };

  // 인증번호를 이미 발송했으면 발송 버튼 비활성화 (재발송은 아래 "인증번호 재발송" 버튼 사용)
  // 인증을 마친 뒤(2단계에서 돌아온 경우 포함)에도 비활성화
  // 공백 검사: 버튼은 바로 막고, 문구는 다 쓰고 다음 칸으로 넘어갔을 때 표시
  const blur = useBlurCheck<TextKey>();
  const emailSpace = hasSpace(form.email);
  const codeSpace = hasSpace(form.code);
  const passwordSpace = hasSpace(form.password);
  const confirmSpace = hasSpace(form.passwordConfirm);
  const anySpace = emailSpace || codeSpace || passwordSpace || confirmSpace;
  const showSpace = (key: TextKey) => blur.isShown(key) && hasSpace(form[key]);

  const canSendCode = EMAIL_REGEX.test(form.email) && !loading && !codeSent && !form.verified;
  const canNext =
    EMAIL_REGEX.test(form.email) &&
    form.code.trim() !== "" &&
    form.password !== "" &&
    form.passwordConfirm !== "" &&
    form.agree &&
    !anySpace &&
    !loading;

  // 다음 버튼 클릭 시 인증번호 검증 API 호출
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canNext || loading) return;

    if (form.password !== form.passwordConfirm) {
      setConfirmError(true);
      return;
    }

    // 이미 인증한 이메일 + 인증번호면 다시 검증하지 않고 넘어감 (2단계에서 돌아온 경우)
    if (form.verified) {
      onNext();
      return;
    }

    setLoading(true);
    try {
      // 인증번호 코드 검증 API 호출
      await verifySignup(form.email, form.code);
      setForm((prev) => ({ ...prev, verified: true }));
      onNext();
    } catch (error) {
      console.error("인증번호 검증 오류:", error);
      alert(getErrorMessage(error, "인증번호가 올바르지 않습니다."));
    } finally {
      setLoading(false);
    }
  };

  // 개인정보 수집 및 이용 안내 팝업
  const policyModal =
    showPolicy &&
    createPortal(
      <div className="policy-overlay" onClick={() => setShowPolicy(false)}>
        <div
          className="policy-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="policy-title"
          onClick={(e) => e.stopPropagation()}
        >
          {/* 헤더 */}
          <div className="policy-header">
            <h2 id="policy-title" className="policy-title">
              개인정보 수집 및 이용 안내
            </h2>
            <button
              type="button"
              className="policy-close"
              onClick={() => setShowPolicy(false)}
              aria-label="닫기"
            >
              <svg width="18" height="18" viewBox="0 0 28 28" fill="none">
                <path
                  d="M4 4l20 20M24 4L4 24"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          </div>

          {/* 내용 (길어지면 이 영역만 스크롤) */}
          <div className="policy-body">
            {POLICY_SECTIONS.map((section, i) => (
              <section className="policy-section" key={section.title}>
                <h3 className="policy-heading">
                  <span className="policy-num">{i + 1}</span>
                  {section.title}
                </h3>
                <ul className="policy-list">
                  {section.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </section>
            ))}

            <p className="policy-note">
              이용자는 개인정보 수집 및 이용에 대한 동의를 거부할 권리가 있으며,
              동의를 거부할 경우 회원가입이 제한될 수 있습니다.
            </p>
          </div>

          {/* 하단 확인 버튼 */}
          <div className="policy-footer">
            <button
              type="button"
              className="policy-confirm"
              onClick={() => setShowPolicy(false)}
            >
              확인
            </button>
          </div>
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
                inputMode="email"
                id="email"
                className="email-input"
                placeholder="이메일을 입력하세요"
                autoComplete="off"
                value={form.email}
                onChange={(e) => {
                  update("email", e.target.value);
                  blur.hide("email");
                  // 이메일을 고치면 발송 / 인증 상태 초기화 → 발송 버튼 다시 활성화
                  if (codeSent || form.verified) {
                    setCodeSent(false);
                    setSecondsLeft(CODE_SECONDS);
                    update("code", "");
                  }
                }}
                onBlur={() => blur.show("email")}
              />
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
          {showSpace("email") && <p className="error-message">{SPACE_ERROR}</p>}
        </div>

        {/* 인증번호 */}
        <div className="input-group code-group">
          <label htmlFor="code">인증번호</label>
          <div className="field">
            <input
              type="text"
              id="code"
              className="signup-code-input"
              placeholder="인증번호를 입력하세요"
              autoComplete="off"
              value={form.code}
              onChange={(e) => {
                update("code", e.target.value);
                blur.hide("code");
              }}
              onBlur={() => blur.show("code")}
            />
            {form.verified ? (
              <span className="timer verified">인증 완료</span>
            ) : (
              codeSent && <span className="timer">{formatTime(secondsLeft)}</span>
            )}
          </div>
          {showSpace("code") && <p className="error-message">{SPACE_ERROR}</p>}
          {codeSent && !form.verified && (
            <button
              type="button"
              className="resend-button"
              disabled={loading}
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
                blur.hide("password");
              }}
              onBlur={() => blur.show("password")}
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
          {showSpace("password") && <p className="error-message">{SPACE_ERROR}</p>}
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
                blur.hide("passwordConfirm");
              }}
              onBlur={() => blur.show("passwordConfirm")}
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
          {showSpace("passwordConfirm") ? (
            <p className="error-message">{SPACE_ERROR}</p>
          ) : (
            confirmError && (
              <p className="error-message">비밀번호가 일치하지 않습니다</p>
            )
          )}
        </div>

        {/* 개인정보 처리방침 동의 */}
        <div className="agree">
          <label className="agree-check">
            <input
              type="checkbox"
              checked={form.agree}
              onChange={(e) => setForm((prev) => ({ ...prev, agree: e.target.checked }))}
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
          {loading ? "처리 중..." : "다음"}
        </button>
      </form>
      {policyModal}
    </>
  );
}

export default StepAccount;