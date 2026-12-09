import type { ColorOption } from '@/data/types';
import { cx } from '@/lib/utils';

export function Swatch({ color, selected, large, onClick }:
  { color: ColorOption; selected?: boolean; large?: boolean; onClick?: () => void }) {
  const bg = swatchBg(color);
  return (
    <button type="button" onClick={onClick} aria-pressed={!!selected} title={color.name}
            aria-label={color.name}
            className={cx('swatch', large && 'swatch-lg')} style={{ background: bg }} />
  );
}

export function SwatchRow({ colors, selected, onSelect, large }:
  { colors: ColorOption[]; selected?: string; onSelect?: (name: string) => void; large?: boolean }) {
  return (
    <div className="cluster" style={{ gap: '0.5rem' }}>
      {colors.map((c) => (
        onSelect
          ? <Swatch key={c.name} color={c} large={large} selected={selected === c.name} onClick={() => onSelect(c.name)} />
          /* No picker (a product card): show the colour, but not as a button
             that takes a tab stop and does nothing. */
          : <span key={c.name} role="img" aria-label={c.name} title={c.name}
                  className={cx('swatch', large && 'swatch-lg')} style={{ display: 'inline-block', cursor: 'default', background: swatchBg(c) }} />

      ))}
    </div>
  );
}

function swatchBg(color: ColorOption): string {
  return color.hex2
    ? `linear-gradient(135deg, ${color.hex} 0 50%, ${color.hex2} 50% 100%)`
    : color.hex;
}
