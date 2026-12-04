import type { CSSProperties } from 'react';
import { ICONS } from '../data/icons.gen';

/** An icon from the bundled Material Design Icons (24×24 viewBox). */
export default function Icon({
  name,
  size = '1em',
  color,
  rotate = 0,
  style,
}: {
  name: string;
  size?: number | string;
  color?: string;
  rotate?: number;
  style?: CSSProperties;
}) {
  const body = ICONS[name];
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      style={{ color, transform: rotate ? `rotate(${rotate}deg)` : undefined, flex: 'none', ...style }}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: body ?? '' }}
    />
  );
}
