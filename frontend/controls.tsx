import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type Ref,
  type SetStateAction,
} from 'react';
import { flushSync } from 'react-dom';

export function Clock({ icon }: { icon: ReactNode }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return (
    <>
      {icon}
      <span>
        <b>
          {now.toLocaleTimeString('vi-VN', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hourCycle: 'h23',
          })}
        </b>
        <small>
          {now.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })}
        </small>
      </span>
    </>
  );
}

export function LiveContent({ ref }: { ref: Ref<Dispatch<SetStateAction<ReactNode>>> }) {
  const [content, setContent] = useState<ReactNode>(null);
  useImperativeHandle(ref, () => (next) => flushSync(() => setContent(next)), []);
  return <>{content}</>;
}

export function QuestionOptions({
  values,
  correct,
  plus,
  trash,
}: {
  values: string[];
  correct?: number;
  plus: ReactNode;
  trash: ReactNode;
}) {
  const [rows, setRows] = useState(() => values.map((value, id) => ({ id, value })));
  const nextId = useRef(values.length);
  const container = useRef<HTMLDivElement>(null);
  return (
    <>
      <div ref={container}>
        {rows.map(({ id, value }, index) => {
          const letter = String.fromCharCode(65 + index);
          return (
            <div className="option-row" key={id}>
              <input
                type="radio"
                name="correct"
                aria-label={'Chọn ' + letter + ' làm đáp án đúng'}
                value={index}
                defaultChecked={id === correct}
              />
              <b>{letter}</b>
              <input
                name="option"
                aria-label={'Lựa chọn ' + letter}
                defaultValue={value}
                maxLength={1500}
                placeholder="Nhập câu trả lời…"
                required
              />
              <button
                type="button"
                className="icon-button"
                title="Xóa lựa chọn"
                aria-label="Xóa lựa chọn"
                disabled={rows.length <= 2}
                onClick={() => setRows(rows.filter((row) => row.id !== id))}
              >
                {trash}
              </button>
            </div>
          );
        })}
      </div>
      <button
        type="button"
        className="button quiet"
        disabled={rows.length >= 26}
        onClick={() => {
          flushSync(() => setRows([...rows, { id: nextId.current++, value: '' }]));
          container.current?.querySelector<HTMLInputElement>('.option-row:last-child [name=option]')?.focus();
        }}
      >
        {plus}Thêm lựa chọn
      </button>
    </>
  );
}
