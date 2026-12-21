import PropTypes from 'prop-types';

function SvgIcon({ children, size = 48, label }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden={label ? undefined : true}
      role={label ? 'img' : undefined}
      aria-label={label}
    >
      {children}
    </svg>
  );
}

SvgIcon.propTypes = {
  children: PropTypes.node.isRequired,
  size: PropTypes.number,
  label: PropTypes.string,
};

const stroke = {
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
};

export function IconEleves({ size }) {
  return (
    <SvgIcon size={size}>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" {...stroke} />
      <circle cx="9" cy="7" r="4" {...stroke} />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" {...stroke} />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" {...stroke} />
    </SvgIcon>
  );
}

export function IconEnseignants({ size }) {
  return (
    <SvgIcon size={size}>
      <path d="M22 10v6M2 10l10-5 10 5-10 5z" {...stroke} />
      <path d="M6 12v5c3 3 9 3 12 0v-5" {...stroke} />
    </SvgIcon>
  );
}

export function IconClasses({ size }) {
  return (
    <SvgIcon size={size}>
      <path d="M3 21h18" {...stroke} />
      <path d="M5 21V7l7-4 7 4v14" {...stroke} />
      <path d="M9 21v-6h6v6" {...stroke} />
      <path d="M9 10h.01M15 10h.01" {...stroke} />
    </SvgIcon>
  );
}

export function IconNotes({ size }) {
  return (
    <SvgIcon size={size}>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" {...stroke} />
      <path d="M14 2v6h6M8 13h8M8 17h5" {...stroke} />
    </SvgIcon>
  );
}

export function IconCoursDevoirs({ size }) {
  return (
    <SvgIcon size={size}>
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" {...stroke} />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" {...stroke} />
      <path d="M8 7h8M8 11h6" {...stroke} />
    </SvgIcon>
  );
}

export function IconPresence({ size }) {
  return (
    <SvgIcon size={size}>
      <rect x="3" y="4" width="18" height="18" rx="2" {...stroke} />
      <path d="M16 2v4M8 2v4M3 10h18" {...stroke} />
      <path d="M9 16l2 2 4-4" {...stroke} />
    </SvgIcon>
  );
}

export function IconSecurite({ size }) {
  return (
    <SvgIcon size={size}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" {...stroke} />
      <path d="M9 12l2 2 4-4" {...stroke} />
    </SvgIcon>
  );
}

export function IconPaiement({ size }) {
  return (
    <SvgIcon size={size}>
      <rect x="2" y="5" width="20" height="14" rx="2" {...stroke} />
      <path d="M2 10h20M6 15h4" {...stroke} />
    </SvgIcon>
  );
}

export function IconEcole({ size }) {
  return (
    <SvgIcon size={size}>
      <path d="M3 21h18M5 21V9l7-5 7 5v12" {...stroke} />
      <path d="M9 21v-6h6v6M9 12h.01M15 12h.01" {...stroke} />
    </SvgIcon>
  );
}

export function IconParent({ size }) {
  return (
    <SvgIcon size={size}>
      <circle cx="9" cy="7" r="3" {...stroke} />
      <path d="M3 21v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2" {...stroke} />
      <circle cx="17" cy="10" r="2.5" {...stroke} />
      <path d="M21 21v-1.5a3 3 0 0 0-2.5-3" {...stroke} />
    </SvgIcon>
  );
}

export function IconEleve({ size }) {
  return (
    <SvgIcon size={size}>
      <circle cx="12" cy="8" r="3.5" {...stroke} />
      <path d="M5 20a7 7 0 0 1 14 0" {...stroke} />
      <path d="M4 11l8-3 8 3" {...stroke} />
    </SvgIcon>
  );
}

export function IconAgenda({ size }) {
  return (
    <SvgIcon size={size}>
      <rect x="3" y="5" width="18" height="16" rx="2" {...stroke} />
      <path d="M3 10h18M8 3v4M16 3v4" {...stroke} />
      <path d="M7 14h3M13 14h4M7 17.5h6" {...stroke} />
    </SvgIcon>
  );
}

export function IconRessources({ size }) {
  return (
    <SvgIcon size={size}>
      <path d="M3 7.5A1.5 1.5 0 0 1 4.5 6h4l2 2.5h7A1.5 1.5 0 0 1 19 10v7.5A1.5 1.5 0 0 1 17.5 19h-13A1.5 1.5 0 0 1 3 17.5z" {...stroke} />
      <path d="M21 9v9.5a2.5 2.5 0 0 1-2.5 2.5H6" {...stroke} />
    </SvgIcon>
  );
}

