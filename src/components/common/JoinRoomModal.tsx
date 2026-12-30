import { useRef, useState } from "react";
import type { ApiResponse } from "../../api/client";
import type { ClassInfo } from "../../api/student";
import { useModal } from "../../hooks/useModal";
import { getErrorMessage } from "../../utils/error";
import arrowLeftIcon from "../../assets/arrow-left.svg";
import "./roomModal.css";

// 학생 메인 / 선생님 메인에서 같이 사용
// T = 참여 성공 시 서버가 돌려주는 방 정보 (학생: MyRoom, 선생님: TeacherRoom)
type Props<T> = {
  joinedIds: number[];
  findByCode: (code: string) => Promise<ApiResponse<ClassInfo>>;
  join: (code: string) => Promise<ApiResponse<T>>;
  hint: string;
  onJoined: (room: T) => void;
  onClose: () => void;
  codeLength: number; // 초대 코드 자리 수 (다 입력하면 자동으로 방을 찾음, student.ts / teacher.ts의 INVITE_CODE_LENGTH)
};

function JoinRoomModal<T>({
  joinedIds,
  findByCode,
  join,
  hint,
  onJoined,
  onClose,
  codeLength,
}: Props<T>) {
  const [code, setCode] = useState("");
  const [found, setFound] = useState<ClassInfo | null>(null);
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  const [joining, setJoining] = useState(false);

  // 참여 요청 중에는 닫히지 않게
  const { handleOverlayClick } = useModal(onClose, !joining);

  // 빠르게 입력할 때 이전 조회 결과가 늦게 와서 덮어쓰는 것 방지
  const requestId = useRef(0);

  // 코드로 방 확인: 참여할 수 있으면 방 정보, 아니면 보여줄 오류 문구
  const check = async (value: string): Promise<ClassInfo | string> => {
    try {
      const res = await findByCode(value);
      return joinedIds.includes(res.data.roomId) ? "이미 참여한 방입니다" : res.data;
    } catch (e) {
      return getErrorMessage(e, "클래스를 찾지 못했습니다");
    }
  };

  const handleChange = async (value: string) => {
    // 영문 대문자 + 숫자만, codeLength 자리까지
    const next = value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, codeLength);
    setCode(next);
    setFound(null);
    setError("");

    const id = ++requestId.current;

    // 자리 수를 다 채우면 미리 확인 (찾으면 방 이름만 보여주고, 오류는 참여하기를 눌렀을 때 보여줌)
    if (next.length < codeLength) {
      setChecking(false);
      return;
    }

    setChecking(true);
    const result = await check(next);
    if (id !== requestId.current) return;
    if (typeof result !== "string") setFound(result);
    setChecking(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length < codeLength || checking || joining) return;

    setJoining(true);
    setError("");

    // 미리 찾은 방이 없으면 여기서 확인하고 오류를 보여줌
    let room = found;
    if (!room) {
      const id = ++requestId.current;
      const result = await check(code);
      if (id !== requestId.current) return;
      if (typeof result === "string") {
        setError(result);
        setJoining(false);
        return;
      }
      room = result;
      setFound(room);
    }

    try {
      const res = await join(code);
      onJoined(res.data);
    } catch (err) {
      setFound(null);
      setError(getErrorMessage(err, "방에 참여하지 못했습니다"));
      setJoining(false);
    }
  };

  // 결과 문구 (자리를 미리 잡아둬서 버튼이 움직이지 않게)
  const message = found
    ? `${found.name} 클래스를 찾았습니다!`
    : checking
      ? "확인 중..."
      : error;

  return (
    <div className="modal-overlay room-modal-overlay" onClick={handleOverlayClick}>
      <div
        className="modal room-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="join-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="modal-back"
          onClick={onClose}
          disabled={joining}
          aria-label="닫기"
        >
          <img src={arrowLeftIcon} alt="" />
        </button>

        <h2 id="join-title" className="modal-title">방 참여</h2>

        <form onSubmit={handleSubmit} noValidate>
          <label htmlFor="invite-code" className="modal-label">
            초대 코드
          </label>
          <input
            id="invite-code"
            className="code-input"
            type="text"
            placeholder="초대 코드를 입력해주세요"
            autoComplete="off"
            autoFocus
            value={code}
            onChange={(e) => handleChange(e.target.value)}
            disabled={joining}
          />

          <p className={`code-message ${found ? "success" : checking ? "" : "error"}`}>
            {message}
          </p>

          <button type="submit" className="join-button" disabled={code.length < codeLength || checking || joining}>
            {joining ? "참여 중..." : "참여하기"}
          </button>
        </form>

        <p className="modal-hint">{hint}</p>
      </div>
    </div>
  );
}

export default JoinRoomModal;
