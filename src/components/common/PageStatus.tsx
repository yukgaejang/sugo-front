import { Link } from "react-router-dom";
import "./pageStatus.css";

type Props = {
  error?: string; // 있으면 에러 화면, 없으면 불러오는 중
  onRetry?: () => void;
  homePath?: string; // 에러일 때 "메인으로" 버튼
};

// 페이지 데이터를 불러오는 중 / 불러오지 못했을 때 보여주는 공통 화면
function PageStatus({ error, onRetry, homePath }: Props) {
  if (!error) {
    return (
      <div className="page-status" role="status">
        <span className="page-spinner" aria-hidden="true" />
        <p>불러오는 중...</p>
      </div>
    );
  }

  return (
    <div className="page-status" role="alert">
      <p className="page-status-error">{error}</p>
      <div className="page-status-actions">
        {onRetry && (
          <button type="button" onClick={onRetry}>
            다시 시도
          </button>
        )}
        {homePath && <Link to={homePath}>메인으로</Link>}
      </div>
    </div>
  );
}

export default PageStatus;
