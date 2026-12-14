import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'conmeet.moe',
    short_name: 'conmeet.moe',
    description: 'Meetups, artist alley, freebies, and more for convention goers.',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#137a7f',
    icons: [
      {
        src: '/icon-48.png',
        sizes: '48x48',
        type: 'image/png',
      },
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  };
}
