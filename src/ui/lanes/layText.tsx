import type { ComponentChildren } from 'preact';
import { gutter } from './layout';
import type { TextLane, TextLanes } from './model';
import { SIDES, sizeFor, type Content, type Part } from './parts';
import { fitPair, keepSpaces, textWidth, whole, type Piece } from './text';

const pieces = ({ before, changed, after }: Piece, isMarked: boolean): ComponentChildren =>
  isMarked && changed ? (
    <>
      {keepSpaces(before)}
      <tspan className="changed">{keepSpaces(changed)}</tspan>
      {keepSpaces(after)}
    </>
  ) : (
    keepSpaces(before + changed + after)
  );

/** Short values explain themselves. In a longer one, the changed part is underlined. */
const LONG = 12;

export function layText({ old, new: now }: TextLanes, width: number, lane: number): Content {
  const isNarrow = width < 420;
  const left = gutter(width);
  // The value starts at the same place whether or not it differs, or the paper would tell early.
  const start = left + (isNarrow ? 38 : 74);
  const bend = isNarrow ? { from: left, to: left + 32 } : { from: left + 13, to: left + 65 };
  const sizes = lane > 50 ? [20, 16, 14] : [16, 14];
  const iconScale = lane > 50 ? 1.4 : 1;

  const lanes = [old, now];
  // "Input still" becomes "Still" when it would leave no room for the value.
  const isTight = width < 300;
  const leadOf = ({ lead = '' }: TextLane) =>
    isTight ? lead.replace(/^Input (.)/, (_, first: string) => first.toUpperCase()) : lead;
  const indent = Math.max(...lanes.map(({ icon }) => (icon ? 9 + 17 * iconScale : 0)));
  const lead = Math.max(...lanes.map((one) => textWidth(leadOf(one))));
  const room = width - start - indent - 8;
  const ems = Math.max(...lanes.map((one) => textWidth(one.text)));
  const size = sizeFor(ems + lead, room, sizes);
  const shown = fitPair(old.text, now.text, room / size - lead);
  const isMarked =
    lanes.some((one) => one.text.length > LONG) && !!(shown[0].before || shown[0].after);
  // A difference far into the text moves it to the left. That would tell early that there is one.
  const isLate = shown[0].before.startsWith('…') && !old.text.startsWith('…');
  const early = isLate ? fitPair(old.text, old.text, room / size - lead) : shown;
  const all = fitPair(old.text, now.text);

  return {
    bend,
    isCut: shown.some((piece, index) => whole(piece) !== whole(all[index]!)),
    parts: SIDES.flatMap((side, index): Part[] => {
      const one = lanes[index]!;
      const x = start + (one.icon ? 9 + 17 * iconScale : 0);
      const text = (y: number, marked: boolean, piece = shown[index]!) => (
        <text className={`out from s${size}`} x={x} y={y + size * 0.36}>
          {one.lead && <tspan>{keepSpaces(leadOf(one))}</tspan>}
          {pieces(piece, marked)}
        </text>
      );
      const part = { side, index: 0, x: width };
      const value: Part = {
        ...part,
        draw: (y) => (
          <>
            {one.icon && (
              <g transform={`translate(${start + 8} ${y}) scale(${iconScale})`}>
                <path className="icon" d={ICONS[one.icon]} />
              </g>
            )}
            {!isMarked && text(y, false)}
            {one.pile !== undefined && (
              <Pile
                count={one.pile}
                x={x + textWidth(whole(shown[index]!)) * size + 16}
                end={width - 8}
                y={y}
                lane={lane}
              />
            )}
          </>
        ),
      };
      if (!isMarked) return [value];
      return [
        value,
        { ...part, isUnmarked: true, draw: (y) => text(y, false, early[index]) },
        { ...part, isHot: true, draw: (y) => text(y, true) },
      ];
    }),
  };
}

const ICONS = {
  bell: 'M-7 5h14c-2-2-2-4-2-7a5 5 0 0 0-10 0c0 3 0 5-2 7zM-2 7.5h4',
  'bell-off': 'M-7 5h14c-2-2-2-4-2-7a5 5 0 0 0-10 0c0 3 0 5-2 7zM-2 7.5h4M-9-9L9 9',
  problem: 'M0-8L9 7H-9zM0-3v5M0 4.2v.6',
};

/** As many boxes as the number says, in one row or two. Too many for the lane are not drawn. */
function Pile(props: { count: number; x: number; end: number; y: number; lane: number }) {
  const { count, x, end, y, lane } = props;
  for (const rows of [1, 2]) {
    const side = lane * (rows === 1 ? 0.36 : 0.24);
    const step = side + (rows === 1 ? 5 : 3);
    const perRow = Math.floor((end - x + step - side) / step);
    if (count > perRow * rows) continue;
    const top = y - (rows * step - (step - side)) / 2;
    let path = '';
    for (let i = 0; i < count; i++) {
      const [left, up] = [x + (i % perRow) * step, top + Math.floor(i / perRow) * step];
      path += `M${left} ${up}h${side}v${side}h${-side}zM${left} ${up + side / 3}h${side}`;
    }
    return <path className="icon" d={path} />;
  }
  return null;
}
