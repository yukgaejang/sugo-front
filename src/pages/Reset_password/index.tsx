import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import logo from "../../assets/su-go 로고.png";
import openEye from "../../assets/open_eye.png";
import closeEye from "../../assets/close_eye.png";
import {
  requestPasswordReset,
  verifyPasswordCode,
  resetPassword,
} from "../../api/auth";
import "../login/login.css";
import "../Sign_up/signup.css";
import "./reset.css";
import { SPACE_ERROR, hasSpace } from "../../utils/auth";
import { useBlurCheck } from "../../hooks/useBlurCheck";

// 이메일 형식 (도메인 상관없이 이메일 형식이면 통과)
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CODE_SECONDS = 180; // 서버가 유효시간을 안 줬을 때 쓰는 기본값
const CODE_LENGTH = 6; // 인증번호 6자리
const NETWORK_ERROR = "서버에 연결할 수 없습니다";
const DEFAULT_ERROR = "요청에 실패했습니다";

function formatTime(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

// catch로 넘어온 에러에서 화면에 보여줄 문구를 뽑아냄
const errorMessage = (e: unknown) => {
  // fetch가 서버에 닿지 못하면 TypeError ("Failed to fetch")
  if (e instanceof TypeError) return NETWORK_ERROR;
  // request()가 던진 서버 메시지 ("계정이 없습니다" 등)
  if (e instanceof Error && e.message) return e.message;
  return DEFAULT_ERROR;
};

function ResetPassword() {
  const navigate = useNavigate();

  // 1단계: 이메일 인증 / 2단계: 새 비밀번호 설정
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false); // 서버 요청 중

  // 1단계
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(CODE_SECONDS);
  const [emailError, setEmailError] = useState("");
  const [codeError, setCodeError] = useState("");

  // 2단계
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [resetError, setResetError] = useState("");

  // 인증번호 타이머 (1단계에서만 동작)
  useEffect(() => {
    if (step !== 1 || !codeSent || secondsLeft <= 0) return;
    const t = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [step, codeSent, secondsLeft]);

  // 공백 검사: 버튼은 바로 막고, 문구는 다 쓰고 다음 칸으로 넘어갔을 때 표시
  const blur = useBlurCheck<"email" | "newPassword" | "confirmPassword">();
  const emailSpace = hasSpace(email);
  const newSpace = hasSpace(newPassword);
  const confirmSpace = hasSpace(confirmPassword);

  const canSendCode = EMAIL_REGEX.test(email);
  const canNext = codeSent && code.length === CODE_LENGTH;
  const canReset =
    newPassword !== "" && confirmPassword !== "" && !newSpace && !confirmSpace;

  // 인증번호 발송 / 재발송  →  POST /api/auth/password/request
  // 실패(계정 없음 등)하면 api의 request()가 서버 메시지를 담아 throw 함
  const handleSendCode = async () => {
    if (loading) return;
    setLoading(true);
    setEmailError("");
    try {
      const result = await requestPasswordReset(email);

      setCodeSent(true);
      setCode("");
      setCodeError("");
      // 서버가 알려준 유효시간(초)으로 타이머 시작
      setSecondsLeft(result.data?.expiresInSeconds ?? CODE_SECONDS);
    } catch (e) {
      setEmailError(errorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  // 1단계 "다음": 인증번호 확인  →  POST /api/auth/password/verify
  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canNext || loading) return;
    setLoading(true);
    setCodeError("");
    try {
      await verifyPasswordCode(email, code);
      setStep(2);
    } catch (err) {
      setCodeError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  // 2단계 "완료": 비밀번호 변경  →  PUT /api/auth/password/reset
  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canReset || loading) return;

    if (newPassword !== confirmPassword) {
      setResetError("비밀번호가 일치하지 않습니다");
      return;
    }

    setLoading(true);
    setResetError("");
    try {
      await resetPassword(email, newPassword);
      // 변경 완료: 로그인 화면으로
      navigate("/login");
    } catch (err) {
      setResetError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  // 뒤로가기: 2단계면 1단계로, 1단계면 로그인으로
  const handleBack = () => {
    if (step === 2) setStep(1);
    else navigate("/login");
  };

  return (
    <div className="page signup-page">
      <div className="login-wrapper">

        {/* 로고 */}
        <img src={logo} alt="SU-GO 로고" />

        {/* 카드 */}
        <div className="login-box signup-box reset-box">

          {/* 뒤로가기 + 제목 */}
          <div className="signup-header">
            <button
              type="button"
              className="back-button"
              onClick={handleBack}
              aria-label="이전으로 돌아가기"
            >
              <svg width="14" height="24" viewBox="0 0 14 24" fill="none">
                <path
                  d="M12 2L2 12l10 10"
                  stroke="#FFCE01"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
            <h1 className="login-title">Reset Password</h1>
          </div>

          {step === 1 ? (
            /* ---------- 1단계: 이메일 인증 ---------- */
            <form onSubmit={handleVerify} noValidate>

              {/* 이메일 + 인증번호 발송 */}
              <div className="input-group">
                <label htmlFor="email">이메일</label>
                <div className="input-row">
                  <div className="field">
                    <input
                      type="text"
                      inputMode="email"
                      id="email"
                      placeholder="이메일을 입력하세요"
                      autoComplete="off"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setEmailError("");
                        blur.hide("email");
                        // 이메일을 고치면 발송 상태 초기화
                        if (codeSent) {
                          setCodeSent(false);
                          setCode("");
                          setCodeError("");
                        }
                      }}
                      onBlur={() => blur.show("email")}
                    />
                  </div>
                  <button
                    type="button"
                    className="side-button"
                    disabled={!canSendCode || loading || codeSent}
                    onClick={handleSendCode}
                  >
                    인증번호 발송
                  </button>
                </div>
                {((blur.isShown("email") && emailSpace) || emailError) && (
                  <p className="error-message">
                    {blur.isShown("email") && emailSpace ? SPACE_ERROR : emailError}
                  </p>
                )}
              </div>

              {/* 인증번호 (타이머 / 재발송) */}
              <div className="input-group code-group last">
                <label htmlFor="code">인증번호</label>
                <div className="field">
                  <input
                    type="text"
                    inputMode="numeric"
                    id="code"
                    className="code-input"
                    placeholder="인증번호를 입력하세요"
                    autoComplete="off"
                    value={code}
                    onChange={(e) => {
                      setCode(
                        e.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH)
                      );
                      setCodeError("");
                    }}
                  />
                  {codeSent && (
                    <span className="timer">{formatTime(secondsLeft)}</span>
                  )}
                </div>
                {codeError && (
                  <p className="error-message">{codeError}</p>
                )}
                {codeSent && (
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

              {/* 다음 버튼 */}
              <button
                type="submit"
                className="login-button"
                disabled={!canNext || loading}
              >
                다음
              </button>

            </form>
          ) : (
            /* ---------- 2단계: 새 비밀번호 설정 ---------- */
            <form onSubmit={handleReset} noValidate>

              {/* 새 비밀번호 */}
              <div className="input-group">
                <label htmlFor="newPassword">새 비밀번호 입력</label>
                <div className="password-wrap">
                  <input
                    type={showNew ? "text" : "password"}
                    id="newPassword"
                    placeholder="새 비밀번호를 입력하세요"
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      setResetError("");
                      blur.hide("newPassword");
                    }}
                    onBlur={() => blur.show("newPassword")}
                  />
                  {newPassword.length > 0 && (
                    <button
                      type="button"
                      className="eye-button"
                      onClick={() => setShowNew(!showNew)}
                      aria-label={showNew ? "비밀번호 숨기기" : "비밀번호 보기"}
                    >
                      <img src={showNew ? openEye : closeEye} alt="" />
                    </button>
                  )}
                </div>
                {blur.isShown("newPassword") && newSpace && <p className="error-message">{SPACE_ERROR}</p>}
              </div>

              {/* 비밀번호 확인 */}
              <div className="input-group last">
                <label htmlFor="confirmPassword">비밀번호 확인</label>
                <div className="password-wrap">
                  <input
                    type={showConfirm ? "text" : "password"}
                    id="confirmPassword"
                    placeholder="비밀번호를 다시 입력해주세요"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      setResetError("");
                      blur.hide("confirmPassword");
                    }}
                    onBlur={() => blur.show("confirmPassword")}
                  />
                  {confirmPassword.length > 0 && (
                    <button
                      type="button"
                      className="eye-button"
                      onClick={() => setShowConfirm(!showConfirm)}
                      aria-label={
                        showConfirm ? "비밀번호 숨기기" : "비밀번호 보기"
                      }
                    >
                      <img src={showConfirm ? openEye : closeEye} alt="" />
                    </button>
                  )}
                </div>
                {((blur.isShown("confirmPassword") && confirmSpace) || resetError) && (
                  <p className="error-message">
                    {blur.isShown("confirmPassword") && confirmSpace ? SPACE_ERROR : resetError}
                  </p>
                )}
              </div>

              {/* 완료 버튼 */}
              <button
                type="submit"
                className="login-button"
                disabled={!canReset || loading}
              >
                완료
              </button>

            </form>
          )}
        </div>

      </div>
    </div>
  );
}

export default ResetPassword;