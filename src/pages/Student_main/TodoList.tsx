import { useEffect, useState } from "react";
import type { Todo } from "../../api/student";
import { formatShort, todayKey } from "../../utils/date";
import { getErrorMessage } from "../../utils/error";
import TodoDeleteModal from "./TodoDeleteModal";

type Props = {
  todos: Todo[];
  selectedDate: string; // 달력에서 고른 날 "YYYY-MM-DD" (새 할 일이 이 날로 등록됨)
  onAdd: (content: string) => Promise<void>;
  onToggle: (todoId: number, done: boolean) => Promise<void>;
  onDelete: (todoId: number) => Promise<void>;
  className?: string; // 선생님 메인의 넘기는 카드 안에 넣을 때는 카드 테두리 없이
  loadError?: string; // 목록을 못 불러왔을 때 문구 (있으면 "할 일이 없어요" 대신 보여줌)
  onRetry?: () => void; // loadError일 때 "다시 시도"
};

function TodoList({ todos, selectedDate, onAdd, onToggle, onDelete, className = "card todo-card", loadError, onRetry }: Props) {
  // 제목: 고른 날이 오늘이면 "오늘의 할 일", 아니면 "12/25 할 일"
  // 화면을 켜 둔 채 자정이 지나도 바뀌게 자정마다 한 번 다시 그림 (고른 날이 오늘이 되면 "오늘의 할 일")
  const [midnights, setMidnights] = useState(0);
  useEffect(() => {
    const now = new Date();
    const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const timer = setTimeout(() => setMidnights((n) => n + 1), nextMidnight.getTime() - now.getTime() + 1000);
    return () => clearTimeout(timer);
  }, [midnights]);
  const title = selectedDate === todayKey() ? "오늘의 할 일" : `${formatShort(selectedDate)} 할 일`;
  const [text, setText] = useState("");
  const [adding, setAdding] = useState(false);
  const [pendingIds, setPendingIds] = useState<number[]>([]); // 체크 요청 중인 할 일
  const [error, setError] = useState("");
  const [confirmTodo, setConfirmTodo] = useState<Todo | null>(null); // 삭제할지 묻는 중인 할 일

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = text.trim();
    if (value === "" || adding) return;

    setAdding(true);
    setError("");
    try {
      await onAdd(value);
      setText("");
    } catch (err) {
      setError(getErrorMessage(err, "할 일을 추가하지 못했습니다"));
    } finally {
      setAdding(false);
    }
  };

  // 체크: 요청 중에는 같은 항목을 또 누르지 못하게 막음 (삭제는 팝업이 요청 중 / 실패를 보여줌)
  const runFor = async (todoId: number, action: () => Promise<void>, fallback: string) => {
    if (pendingIds.includes(todoId)) return;

    setPendingIds((prev) => [...prev, todoId]);
    setError("");
    try {
      await action();
    } catch (err) {
      setError(getErrorMessage(err, fallback));
    } finally {
      setPendingIds((prev) => prev.filter((id) => id !== todoId));
    }
  };

  return (
    <section className={className}>
      <h2 className="card-title">{title}</h2>

      {/* 입력 */}
      <form className="todo-form" onSubmit={handleAdd}>
        <input
          type="text"
          placeholder="할 일을 입력하세요"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={100}
        />
        <button
          type="submit"
          className="todo-add"
          aria-label="할 일 추가"
          disabled={adding || text.trim() === ""}
        >
          +
        </button>
      </form>

      {error && <p className="inline-error">{error}</p>}

      {/* 목록 (못 불러왔으면 오류, 없으면 빈 화면) */}
      {loadError ? (
        <div className="page-status" role="alert">
          <p className="page-status-error">{loadError}</p>
          {onRetry && (
            <div className="page-status-actions">
              <button type="button" onClick={onRetry}>
                다시 시도
              </button>
            </div>
          )}
        </div>
      ) : todos.length === 0 ? (
        <div className="empty-state">
          <svg width="100" height="90" viewBox="0 0 100 90" fill="none" aria-hidden="true">
            <path
              d="M4 14l9 9 15-17M4 47l9 9 15-17M4 80l9 9 15-17"
              stroke="#C4C4C4"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M48 14h48M48 47h48M48 80h48"
              stroke="#C4C4C4"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </svg>
          <p>아직 등록된 할 일이 없어요</p>
        </div>
      ) : (
        <ul className="todo-list">
          {todos.map((todo) => {
            const pending = pendingIds.includes(todo.todoId);

            return (
              <li key={todo.todoId} className={`todo-item ${todo.done ? "done" : ""}`}>
                <label className="todo-check">
                  <input
                    type="checkbox"
                    checked={todo.done}
                    disabled={pending}
                    onChange={() =>
                      runFor(
                        todo.todoId,
                        () => onToggle(todo.todoId, !todo.done),
                        "할 일을 수정하지 못했습니다"
                      )
                    }
                  />
                  <span className="checkbox" aria-hidden="true">
                    <svg width="12" height="10" viewBox="0 0 12 10" fill="none">
                      <path
                        d="M1.5 5l3 3 6-6"
                        stroke="white"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </span>

                  <span className="todo-text">
                    <span className="todo-title">{todo.content}</span>
                    <span className="todo-due">{formatShort(todo.dueDate)} 마감</span>
                  </span>
                </label>

                <button
                  type="button"
                  className="todo-delete"
                  disabled={pending}
                  onClick={() => setConfirmTodo(todo)}
                  aria-label="할 일 삭제"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <path
                      d="M4 7h16M10 11v6M14 11v6M5 7l1 12a2 2 0 002 2h8a2 2 0 002-2l1-12M9 7V4h6v3"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {/* 삭제 버튼 → "할 일을 삭제할까요?" → "삭제하기"를 눌러야 삭제
          (다른 삭제 팝업과 같게: 요청 중엔 팝업에 "삭제 중...", 실패하면 팝업 안에 문구, 성공하면 닫힘) */}
      {confirmTodo && (
        <TodoDeleteModal
          todo={confirmTodo}
          onConfirm={() => onDelete(confirmTodo.todoId)}
          onClose={() => setConfirmTodo(null)}
        />
      )}
    </section>
  );
}

export default TodoList;
