import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import logo from "../../assets/su-go 로고.png";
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

  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(CODE_SECONDS);

  // 인증번호 타이머
  useEffect(() => {
    if (!codeSent || secondsLeft <= 0) return;
    const t = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [codeSent, secondsLeft]);

  // 인증번호 발송 / 재발송
  const handleSendCode = () => {
    // TODO: 인증번호 발송 API 호출 (email)
    setCodeSent(true);
    setSecondsLeft(CODE_SECONDS);
  };

  const canSendCode = EMAIL_REGEX.test(email);
  const canNext = codeSent && code.trim() !== "";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canNext) return;

    // TODO: 인증번호 확인 API 호출 후 성공하면 다음 화면으로 이동
    console.log("인증번호 확인 요청", { email, code });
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
              onClick={() => navigate("/login")}
              aria-label="로그인으로 돌아가기"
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

          <form onSubmit={handleSubmit} noValidate>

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
            <button type="submit" className="login-button" disabled={!canNext}>
              다음
            </button>

          </form>
        </div>

      </div>
    </div>
  );
}

export default ResetPassword;