import { ImageResponse } from 'next/og';

export const alt = 'conmeet.moe — Convention Freebies, Meetups & Artist Alley';
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#f4fafa',
        backgroundImage: 'radial-gradient(rgba(55, 59, 62, 0.14) 2px, transparent 2px)',
        backgroundSize: '24px 24px',
        padding: '56px',
        fontFamily: 'sans-serif',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          width: '100%',
          height: '100%',
          backgroundColor: '#ffffff',
          border: '6px solid #373b3e',
          boxShadow: '14px 14px 0 #373b3e',
          padding: '52px 60px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              backgroundColor: '#e12885',
              color: '#ffffff',
              border: '4px solid #373b3e',
              boxShadow: '5px 5px 0 #373b3e',
              padding: '10px 22px',
              fontSize: 22,
              fontWeight: 800,
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
            }}
          >
            Convention Companion
          </div>
          <div
            style={{
              display: 'flex',
              width: 64,
              height: 64,
              backgroundColor: '#137a7f',
              border: '4px solid #373b3e',
              boxShadow: '5px 5px 0 #373b3e',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 2L14.8 9.2L22 12L14.8 14.8L12 22L9.2 14.8L2 12L9.2 9.2L12 2Z"
                fill="#ffffff"
              />
            </svg>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div
            style={{
              display: 'flex',
              fontSize: 88,
              fontWeight: 900,
              letterSpacing: '-0.03em',
              color: '#373b3e',
              lineHeight: 1.05,
            }}
          >
            <span>conmeet</span>
            <span style={{ color: '#137a7f' }}>.moe</span>
          </div>
          <div
            style={{
              fontSize: 32,
              fontWeight: 600,
              color: '#52525b',
              lineHeight: 1.35,
              maxWidth: 920,
            }}
          >
            Crowdsourced freebies, meetups, artist alley booths, and schedules for convention goers.
          </div>
        </div>

        <div style={{ display: 'flex', gap: 18 }}>
          {['Freebies', 'Meetups', 'Artist Alley', 'Galleries'].map((label) => (
            <div
              key={label}
              style={{
                display: 'flex',
                backgroundColor: '#86cecb',
                color: '#373b3e',
                border: '3px solid #373b3e',
                boxShadow: '4px 4px 0 #373b3e',
                padding: '8px 20px',
                fontSize: 22,
                fontWeight: 800,
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
              }}
            >
              {label}
            </div>
          ))}
        </div>
      </div>
    </div>,
    {
      ...size,
    }
  );
}
