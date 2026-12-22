import { Link, Navigate, useNavigate } from "react-router-dom";
import { useState } from "react";
import logo from "../../assets/su-go 로고.png";
import openEye from "../../assets/open_eye.png";
import closeEye from "../../assets/close_eye.png";
import { login } from "../../api/auth";
import { getUser, homePathFor, isDevGuest, normalizeRole, saveAuth } from "../../utils/auth";
import "./login.css";
import { SPACE_ERROR, hasSpace } from "../../utils/auth";
import { useBlurCheck } from "../../hooks/useBlurCheck";

const NETWORK_ERROR = "서버에 연결할 수 없습니다";
const DEFAULT_ERROR = "로그인에 실패했습니다";

// catch로 넘어온 에러에서 화면에 보여줄 문구를 뽑아냄
const errorMessage = (e: unknown) => {
  // fetch가 서버에 닿지 못하면 TypeError ("Failed to fetch")
  if (e instanceof TypeError) return NETWORK_ERROR;
  // request()가 던진 서버 메시지 ("존재하지 않는 계정입니다" 등)
  if (e instanceof Error && e.message) return e.message;
  return DEFAULT_ERROR;
};

function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [emailError, setEmailError] = useState(false);
  const [passwordError, setPasswordError] = useState(false);
  const [emailErrorMessage, setEmailErrorMessage] = useState("");
  const [passwordErrorMessage, setPasswordErrorMessage] = useState("");

  const [loading, setLoading] = useState(false);

  // 공백 검사: 다 쓰고 다음 칸으로 넘어갔을 때(또는 로그인 버튼을 눌렀을 때) 문구 표시
  const blur = useBlurCheck<"email" | "password">();
  const emailSpace = hasSpace(email);
  const passwordSpace = hasSpace(password);
  const showEmailSpace = blur.isShown("email") && emailSpace;
  const showPasswordSpace = blur.isShown("password") && passwordSpace;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return; // 요청 중에 또 누르는 것 방지
    if (emailSpace || passwordSpace) {
      blur.show("email", "password"); // 요청하지 않고 공백 문구만 보여 줌
      return;
    }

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
    // 실패(없는 계정, 비밀번호 오류 등)하면 api의 request()가
    // 서버 메시지를 담아 throw 하므로 catch에서 처리함
    setLoading(true);
    try {
      const result = await login(email, password);

      // 학생 / 선생님이 아닌 계정이면 들어갈 화면이 없으므로 저장하지 않음
      if (!normalizeRole(result.data.role)) {
        setPasswordError(true);
        setPasswordErrorMessage("학생 또는 선생님 계정으로 로그인해주세요");
        return;
      }

      // 로그인 성공: 토큰과 사용자 정보 저장 후 역할에 맞는 메인으로 (선생님 → /teacher, 학생 → /student)
      saveAuth({ ...result.data, email: result.data.email || email });
      navigate(homePathFor(result.data.role), { replace: true });
    } catch (err) {
      // 서버 메시지("계정이 없습니다" 등) 또는 네트워크 오류 문구
      setPasswordError(true);
      setPasswordErrorMessage(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  // 이미 로그인한 상태로 로그인 화면에 오면 (뒤로가기 등) 자기 메인으로
  // (개발용 게스트는 진짜 로그인을 해볼 수 있게 그대로 둠)
  const currentUser = getUser();
  if (currentUser?.role && !isDevGuest()) {
    return <Navigate to={homePathFor(currentUser.role)} replace />;
  }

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
                type="text"
                inputMode="email"
                id="email"
                placeholder="이메일을 입력하세요"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setEmailError(false);
                  blur.hide("email");
                }}
                onBlur={() => blur.show("email")}
              />

              {(showEmailSpace || emailError) && (
                <p className="error-message">
                  {showEmailSpace ? SPACE_ERROR : emailErrorMessage}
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
                    blur.hide("password");
                  }}
                  onBlur={() => blur.show("password")}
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

              {(showPasswordSpace || passwordError) && (
                <p className="error-message">
                  {showPasswordSpace ? SPACE_ERROR : passwordErrorMessage}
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