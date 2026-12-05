import type { DecorKind } from '../types/village';

export function svgIcon(
  inner: string,
  size = 18,
  extraClass = ''
): string {
  const cls = extraClass ? ` class="gv-icon ${extraClass}"` : ' class="gv-icon"';
  return `<svg${cls} width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
}

export const ICONS = {
  crest: (): string =>
    `<svg class="gv-crest-mark" width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M3.5 11.5L12 4.2L20.5 11.5" stroke="#b54a24" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M5.5 10.6V19.2C5.5 19.8 6 20.2 6.6 20.2H17.4C18 20.2 18.5 19.8 18.5 19.2V10.6" stroke="#2b1810" stroke-width="1.6" stroke-linejoin="round" fill="#fffaf2"/>
      <path d="M9.6 20.2V15.4C9.6 14.1 10.7 13 12 13C13.3 13 14.4 14.1 14.4 15.4V20.2" stroke="#b54a24" stroke-width="1.5" fill="#f2cfa0"/>
      <circle cx="12" cy="8.7" r="1.35" fill="#c98324"/>
      <path d="M5.8 11.8C7.1 12.7 8.4 12.7 9.7 11.8C11 12.7 13 12.7 14.3 11.8C15.6 12.7 16.9 12.7 18.2 11.8" stroke="#c98324" stroke-width="1.25" stroke-linecap="round"/>
    </svg>`,

  explore: (size = 16): string =>
    svgIcon(
      `<circle cx="12" cy="12" r="8.5"/><polygon points="15.6 8.4 13.7 13.7 8.4 15.6 10.3 10.3 15.6 8.4" fill="currentColor" fill-opacity="0.16"/>`,
      size
    ),

  decorate: (size = 16): string =>
    svgIcon(
      `<path d="M12 3L13.9 8.6L19.5 10.5L13.9 12.4L12 18L10.1 12.4L4.5 10.5L10.1 8.6L12 3Z"/><path d="M18.5 15.5L19.3 17.7L21.5 18.5L19.3 19.3L18.5 21.5L17.7 19.3L15.5 18.5L17.7 17.7L18.5 15.5Z"/>`,
      size
    ),

  game: (size = 16): string =>
    svgIcon(
      `<path d="M4.5 15.5H17.5C19.2 15.5 20.5 14.2 20.5 12.5"/><path d="M3 18.5H18.5C20.2 18.5 21.3 17.6 21.5 16.2"/><path d="M7.5 15.5V18.5"/><path d="M15.5 15.5V18.5"/><path d="M6.5 15.5L8 10H15.5L16.5 15.5"/><path d="M10 7.2C10 6.3 10.7 5.8 11.3 5.3"/><path d="M13.2 7.2C13.2 6.3 13.9 5.8 14.5 5.3"/>`,
      size
    ),

  dusk: (size = 15): string =>
    svgIcon(
      `<path d="M3.5 16.5H20.5"/><path d="M7 16.5A5 5 0 0 1 17 16.5"/><path d="M12 6.5V8.5"/><path d="M6.4 9.5L7.8 10.9"/><path d="M17.6 9.5L16.2 10.9"/><path d="M6 19.5H18"/>`,
      size
    ),

  night: (size = 15): string =>
    svgIcon(
      `<path d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5A7.5 7.5 0 1 0 19.5 14.5Z"/><path d="M16.5 5.5V8.5"/><path d="M15 7H18"/>`,
      size
    ),

  morning: (size = 15): string =>
    svgIcon(
      `<circle cx="12" cy="12" r="4.2"/><path d="M12 3.2V5.3"/><path d="M12 18.7V20.8"/><path d="M3.2 12H5.3"/><path d="M18.7 12H20.8"/><path d="M5.8 5.8L7.3 7.3"/><path d="M16.7 16.7L18.2 18.2"/><path d="M18.2 5.8L16.7 7.3"/><path d="M7.3 16.7L5.8 18.2"/>`,
      size
    ),

  snowflake: (size = 15): string =>
    svgIcon(
      `<path d="M12 3V21"/><path d="M4.2 7.5L19.8 16.5"/><path d="M19.8 7.5L4.2 16.5"/><path d="M9.8 5.2L12 7L14.2 5.2"/><path d="M9.8 18.8L12 17L14.2 18.8"/><path d="M5.2 10.5L7.6 9.5L7.1 7"/><path d="M18.8 13.5L16.4 14.5L16.9 17"/>`,
      size
    ),

  soundOn: (size = 16): string =>
    svgIcon(
      `<polygon points="5 9.5 9.5 9.5 14 5.5 14 18.5 9.5 14.5 5 14.5 5 9.5"/><path d="M17.2 9.1A4.3 4.3 0 0 1 17.2 14.9"/><path d="M19.6 6.8A7.6 7.6 0 0 1 19.6 17.2"/>`,
      size
    ),

  soundOff: (size = 16): string =>
    svgIcon(
      `<polygon points="5 9.5 9.5 9.5 14 5.5 14 18.5 9.5 14.5 5 14.5 5 9.5"/><path d="M17 9.5L21 14.5"/><path d="M21 9.5L17 14.5"/>`,
      size
    ),

  close: (size = 16): string =>
    svgIcon(`<path d="M6.5 6.5L17.5 17.5"/><path d="M17.5 6.5L6.5 17.5"/>`, size),

  overview: (size = 14): string =>
    svgIcon(
      `<path d="M4 9V4H9"/><path d="M20 9V4H15"/><path d="M4 15V20H9"/><path d="M20 15V20H15"/><circle cx="12" cy="12" r="2.2"/>`,
      size
    ),

  undo: (size = 14): string =>
    svgIcon(
      `<path d="M9 7L4.5 11.5L9 16"/><path d="M5 11.5H14.5A5 5 0 0 1 14.5 21.5H12.5"/>`,
      size
    ),

  clear: (size = 14): string =>
    svgIcon(
      `<path d="M4.5 7H19.5"/><path d="M9.5 4.2H14.5"/><path d="M6.5 7L7.5 19.2C7.6 20 8.2 20.5 9 20.5H15C15.8 20.5 16.4 20 16.5 19.2L17.5 7"/><path d="M10.2 11V16.5"/><path d="M13.8 11V16.5"/>`,
      size
    ),

  sparkle: (size = 15): string =>
    svgIcon(
      `<path d="M12 3.5L14.1 9.9L20.5 12L14.1 14.1L12 20.5L9.9 14.1L3.5 12L9.9 9.9L12 3.5Z"/>`,
      size
    ),

  clock: (size = 15): string =>
    svgIcon(
      `<circle cx="12" cy="13" r="7.5"/><path d="M12 9.2V13L14.8 14.6"/><path d="M9.5 3.5H14.5"/><path d="M12 3.5V5.5"/>`,
      size
    ),

  cocoaMug: (size = 15): string =>
    svgIcon(
      `<path d="M4.5 9.5H15.5V16.2A3.8 3.8 0 0 1 11.7 20H8.3A3.8 3.8 0 0 1 4.5 16.2V9.5Z"/><path d="M15.5 11H17.6A2.2 2.2 0 0 1 17.6 15.4H15.5"/><path d="M8 6.5C8 5.4 8.8 5 9.2 4.2"/><path d="M11.8 6.5C11.8 5.4 12.6 5 13 4.2"/>`,
      size
    ),

  peppermint: (size = 15): string =>
    svgIcon(
      `<circle cx="12" cy="12" r="8"/><path d="M12 4C14.8 6.4 14.8 9.6 12 12C9.2 14.4 9.2 17.6 12 20"/><path d="M4 12C6.4 9.2 9.6 9.2 12 12C14.4 14.8 17.6 14.8 20 12"/>`,
      size
    ),

  exit: (size = 14): string =>
    svgIcon(
      `<path d="M10 4.5H5.5A1.5 1.5 0 0 0 4 6V18A1.5 1.5 0 0 0 5.5 19.5H10"/><path d="M15.5 8.5L19.5 12L15.5 15.5"/><path d="M19 12H9.5"/>`,
      size
    ),

  compassArrow: (size = 16): string =>
    `<svg class="gv-beacon-arrow" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 12H18" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/>
      <path d="M12.5 6.5L18.5 12L12.5 17.5" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`,

  replay: (size = 15): string =>
    svgIcon(
      `<path d="M4.5 12A7.5 7.5 0 1 1 6.8 17.4"/><path d="M4.5 6.8V12H9.7"/>`,
      size
    ),

  postcard: (size = 16): string =>
    svgIcon(
      `<rect x="3" y="5.2" width="18" height="13.6" rx="2"/><rect x="14.5" y="8" width="3.8" height="3.8" rx="0.6"/><path d="M6.2 14.8H11.8"/><path d="M6.2 11.4H10.2"/>`,
      size
    ),

  zen: (size = 16): string =>
    svgIcon(
      `<path d="M18.6 14.2A6.8 6.8 0 0 1 9.8 5.4A6.8 6.8 0 1 0 18.6 14.2Z"/><path d="M16.5 4.2L17.2 6.3L19.3 7L17.2 7.7L16.5 9.8L15.8 7.7L13.7 7L15.8 6.3L16.5 4.2Z"/>`,
      size
    ),

  link: (size = 14): string =>
    svgIcon(
      `<path d="M10.2 13.8L13.8 10.2"/><path d="M9.5 16.5L7.8 18.2A3.6 3.6 0 0 1 2.7 13.1L4.4 11.4A3.6 3.6 0 0 1 9.2 11.1"/><path d="M14.5 7.5L16.2 5.8A3.6 3.6 0 0 1 21.3 10.9L19.6 12.6A3.6 3.6 0 0 1 14.8 12.9"/>`,
      size
    ),

  download: (size = 14): string =>
    svgIcon(
      `<path d="M12 4.5V15"/><path d="M8 11.2L12 15.2L16 11.2"/><path d="M4.5 16.5V18.2A1.8 1.8 0 0 0 6.3 20H17.7A1.8 1.8 0 0 0 19.5 18.2V16.5"/>`,
      size
    ),

  trophy: (size = 13): string =>
    svgIcon(
      `<path d="M7.5 4.5H16.5V9.8A4.5 4.5 0 0 1 7.5 9.8V4.5Z"/><path d="M7.5 6.5H4.5V8A3 3 0 0 0 7.5 11"/><path d="M16.5 6.5H19.5V8A3 3 0 0 1 16.5 11"/><path d="M12 14.3V18.5"/><path d="M8.5 19.5H15.5"/>`,
      size
    ),

  play: (size = 12): string =>
    svgIcon(`<polygon points="7 5.2 18.5 12 7 18.8 7 5.2" fill="currentColor" fill-opacity="0.18"/>`, size),

  pause: (size = 12): string =>
    svgIcon(`<rect x="6.5" y="5.5" width="3.8" height="13" rx="0.9"/><rect x="13.7" y="5.5" width="3.8" height="13" rx="0.9"/>`, size)
};

