import { useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import logo from "../../assets/su-go 로고.png";
import { clearAuth, getUser } from "../../utils/auth";
import { getTheme, setTheme, type Theme } from "../../utils/theme";
import "./header.css";

type Props = {
  // 메인으로 돌아갈 링크 (메인 페이지 자체에서는 숨김)
  homePath?: string;
  // 메인 링크 대신 내 이름 표시 (선생님 메인 "OOO 선생님" / 학생 메인 "OOO")
  showName?: boolean;
  // 메인 왼쪽에 넣을 페이지별 메뉴 (예: 선생님 방의 "방 삭제")
  extraMenu?: ReactNode;
};

// 로그인 후 페이지들에서 공통으로 쓰는 상단 헤더 (로고 + 메인 + 로그아웃)
function Header({ homePath, showName, extraMenu }: Props) {
  const navigate = useNavigate();
  const user = getUser();
  const nameLabel = user && (user.role === "TEACHER" ? `${user.name} 선생님` : user.name);
  const [theme, setThemeState] = useState<Theme>(getTheme);

  // 다크모드 켜기 / 끄기 (한 번 누르면 켜지고 다시 누르면 꺼짐)
  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    setThemeState(next);
  };

  // 로그인 때 저장한 토큰/사용자 정보를 지우고 로그인 화면으로 이동
  const handleLogout = () => {
    clearAuth();
    navigate("/login", { replace: true });
  };

  return (
    <header className="app-header">
      {homePath ? (
        <Link to={homePath}>
          <img src={logo} alt="SU-GO 메인으로" className="app-header-logo" />
        </Link>
      ) : (
        <img src={logo} alt="SU-GO 로고" className="app-header-logo" />
      )}

      <nav className="app-header-menu">
        {showName && nameLabel && (
          <>
            <span className="header-link">{nameLabel}</span>
            <span className="header-divider" aria-hidden="true" />
          </>
        )}
        {extraMenu && (
          <>
            {extraMenu}
            <span className="header-divider" aria-hidden="true" />
          </>
        )}
        {homePath && (
          <>
            <Link to={homePath} className="header-link">
              메인
            </Link>
            <span className="header-divider" aria-hidden="true" />
          </>
        )}
        <button type="button" className="header-link" onClick={handleLogout}>
          로그아웃
        </button>
        <span className="header-divider" aria-hidden="true" />
        <button type="button" className="header-link" onClick={toggleTheme} aria-pressed={theme === "dark"}>
          다크모드
        </button>
      </nav>
    </header>
  );
}

export default Header;
