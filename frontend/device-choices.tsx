import type {Question} from './types';

const devices = [
  ['Trên bên trái', 'tablet', 'Màn hình ngang, viền xanh, có các biểu tượng cảm ứng'],
  ['Trên bên phải', 'laptop', 'Màn hình gập liền với bàn phím và bàn di chuột'],
  ['Dưới bên trái', 'phone', 'Màn hình dọc nhỏ, viền cam, có các biểu tượng cảm ứng'],
  ['Dưới bên phải', 'desktop', 'Màn hình có chân đế, thùng máy, bàn phím và chuột rời'],
] as const;

export function hasDeviceChoices(q: Question) {
  return q.image === '/assets/spark-level1-101.jpg' && !q.interaction &&
    q.options.length === devices.length && devices.every(([position]) => q.options.includes(position));
}

export function DeviceChoices({q, selected, correct, previous, action, locked, onAnswer}: {
  q: Question;
  selected?: number | null;
  correct?: number;
  previous?: number | null;
  action?: string;
  locked?: boolean;
  onAnswer?: (index: number) => void;
}) {
  return <div className="device-choices" role="group" aria-label="Chọn hình trả lời">
    {devices.map(([position, asset, description]) => {
      // The API shuffles option indices, while the explanation refers to fixed locations.
      const index = q.options.indexOf(position);
      const picked = selected === index;
      const status = correct === undefined ? (picked ? 'picked' : '') :
        index === correct ? 'correct' : picked ? 'incorrect' : '';
      return <button type="button" key={asset} className={'device-choice '+status}
        data-action={action || undefined} data-index={index} aria-pressed={picked}
        disabled={locked || correct !== undefined}
        onClick={action ? undefined : () => onAnswer?.(index)}>
        <img src={'/assets/spark-level1-101-'+asset+'.png'} width="870" height="432"
          alt={position + ' — ' + description} draggable={false}/>
        {status && <span className="device-status">
          {status === 'correct' ? '✓ Đúng' : status === 'incorrect' ? '× Em chọn' : '✓ Đã chọn'}
        </span>}
        {previous === index && <span className="device-previous">Lần trước</span>}
      </button>;
    })}
  </div>;
}