export function decorPropIcon(kind: DecorKind): string {
  switch (kind) {
    case 'gumdrop':
      return `<svg class="gv-prop-svg" width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <path d="M6 21.5C6 14.2 8.8 7 14 7C19.2 7 22 14.2 22 21.5C22 22.3 21.3 23 20.5 23H7.5C6.7 23 6 22.3 6 21.5Z" fill="#c94b3b" fill-opacity="0.22" stroke="#a63628" stroke-width="1.65" stroke-linejoin="round"/>
        <path d="M10.2 12.2C11.1 10.3 12.4 9.5 13.7 9.4" stroke="#faf3e8" stroke-width="1.5" stroke-linecap="round"/>
        <circle cx="16.5" cy="14" r="0.9" fill="#b54a24"/>
        <circle cx="11.5" cy="17.2" r="0.9" fill="#b54a24"/>
        <circle cx="15.8" cy="18.8" r="0.9" fill="#c98324"/>
      </svg>`;

    case 'candy-cane':
      return `<svg class="gv-prop-svg" width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <path d="M11 23V11.2C11 7.8 13.5 5.5 16.5 5.5C19.2 5.5 21 7.4 21 9.8C21 10.9 20.3 11.7 19.3 11.7C18.3 11.7 17.6 10.9 17.6 9.9C17.6 9.1 17.1 8.6 16.3 8.6C15.2 8.6 14.5 9.5 14.5 11.2V23C14.5 23.7 13.9 24.2 13.2 24.2H12.2C11.5 24.2 11 23.7 11 23Z" fill="#fffaf2" stroke="#b54a24" stroke-width="1.6" stroke-linejoin="round"/>
        <path d="M11.2 13.5L14.3 12" stroke="#b54a24" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M11.2 17.5L14.3 16" stroke="#b54a24" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M11.2 21.3L14.3 19.8" stroke="#b54a24" stroke-width="1.6" stroke-linecap="round"/>
      </svg>`;

    case 'frosted-pine':
      return `<svg class="gv-prop-svg" width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <path d="M14 4.5L9.2 11.5H18.8L14 4.5Z" fill="#2a5234" fill-opacity="0.22" stroke="#2a5234" stroke-width="1.55" stroke-linejoin="round"/>
        <path d="M14 9.5L7.6 16.5H20.4L14 9.5Z" fill="#2a5234" fill-opacity="0.2" stroke="#2a5234" stroke-width="1.55" stroke-linejoin="round"/>
        <path d="M14 14.5L6.5 21.5H21.5L14 14.5Z" fill="#2a5234" fill-opacity="0.18" stroke="#2a5234" stroke-width="1.55" stroke-linejoin="round"/>
        <path d="M14 21.5V24.2" stroke="#6e4d3b" stroke-width="2" stroke-linecap="round"/>
        <path d="M11.4 8.4L14 7L16.6 8.4" stroke="#faf3e8" stroke-width="1.3" stroke-linecap="round"/>
      </svg>`;

    case 'snowman':
      return `<svg class="gv-prop-svg" width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <circle cx="14" cy="19.2" r="4.6" fill="#fffaf2" stroke="#6e4d3b" stroke-width="1.55"/>
        <circle cx="14" cy="11.6" r="3.2" fill="#fffaf2" stroke="#6e4d3b" stroke-width="1.55"/>
        <path d="M10.4 8.5H17.6" stroke="#2b1810" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M11.7 8.5V5.6H16.3V8.5" fill="#2b1810" fill-opacity="0.18" stroke="#2b1810" stroke-width="1.45" stroke-linejoin="round"/>
        <path d="M11.3 14.6C12.9 15.4 15.1 15.4 16.7 14.6" stroke="#b54a24" stroke-width="1.75" stroke-linecap="round"/>
        <circle cx="14" cy="18.2" r="0.85" fill="#2b1810"/>
        <circle cx="14" cy="20.7" r="0.85" fill="#2b1810"/>
      </svg>`;

    case 'lantern':
      return `<svg class="gv-prop-svg" width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <path d="M14 4.5V7" stroke="#6e4d3b" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M9.5 9.5L14 7L18.5 9.5H9.5Z" fill="#6e4d3b" fill-opacity="0.22" stroke="#6e4d3b" stroke-width="1.5" stroke-linejoin="round"/>
        <rect x="9.5" y="9.5" width="9" height="10.5" rx="1.5" fill="#f3b64d" fill-opacity="0.34" stroke="#6e4d3b" stroke-width="1.55"/>
        <path d="M14 12.2C14.9 13.4 15.4 14.3 15.4 15.2A1.4 1.4 0 1 1 12.6 15.2C12.6 14.3 13.1 13.4 14 12.2Z" fill="#c98324"/>
        <path d="M8.5 20H19.5" stroke="#6e4d3b" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M10.5 22.8H17.5" stroke="#6e4d3b" stroke-width="1.6" stroke-linecap="round"/>
      </svg>`;
  }
}
