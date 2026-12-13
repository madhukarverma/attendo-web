import type { MetadataRoute } from 'next';

// manifest.webmanifest (PUB-N-008, DS-F-001): the name, the icons (192, 512 and a 512 maskable
// with the face inside the central 80%) and the theme colours (--brand, --paper as sRGB).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Attendo',
    short_name: 'Attendo',
    description: 'Attendance, timetable and grades for NIT Trichy MCA students.',
    start_url: '/app',
    scope: '/',
    display: 'standalone',
    background_color: '#f9fafc',
    theme_color: '#f2c230',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      {
        src: '/icons/icon-512-maskable.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  };
}
