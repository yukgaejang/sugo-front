import { Link } from "react-router-dom";
import { useState } from "react";
import logo from "../../assets/su-go 로고.png";
import openEye from "../../assets/open_eye.png";
import closeEye from "../../assets/close_eye.png";
import "./login.css";

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [emailError, setEmailError] = useState(false);
  const [passwordError, setPasswordError] = useState(false);
  const [emailErrorMessage, setEmailErrorMessage] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // 이메일 형식 검사 (도메인 상관없이 이메일 형식이면 통과)
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    // 이메일이 비어 있거나 형식이 잘못된 경우
    if (!emailRegex.test(email)) {
      setEmailError(true);
      setEmailErrorMessage("이메일이 올바르지 않습니다");
      setPasswordError(false);
      return;
    }

    // 이메일이 정상인 경우
    setEmailError(false);

    // 테스트용 계정
    const registeredEmail = "s25060@gsm.hs.kr";
    const correctPassword = "yebin081!";

    // 존재하지 않는 계정
    if (email !== registeredEmail) {
      setEmailError(true);
      setEmailErrorMessage("존재하지 않는 계정입니다");
      setPasswordError(false);
      return;
    }

    // 비밀번호가 틀린 경우
    if (password !== correctPassword) {
      setPasswordError(true);
      return;
    }

    // 로그인 성공
    setPasswordError(false);

    console.log("로그인 성공!");
  };

  return (
    <div className="page">
      <div className="login-wrapper">

        {/* 로고 */}
        <img
          src={logo}
          alt="SU-GO 로고"
        />

        {/* 로그인 카드 */}
        <div className="login-box">

          {/* LOGIN 제목 */}
          <h1 className="login-title">
            LOGIN
          </h1>

          <form
            onSubmit={handleSubmit}
            noValidate
          >

            {/* 이메일 */}
            <div className="input-group">
              <label htmlFor="email">
                이메일
              </label>

              <input
                type="email"
                id="email"
                placeholder="이메일을 입력하세요"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setEmailError(false);
                }}
              />

              {emailError && (
                <p className="error-message">
                  {emailErrorMessage}
                </p>
              )}
            </div>

            {/* 비밀번호 */}
            <div className="input-group">
              <label htmlFor="password">
                비밀번호
              </label>

              <div className="password-wrap">
                <input
                  type={showPassword ? "text" : "password"}
                  id="password"
                  placeholder="비밀번호를 입력하세요"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setPasswordError(false);
                  }}
                />

                {password.length > 0 && (
                  <button
                    type="button"
                    className="eye-button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "비밀번호 숨기기" : "비밀번호 보기"}
                  >
                    <img
                      src={showPassword ? openEye : closeEye}
                      alt=""
                    />
                  </button>
                )}
              </div>

              {passwordError && (
                <p className="error-message">
                  비밀번호가 올바르지 않습니다
                </p>
              )}
            </div>

            {/* 로그인 버튼 */}
            <button
              type="submit"
              className="login-button"
            >
              LOGIN
            </button>

          </form>

          {/* 회원가입 / 비밀번호 찾기 */}
          <div className="bottom-menu">

            <div>
              <span>계정이 없으신가요? </span>
              <Link to="/signup">회원가입</Link>
            </div>

            <div>
              <span>비밀번호를 잊으셨나요? </span>
              <Link to="/reset-password">비밀번호 찾기</Link>
            </div>

          </div>

        </div>
      </div>
    </div>
  );
}

export default Login;