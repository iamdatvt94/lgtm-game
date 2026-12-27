interface Props {
  name: string;
  health: number;
  ended: boolean | undefined;
}

/** Left edge, top and width. The last ones go dark first, and the office on top never does. */
const ROOMS = [
  [220, 17, 76], [220, 44, 76], [114, 71, 56], [145, 44, 69], [238, 71, 58], [176, 71, 56],
] as const; // prettier-ignore

/** The company as a paper cut-out. It stands in for the 3D picture, at any size. */
export function StillCompany({ name, health, ended }: Props) {
  // As in 3D: the first room fails just under half health, and only the office outlives the money.
  const dark = ended && health === 0 ? 5 : Math.min(5, Math.ceil((0.42 - health) / 0.085));
  return (
    <svg viewBox="0 0 400 100" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <path fill="#1c4a40" d="M24 94V58h28V40h30v26h22v28zM300 94V24h26v22h22v22h28v26z" />
      <circle cx="98" cy="22" r="9" fill="#ece6c4" />
      <path fill="#f6f1e1" d="M88 94h236v2H88z" />
      <path fill="#f7dd7a" d="M90 96h236v2H90z" />
      <path fill="#f2b3bb" d="M92 98h236v2H92z" />
      <path fill="#14302a" stroke="#8ea39b" d="M110 94V68h30V41h76V14h84v80z" />
      {ROOMS.map(([x, y, width], index) => (
        <g key={index}>
          <path
            fill={index < ROOMS.length - dark ? '#f0b968' : '#1f3d36'}
            d={`M${x} ${y}h${width}v20h-${width}z`}
          />
          <path fill="#24403a" d={`M${x + 12} ${y + 5}h8v5h-8zm-1 6h10v9h-10zm18 3h18v6h-18z`} />
        </g>
      ))}
      <text x="212" y="37" text-anchor="end" fill="#ffe3a0" font-size="13" font-weight="700">
        {name}
      </text>
    </svg>
  );
}
