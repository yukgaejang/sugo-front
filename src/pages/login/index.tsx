import { Link } from "react-router-dom";
import { useState } from "react";
import logo from "../../assets/su-go 로고.png";
import openEye from "../../assets/open_eye.png";
import closeEye from "../../assets/close_eye.png";
import { login } from "../../api/auth";
import "./login.css";

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [emailError, setEmailError] = useState(false);
  const [passwordError, setPasswordError] = useState(false);
  const [emailErrorMessage, setEmailErrorMessage] = useState("");
  const [passwordErrorMessage, setPasswordErrorMessage] = useState("");

  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return; // 요청 중에 또 누르는 것 방지

    // 이메일 형식 검사 (도메인 상관없이 이메일 형식이면 통과)
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    // 이메일이 비어 있거나 형식이 잘못된 경우
    if (!emailRegex.test(email)) {
      setEmailError(true);
      setEmailErrorMessage("이메일이 올바르지 않습니다");
      setPasswordError(false);
      return;
    }
    setEmailError(false);

    // 비밀번호가 비어 있는 경우
    if (password === "") {
      setPasswordError(true);
      setPasswordErrorMessage("비밀번호를 입력하세요");
      return;
    }
    setPasswordError(false);

    // 서버에 로그인 요청
    setLoading(true);
    try {
      const result = await login(email, password);

      if (!result.success) {
        // TODO: 서버 에러 코드(result.code)를 보고
        //       이메일 오류 / 비밀번호 오류 / 이메일 미인증을 나눠서 보여주기
        setPasswordError(true);
        setPasswordErrorMessage(result.message);
        return;
      }

      // 로그인 성공: 토큰과 사용자 정보 저장
      const { token, userId, name, role } = result.data;
      localStorage.setItem("token", token);
      localStorage.setItem("user", JSON.stringify({ userId, email, name, role }));

      // TODO: 메인 페이지로 이동 (navigate("/..."))
      console.log("로그인 성공!", result.data);
    } catch {
      // 서버가 꺼져 있거나 네트워크 문제
      setPasswordError(true);
      setPasswordErrorMessage("서버에 연결할 수 없습니다");
    } finally {
      setLoading(false);
    }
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
                  {passwordErrorMessage}
                </p>
              )}
            </div>

            {/* 로그인 버튼 */}
            <button
              type="submit"
              className="login-button"
              disabled={loading}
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