export function IconDiscipline({ size }) {
  return (
    <SvgIcon size={size}>
      <path d="M12 3l7.5 3v5.5c0 4.4-3 8.2-7.5 9.5-4.5-1.3-7.5-5.1-7.5-9.5V6z" {...stroke} />
      <path d="M12 8.5v4M12 15.5h.01" {...stroke} />
    </SvgIcon>
  );
}

export function IconBulletin({ size }) {
  return (
    <SvgIcon size={size}>
      <path d="M6 2.5h9L19.5 7v14.5H6z" {...stroke} />
      <path d="M14.5 2.5V7h5" {...stroke} />
      <path d="M9 12h7M9 15.5h7M9 18.5h4" {...stroke} />
    </SvgIcon>
  );
}

export function IconAbsence({ size }) {
  return (
    <SvgIcon size={size}>
      <rect x="3.5" y="5" width="17" height="16" rx="2" {...stroke} />
      <path d="M3.5 10h17M8 3v4M16 3v4" {...stroke} />
      <path d="M10 14.5l4 4M14 14.5l-4 4" {...stroke} />
    </SvgIcon>
  );
}

export function IconReinscription({ size }) {
  return (
    <SvgIcon size={size}>
      <path d="M20 12a8 8 0 1 1-2.6-5.9" {...stroke} />
      <path d="M20 4v4h-4" {...stroke} />
      <path d="M9 12.5l2 2 4-4.5" {...stroke} />
    </SvgIcon>
  );
}

export function IconModules({ size }) {
  return (
    <SvgIcon size={size}>
      <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" {...stroke} />
      <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" {...stroke} />
      <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" {...stroke} />
      <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" {...stroke} />
    </SvgIcon>
  );
}

export function IconCommunication({ size }) {
  return (
    <SvgIcon size={size}>
      <path d="M4 5.5h16v10H12l-4.5 3.5v-3.5H4z" {...stroke} />
      <path d="M8 9h8M8 12h5" {...stroke} />
    </SvgIcon>
  );
}

export function IconTableauBord({ size }) {
  return (
    <SvgIcon size={size}>
      <rect x="3" y="3" width="7" height="9" rx="1.5" {...stroke} />
      <rect x="14" y="3" width="7" height="5" rx="1.5" {...stroke} />
      <rect x="14" y="12" width="7" height="9" rx="1.5" {...stroke} />
      <rect x="3" y="16" width="7" height="5" rx="1.5" {...stroke} />
    </SvgIcon>
  );
}

export function IconMenu({ size }) {
  return (
    <SvgIcon size={size}>
      <path d="M4 6h16M4 12h16M4 18h16" {...stroke} />
    </SvgIcon>
  );
}

export function IconFermer({ size }) {
  return (
    <SvgIcon size={size}>
      <path d="M6 6l12 12M18 6L6 18" {...stroke} />
    </SvgIcon>
  );
}

export function IconDeconnexion({ size }) {
  return (
    <SvgIcon size={size}>
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" {...stroke} />
      <path d="M16 17l5-5-5-5M21 12H9" {...stroke} />
    </SvgIcon>
  );
}

export function IconChevronBas({ size }) {
  return (
    <SvgIcon size={size}>
      <path d="M6 9l6 6 6-6" {...stroke} />
    </SvgIcon>
  );
}

export function IconMaison({ size }) {
  return (
    <SvgIcon size={size}>
      <path d="M3 10.5L12 3l9 7.5" {...stroke} />
      <path d="M5 9.5V21h14V9.5" {...stroke} />
    </SvgIcon>
  );
}

export function IconLogo({ size = 28 }) {
  // Monogramme « E » : trois traits sur un pavé, lisible dès 16 px.
  return (
    <SvgIcon size={size} label="Eduram">
      <rect x="2" y="2" width="20" height="20" rx="5.5" fill="currentColor" />
      <path
        d="M8.5 7h7M8.5 12h5.5M8.5 17h7M8.5 7v10"
        stroke="var(--logo-trait, #fff)"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
    </SvgIcon>
  );
}

[
  IconEleves,
  IconEnseignants,
  IconClasses,
  IconNotes,
  IconCoursDevoirs,
  IconPresence,
  IconSecurite,
  IconPaiement,
  IconEcole,
  IconParent,
  IconEleve,
  IconAgenda,
  IconRessources,
  IconDiscipline,
  IconBulletin,
  IconAbsence,
  IconReinscription,
  IconModules,
  IconCommunication,
  IconTableauBord,
  IconMenu,
  IconFermer,
  IconDeconnexion,
  IconChevronBas,
  IconMaison,
].forEach((Icon) => {
  Icon.propTypes = { size: PropTypes.number };
});
