import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import logo from "../../assets/su-go 로고.png";
import openEye from "../../assets/open_eye.png";
import closeEye from "../../assets/close_eye.png";
import "../login/login.css";
import "../Sign_up/signup.css";
import "./reset.css";

const EMAIL_REGEX = /^[^\s@]+@gsm\.hs\.kr$/;
const CODE_SECONDS = 180; // 인증번호 유효시간 3분

function formatTime(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

function ResetPassword() {
  const navigate = useNavigate();

  // 1단계: 이메일 인증 / 2단계: 새 비밀번호 설정
  const [step, setStep] = useState(1);

  // 1단계
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(CODE_SECONDS);

  // 2단계
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [confirmError, setConfirmError] = useState(false);

  // 인증번호 타이머 (1단계에서만 동작)
  useEffect(() => {
    if (step !== 1 || !codeSent || secondsLeft <= 0) return;
    const t = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [step, codeSent, secondsLeft]);

  // 인증번호 발송 / 재발송
  const handleSendCode = () => {
    // TODO: 인증번호 발송 API 호출 (email)
    setCodeSent(true);
    setSecondsLeft(CODE_SECONDS);
  };

  const canSendCode = EMAIL_REGEX.test(email);
  const canNext = codeSent && code.trim() !== "";
  const canReset = newPassword !== "" && confirmPassword !== "";

  // 1단계 "다음": 인증번호가 맞으면 2단계로
  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canNext) return;

    // TODO: 인증번호 확인 API 호출 → 성공하면 2단계로, 실패하면 오류 표시
    setStep(2);
  };

  // 2단계 "완료": 비밀번호 재설정
  const handleReset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canReset) return;

    if (newPassword !== confirmPassword) {
      setConfirmError(true);
      return;
    }

    // TODO: 비밀번호 재설정 API 호출 ({ email, code, newPassword })
    navigate("/login");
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
                      type="email"
                      id="email"
                      placeholder="이메일을 입력하세요"
                      autoComplete="off"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value.replace(/\s/g, ""));
                        // 이메일을 고치면 발송 상태 초기화
                        if (codeSent) {
                          setCodeSent(false);
                          setCode("");
                        }
                      }}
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
              </div>

              {/* 인증번호 (타이머 / 재발송) */}
              <div className="input-group code-group last">
                <label htmlFor="code">인증번호</label>
                <div className="field">
                  <input
                    type="text"
                    id="code"
                    className="code-input"
                    placeholder="인증번호를 입력하세요"
                    autoComplete="off"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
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

              {/* 다음 버튼 */}
              <button
                type="submit"
                className="login-button"
                disabled={!canNext}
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
                      setConfirmError(false);
                    }}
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
                      setConfirmError(false);
                    }}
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
                {confirmError && (
                  <p className="error-message">비밀번호가 일치하지 않습니다</p>
                )}
              </div>

              {/* 완료 버튼 */}
              <button
                type="submit"
                className="login-button"
                disabled={!canReset}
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