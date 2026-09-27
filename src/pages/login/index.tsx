import logo from "../../assets/su-go 로고.png";
import "./login.css";

function Login() {
  return (
    <div className="page">
      <div className="login-wrapper">

        <img src={logo} alt="SU-GO 로고" />

        <div className="login-box">
          <h1 className="login-title">LOGIN</h1>

          <form>
            <div className="input-group">
              <label htmlFor="email">이메일</label>
              <input
                type="email"
                id="email"
                placeholder="이메일을 입력하세요"
              />
            </div>

            <div className="input-group">
              <label htmlFor="password">비밀번호</label>
              <input
                type="password"
                id="password"
                placeholder="비밀번호를 입력하세요"
              />
            </div>

            <button type="submit" className="login-button">
              LOGIN
            </button>
          </form>

          <div className="bottom-menu">
            <div>
              <span>계정이 없으신가요?</span>
              <a href="#">회원가입</a>
            </div>

            <div>
              <span>비밀번호를 잊으셨나요?</span>
              <a href="#">비밀번호 찾기</a>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}

export default Login;