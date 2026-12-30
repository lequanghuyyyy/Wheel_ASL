import React from 'react';

const PATHS = {
  back: 'M14.5 5.5 8 12l6.5 6.5',
  image: 'M5 4.5h14a1.5 1.5 0 0 1 1.5 1.5v12a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 18V6A1.5 1.5 0 0 1 5 4.5ZM4 16.5l4.5-4.5 4 4 2.5-2.5 5 4.5M15.5 9h.01',
  expand: 'M9 4H5.5A1.5 1.5 0 0 0 4 5.5V9M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15M15 20h3.5a1.5 1.5 0 0 0 1.5-1.5V15',
  list: 'M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01',
  sheet: 'M7 3.5h7L19.5 9v9.5a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2ZM14 3.5V9h5.5M8.5 13h7.5M8.5 16.5h7.5M12.2 13v3.5',
  shuffle: 'M4 7h2.5c4 0 6.5 10 10.5 10H20M4 17h2.5c1.6 0 2.9-1.5 4.1-3.3M13.6 9.8C14.7 8.200 15.800 7 17 7h3M17.500 4.500 20 7l-2.500 2.500M17.500 14.500 20 17l-2.500 2.500',
  sort: 'M7 5v14M4 16l3 3 3-3M13 6.500h7M13 12h5M13 17.500h3',
  text: 'M5 6.500V5h14v1.500M12 5v14M9.500 19h5',
  trash: 'M4.500 7h15M9.500 7V4.500h5V7M6.500 7l.8 11.600a1.500 1.500 0 0 0 1.500 1.400h6.400a1.500 1.500 0 0 0 1.500-1.400L17.500 7',
  close: 'M6.500 6.500l11 11M17.500 6.500l-11 11',
  camera: 'M4 8h3.500L9 5.500h6L16.500 8H20v11H4ZM12 16.200a3.200 3.200 0 1 0 0-6.400 3.200 3.200 0 0 0 0 6.400Z',
};

export default function Icon({ name, size = 20 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
