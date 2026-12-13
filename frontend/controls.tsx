import {
  useEffect,
  useImperativeHandle,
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
