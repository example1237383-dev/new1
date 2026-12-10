const base = (size) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': 'true',
});

export const IconDashboard = ({ size = 18, className }) => (
  <svg {...base(size)} className={className}>
    <rect x="3" y="3" width="7" height="9" rx="1.5" />
    <rect x="14" y="3" width="7" height="5" rx="1.5" />
    <rect x="14" y="11" width="7" height="10" rx="1.5" />
    <rect x="3" y="15" width="7" height="6" rx="1.5" />
  </svg>
);

export const IconBook = ({ size = 18, className }) => (
  <svg {...base(size)} className={className}>
    <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" />
    <path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5A2.5 2.5 0 0 1 4 20.5z" />
  </svg>
);

export const IconHistory = ({ size = 18, className }) => (
  <svg {...base(size)} className={className}>
    <path d="M3 12a9 9 0 1 0 3-6.7" />
    <path d="M3 4v5h5" />
    <path d="M12 8v4.5l3 1.8" />
  </svg>
);

export const IconSearch = ({ size = 18, className }) => (
  <svg {...base(size)} className={className}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.6-3.6" />
  </svg>
);

export const IconSparkles = ({ size = 18, className }) => (
  <svg {...base(size)} className={className}>
    <path d="M12 3.5 13.6 8 18 9.6 13.6 11.2 12 15.7 10.4 11.2 6 9.6 10.4 8z" />
    <path d="M18.5 15.5l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z" />
  </svg>
);

export const IconRefresh = ({ size = 18, className }) => (
  <svg {...base(size)} className={className}>
    <path d="M21 12a9 9 0 1 1-2.64-6.36" />
    <path d="M21 4v5h-5" />
  </svg>
);

export const IconSync = ({ size = 18, className }) => (
  <svg {...base(size)} className={className}>
    <path d="M4 9a5 5 0 0 1 5-5h9l-2.5-2.5" />
    <path d="M20 15a5 5 0 0 1-5 5H6l2.5 2.5" />
    <path d="M18 4l-2.5 2.5L18 9" />
    <path d="M6 20l2.5-2.5L6 15" />
  </svg>
);

export const IconSettings = ({ size = 18, className }) => (
  <svg {...base(size)} className={className}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.03 1.56V21a2 2 0 1 1-4 0v-.11A1.7 1.7 0 0 0 9 19.32a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.64 15a1.7 1.7 0 0 0-1.56-1.03H3a2 2 0 1 1 0-4h.11A1.7 1.7 0 0 0 4.68 9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.64h.09A1.7 1.7 0 0 0 10.12 3.1V3a2 2 0 1 1 4 0v.11a1.7 1.7 0 0 0 1.03 1.56 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.7 1.7 0 0 0 19.36 9v.09a1.7 1.7 0 0 0 1.54 1.03H21a2 2 0 1 1 0 4h-.11A1.7 1.7 0 0 0 19.4 15z" />
  </svg>
);

export const IconLink = ({ size = 18, className }) => (
  <svg {...base(size)} className={className}>
    <path d="M10.5 13.5a4 4 0 0 0 5.66 0l2.5-2.5a4 4 0 1 0-5.66-5.66L11.6 6.7" />
    <path d="M13.5 10.5a4 4 0 0 0-5.66 0l-2.5 2.5a4 4 0 1 0 5.66 5.66l1.4-1.36" />
  </svg>
);

export const IconSun = ({ size = 18, className }) => (
  <svg {...base(size)} className={className}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </svg>
);

export const IconMoon = ({ size = 18, className }) => (
  <svg {...base(size)} className={className}>
    <path d="M21 12.8A8.5 8.5 0 1 1 11.2 3a6.6 6.6 0 0 0 9.8 9.8z" />
  </svg>
);

export const IconMenu = ({ size = 18, className }) => (
  <svg {...base(size)} className={className}>
    <path d="M4 6h16M4 12h16M4 18h16" />
  </svg>
);

export const IconX = ({ size = 18, className }) => (
  <svg {...base(size)} className={className}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);

export const IconCheck = ({ size = 18, className }) => (
  <svg {...base(size)} className={className}>
    <path d="m4.5 12.5 5 5 10-11" />
  </svg>
);

