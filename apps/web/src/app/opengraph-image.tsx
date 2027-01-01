import { ImageResponse } from 'next/og';

export const alt = 'GateFlow: every request meets the gate';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function Image() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: 90,
        background: '#0A0D12',
        color: '#E9EEF2',
      }}
    >
      <div style={{ display: 'flex', fontSize: 30, color: '#3DF5B0' }}>GateFlow</div>
      <div style={{ display: 'flex', fontSize: 84, marginTop: 30, maxWidth: 900 }}>
        Every request meets the gate.
      </div>
      <div style={{ display: 'flex', fontSize: 30, marginTop: 40, color: '#8795A1' }}>
        API gateway · five rate-limiting algorithms · one shared limit
      </div>
    </div>,
    size,
  );
}
