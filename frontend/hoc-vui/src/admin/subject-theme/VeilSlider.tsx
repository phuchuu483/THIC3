import { DEFAULT_VEIL, MAX_VEIL } from '../../theme/resolveTheme';

/** Độ phủ lớp kem lên ảnh nền trang học sinh. 0% = ảnh nền rõ y như ảnh theme. */
export function VeilSlider({ value, onChange, compact }: { value: number; onChange: (v: number | undefined) => void; compact?: boolean }) {
  return (
    <div className={`adm-veil${compact ? ' is-compact' : ''}`}>
      <label>
        <span>Độ mờ lớp phủ nền <b>{value}%</b></span>
        <input type="range" min={0} max={MAX_VEIL} step={5} value={value} aria-valuetext={`${value}%`}
          onChange={(e) => onChange(Number(e.target.value))} />
      </label>
      <div className="adm-veil-hint">
        <small>0% = rõ như ảnh theme · cao hơn = mờ, chữ trên nền dễ đọc hơn</small>
        {value !== DEFAULT_VEIL && <button type="button" className="adm-link" onClick={() => onChange(undefined)}>Mặc định ({DEFAULT_VEIL}%)</button>}
      </div>
    </div>
  );
}