export const IconAlert = ({ size = 18, className }) => (
  <svg {...base(size)} className={className}>
    <path d="M12 3.5 21 20H3z" />
    <path d="M12 9v5M12 17h.01" />
  </svg>
);

export const IconTrendUp = ({ size = 18, className }) => (
  <svg {...base(size)} className={className}>
    <path d="m3 16 5.5-5.5 3.5 3.5L21 5" />
    <path d="M15 5h6v6" />
  </svg>
);

export const IconTrendDown = ({ size = 18, className }) => (
  <svg {...base(size)} className={className}>
    <path d="m3 8 5.5 5.5L12 10l9 9" />
    <path d="M15 19h6v-6" />
  </svg>
);

export const IconChevronLeft = ({ size = 18, className }) => (
  <svg {...base(size)} className={className}>
    <path d="M14.5 5 8 12l6.5 7" />
  </svg>
);

export const IconChevronRight = ({ size = 18, className }) => (
  <svg {...base(size)} className={className}>
    <path d="M9.5 5 16 12l-6.5 7" />
  </svg>
);

export const IconUpload = ({ size = 18, className }) => (
  <svg {...base(size)} className={className}>
    <path d="M12 16V4" />
    <path d="m7.5 8.5 4.5-4.5 4.5 4.5" />
    <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
  </svg>
);

export const IconDownload = ({ size = 18, className }) => (
  <svg {...base(size)} className={className}>
    <path d="M12 4v12" />
    <path d="m7.5 11.5 4.5 4.5 4.5-4.5" />
    <path d="M4 19h16" />
  </svg>
);

export const IconCopy = ({ size = 18, className }) => (
  <svg {...base(size)} className={className}>
    <rect x="9" y="9" width="11" height="11" rx="2" />
    <path d="M15 5.5A1.5 1.5 0 0 0 13.5 4h-8A1.5 1.5 0 0 0 4 5.5v8A1.5 1.5 0 0 0 5.5 15" />
  </svg>
);

export const IconLogout = ({ size = 18, className }) => (
  <svg {...base(size)} className={className}>
    <path d="M9 21H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3" />
    <path d="m15 16 4-4-4-4" />
    <path d="M19 12H9" />
  </svg>
);

export const IconCap = ({ size = 18, className }) => (
  <svg {...base(size)} className={className}>
    <path d="M2.5 8.5 12 4l9.5 4.5L12 13z" />
    <path d="M6 10.5V16c0 1.7 2.7 3 6 3s6-1.3 6-3v-5.5" />
  </svg>
);

export const IconCalendar = ({ size = 18, className }) => (
  <svg {...base(size)} className={className}>
    <rect x="3.5" y="5" width="17" height="16" rx="2" />
    <path d="M8 3v4M16 3v4M3.5 10h17" />
  </svg>
);

export const IconPercent = ({ size = 18, className }) => (
  <svg {...base(size)} className={className}>
    <path d="m19 5-14 14" />
    <circle cx="7.5" cy="7.5" r="2.5" />
    <circle cx="16.5" cy="16.5" r="2.5" />
  </svg>
);

export const IconLayers = ({ size = 18, className }) => (
  <svg {...base(size)} className={className}>
    <path d="m12 3 9 5-9 5-9-5z" />
    <path d="m3 13 9 5 9-5" />
  </svg>
);

export const IconLoader = ({ size = 18, className }) => (
  <svg {...base(size)} className={className}>
    <path d="M12 3a9 9 0 1 0 9 9" />
  </svg>
);

export const IconPuzzle = ({ size = 18, className }) => (
  <svg {...base(size)} className={className}>
    <path d="M9 4.5a2 2 0 1 1 4 0V6h2.5A1.5 1.5 0 0 1 17 7.5V10h1.5a2 2 0 1 1 0 4H17v2.5A1.5 1.5 0 0 1 15.5 18H13v1.5a2 2 0 1 1-4 0V18H6.5A1.5 1.5 0 0 1 5 16.5V14H3.5a2 2 0 1 1 0-4H5V7.5A1.5 1.5 0 0 1 6.5 6H9z" />
  </svg>
);
