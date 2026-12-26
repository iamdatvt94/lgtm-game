import { useMemo, useRef, type ReactNode } from 'react';
import type { Drawing } from '../../drawings';
import { columns, gutter, timing, type Timing } from './layout';
import { describeResult, lanesOf } from './model';
import type { ItemLanes, Lanes as LanesPrint, LanesResult, TextLane, TextLanes } from './model';
import { fit, fitPair, keepSpaces, textWidth, whole, type Piece } from './text';
import { usePrinting, type PrintingEvents } from './usePrinting';
import { useSize } from './useSize';

export interface LanesProps extends PrintingEvents {
  /** What the sandbox returned, or `null` for blank paper. A new object is a new run. */
  result: LanesResult | null;
  /** The puzzle's own drawing, if it has one. */
  drawing?: Drawing | undefined;
  /** `evidence` is for the proof and the outage: taller, and with a key for the marks. */
  size?: 'bench' | 'evidence';
  /** Prints the result item by item. Without it, the final state shows at once. */
  play?: boolean;
}

/**
 * The two carbon copies: what the old code returned on canary, and the new code on mint. They are
 * joined while they agree, and part at the first difference. Any key or press skips to the end.
 */
export function Lanes({ result, drawing, size = 'bench', play = false, ...events }: LanesProps) {
  const paper = useRef<HTMLDivElement>(null);
  const { width, phone, short } = useSize(paper);
  const large = size === 'evidence';
  const lane = large ? (phone ? 34 : 56) : phone ? 30 : short ? 35 : 44;

  const run = useMemo(() => {
    if (!result) return null;
    const lanes = lanesOf(result, drawing);
    const count = lanes.kind === 'text' ? 1 : Math.max(lanes.old.length, lanes.new.length);
    return {
      of: result,
      lanes,
      timing: timing(count, lanes.at),
      splits: lanes.at !== null,
      said: describeResult(result, drawing),
    };
  }, [result, drawing]);
  const printing = usePrinting(paper, play ? run : null, `${width} ${lane}`, events);

  const lanes = run?.lanes;
  const state = !run ? 'blank' : printing ? 'printing' : run.splits ? 'split' : 'match';
  return (
    <div className={large && !phone ? 'lanes large' : 'lanes'} data-state={state}>
      <p className="lanes-said">{run?.said}</p>
      <div className="lanes-paper" ref={paper} aria-hidden="true">
        {width > 0 && <Copies run={run} width={width} lane={lane} isPrinting={printing} />}
      </div>
      {large && lanes?.kind === 'marks' && (
        <div className="lanes-key" aria-hidden="true">
          <span>
            <svg viewBox="-9 -9 18 18">
              <Mark on x={0} y={0} radius={8} />
            </svg>
            {fit(lanes.yes!, MAX_KEY)}
          </span>
          <span>
            <svg viewBox="-9 -9 18 18">
              <Mark x={0} y={0} radius={8} />
            </svg>
            {fit(lanes.no!, MAX_KEY)}
          </span>
        </div>
      )}
    </div>
  );
}

/** In ems. */
const MAX_KEY = 15;

interface Run {
  lanes: LanesPrint;
  timing: Timing;
}

/** -1 is the old code, above the perforation. 1 is the new code, below it. */
type Side = -1 | 1;
const SIDES: Side[] = [-1, 1];

/** Where the paper bends: joined up to `from`, and fully parted at `to`. */
interface Bend {
  from: number;
  to: number;
}

const HOLES = 16;
const DASH = 8;

function Copies(props: { run: Run | null; width: number; lane: number; isPrinting: boolean }) {
  const { run, width, lane, isPrinting } = props;
  const gap = Math.round(lane * 0.62);
  // Whole numbers, so that the edges of the paper are sharp.
  const middle = Math.ceil(lane + gap / 2 + 2);
  const height = middle * 2;
  const holes = lane > 36;

  const content =
    run &&
    (run.lanes.kind === 'text'
      ? layText(run.lanes, width, lane)
      : layItems(run.lanes, width, lane));
  const at = run?.lanes.at ?? null;
  const bend = at === null || !content ? null : content.bend;

  /** How far the paper has moved from the perforation. */
  const lift = (x: number) => {
    if (!bend) return 0;
    const along = Math.min(1, Math.max(0, (x - bend.from) / (bend.to - bend.from)));
    return (gap / 2) * along * along * (3 - 2 * along);
  };
  // Every part has its own small group, so that only `transform` changes when the lanes part.
  const moved = (side: Side, x: number, key: string | number, children: ReactNode) => {
    const by = side * lift(x);
    return (
      <g key={key} transform={`translate(0 ${by})`}>
        <g data-from={by ? `translateY(${-by}px)` : undefined}>{children}</g>
      </g>
    );
  };
  const holesBetween = (side: Side, from: number, to: number) => {
    const all: number[] = [];
    for (let x = 8; holes && x < width - 4; x += HOLES) if (x >= from && x < to) all.push(x);
    return all.map((x) => (
      <circle key={x} className="machine" cx={x} cy={side * (lane - 6)} r={2} />
    ));
  };
  // Away from the holes, so that the text stands in the middle of the clear paper.
  const line = lane / 2 - (holes ? 3 : 0);

  const paper = (side: Side) => {
    const colour = side < 0 ? 'old' : 'new';
    const top = side < 0 ? -lane : 0;
    const joined = bend ? bend.to : width;
    const curve = bend && ((overlap: number) => curveOf(bend, (x) => side * lift(x), overlap));
    return (
      <g key={side}>
        <rect className={colour} x={0} y={top} width={joined} height={lane} />
        {holesBetween(side, 0, bend ? bend.from : width)}
        <path className="perforation" d={`M0 0H${joined}`} />
        {curve && (
          <>
            {/* The bend is a straight piece, more paper outside it, and the machine showing inside. */}
            <g transform={`translate(0 ${side * lane})`}>
              <path className={colour} data-from="scaleY(0)" d={curve(side)} />
            </g>
            <path className="machine" data-from="scaleY(0)" d={curve(side)} />
            {holesBetween(side, bend.from, bend.to).map((hole) =>
              moved(side, Number(hole.key), hole.key!, hole),
            )}
            {moved(
              side,
              width,
              'far',
              <>
                <rect
                  className={colour}
                  x={bend.to}
                  y={top}
                  width={width - bend.to}
                  height={lane}
                />
                {holesBetween(side, bend.to, width)}
                <path className="perforation" d={`M${bend.to - (bend.to % DASH)} 0H${width}`} />
              </>,
            )}
          </>
        )}
        <text className="name from" x={7} y={side * line + 4.5}>
          {side < 0 ? 'Old code' : 'New code'}
        </text>
      </g>
    );
  };

  const place = bend && content?.place;
  return (
    <svg viewBox={`0 0 ${width} ${height}`}>
      <g transform={`translate(0 ${middle})`}>
        {SIDES.map(paper)}
        {run &&
          content?.parts.map(({ side, index, x, draw, isHot, isUnmarked }, key) => {
            if (isUnmarked && !isPrinting) return null;
            const drawn = moved(side, x, 0, draw(side * line));
            return (
              <g key={key} data-show={isHot ? run.timing.split : run.timing.shows(index)}>
                {isUnmarked ? (
                  <g className="unmarked" data-hide={run.timing.split}>
                    {drawn}
                  </g>
                ) : (
                  drawn
                )}
              </g>
            );
          })}
        {place && (
          <text className="place from" x={bend!.to + 6} y={5} data-show={run!.timing.end}>
            {place}
          </text>
        )}
      </g>
    </svg>
  );
}

/** The edge of the paper, and the straight line it left. */
function curveOf({ from, to }: Bend, y: (x: number) => number, side: number): string {
  const steps = 12;
  let path = `M${from} 0`;
  for (let i = 1; i <= steps; i++) {
    const x = from + ((to - from) * i) / steps;
    path += `L${x} ${y(x).toFixed(2)}`;
  }
  // A little further than the straight line, or a thin line would show between the two.
  return `${path}V${-side}H${from + (to - from) / 4}V0Z`;
}

/** Something printed on a lane at `x`. `draw` gets the middle of the lane. */
interface Part {
  side: Side;
  /** The item it prints with. */
  index: number;
  x: number;
  draw: (y: number) => ReactNode;
  /** Marks the difference, so it appears when the lanes part. */
  isHot?: boolean;
  /** Stands in for a hot part until the lanes part, so that nothing is marked early. */
  isUnmarked?: boolean;
}

interface Content {
  bend: Bend;
  parts: Part[];
  /** Says which item differs, if there is room. */
  place?: string;
}

/** `size` for text of this many ems in `room`: the largest that fits, else the smallest. */
const sizeFor = (ems: number, room: number, sizes: number[]): number =>
  sizes.find((size) => ems * size <= room) ?? sizes.at(-1)!;

const pieces = ({ before, changed, after }: Piece, isMarked: boolean): ReactNode =>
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

function layText({ old, new: now }: TextLanes, width: number, lane: number): Content {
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

  return {
    bend,
    parts: SIDES.flatMap((side, index): Part[] => {
      const one = lanes[index]!;
      const x = start + (one.icon ? 9 + 17 * iconScale : 0);
      const text = (y: number, marked: boolean) => (
        <text className={`out from s${size}`} x={x} y={y + size * 0.36}>
          {one.lead && <tspan>{keepSpaces(leadOf(one))}</tspan>}
          {pieces(shown[index]!, marked)}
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
        { ...part, isUnmarked: true, draw: (y) => text(y, false) },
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

function layItems(lanes: ItemLanes & { at: number | null }, width: number, lane: number): Content {
  const count = Math.max(lanes.old.length, lanes.new.length);
  const at = lanes.at;
  const cells = lanes.kind === 'marks' ? layMarks(count, width) : layCells(lanes, at, width);
  const parts: Part[] = [];

  for (const [row, side] of SIDES.entries()) {
    const items = row === 0 ? lanes.old : lanes.new;
    // The marked item comes last, on top of its neighbours when there are many.
    const order = [...cells].sort((a, b) => Number(a.index === at) - Number(b.index === at));
    for (const cell of order) {
      const item = items[cell.index];
      if (cell.index === at) {
        const isEmpty = !item;
        parts.push({
          side,
          index: at,
          x: cell.x,
          isHot: true,
          draw: (y) => <Hot lanes={lanes} isEmpty={isEmpty} cell={cell} y={y} lane={lane} />,
        });
      }
      if (!item) continue;
      const radius = Math.min(lane * 0.27, cell.width * 0.42);
      parts.push({
        side,
        index: printsWith(cell, cells[0]!, at),
        x: cell.x,
        draw: (y) =>
          lanes.kind === 'marks' ? (
            <Mark
              on={item.on}
              x={cell.x}
              y={y}
              radius={cell.index === at ? Math.max(radius, HOT_MARK) : radius}
              width={cell.width}
            />
          ) : (
            <text className={`out s${cell.size}`} x={cell.x} y={y + 5}>
              {keepSpaces(cell.texts[row]!)}
            </text>
          ),
      });
    }
    if (lanes.kind === 'list') parts.push(...brackets(cells, row, items.length, at, side));
  }

  const first = (at === null ? undefined : cells.find(({ index }) => index === at)) ?? cells[0]!;
  // The paper bends just before the item that differs, and is flat again under it.
  const ease = Math.min(40, Math.max(18, first.width));
  const cut = first.x - first.width / 2;
  const bend = {
    from: Math.round(Math.max(0, cut - ease * 0.7)),
    to: Math.round(cut + ease * 0.3),
  };
  const room = width - bend.to - 10;
  const name = `${fit(lanes.each)} ${(at ?? 0) + 1}`;
  const place = [`Different from ${name}`, name.charAt(0).toUpperCase() + name.slice(1)].find(
    (text) => text.length * (lane > 50 ? 7.9 : 6.9) <= room,
  );
  return { bend, parts, ...(place && { place }) };
}

/**
 * When only the end of a list fits, its first cell prints at the start, as in every other list. The
 * cell that differs still waits for its turn.
 */
const printsWith = (cell: Cell, first: Cell, at: number | null): number =>
  cell === first && cell.index !== at ? 0 : cell.index;

/** The smallest radius at which the two marks are easy to tell apart. */
const HOT_MARK = 7;

interface Cell {
  index: number;
  x: number;
  width: number;
  size: number;
  /** What the old and the new lane print here. */
  texts: [string, string];
}

const NO_TEXT: [string, string] = ['', ''];

function layMarks(count: number, width: number): Cell[] {
  const { x, width: column } = columns(count, width);
  return Array.from({ length: count }, (_, index) => ({
    index,
    x: x(index),
    width: column,
    size: 16,
    texts: NO_TEXT,
  }));
}

const PADDING = 14;
/** Room for a bracket beside a cell. */
const BRACKET = 12;

/**
 * Cells of a list. They share the columns of the input if every text fits there. Otherwise each is as
 * wide as its text, and a list that is still too long shows the part with the first difference.
 */
function layCells({ old, new: now }: ItemLanes, at: number | null, width: number): Cell[] {
  const count = Math.max(old.length, now.length);
  const grid = columns(count, width);
  const texts = (index: number, max?: number): [string, string] => {
    const [a, b] = [old[index]?.text, now[index]?.text];
    const pair = fitPair(a ?? b ?? '', b ?? a ?? '', max);
    return [whole(pair[0]), whole(pair[1])];
  };
  const all = Array.from({ length: count }, (_, index) => texts(index));
  const widest = (pair: string[]) => Math.max(...pair.map(textWidth));
  for (const size of [16, 14]) {
    if (all.every((pair) => widest(pair) * size + PADDING <= grid.width)) {
      return all.map((pair, index) => ({
        index,
        x: grid.x(index),
        // As narrow as its text, so that a frame around it is, too.
        width: Math.min(grid.width, Math.max(68, widest(pair) * size + PADDING)),
        size,
        texts: pair,
      }));
    }
  }

  const from = grid.left + BRACKET + 4;
  const to = width - BRACKET;
  const limit = (to - from - 2 * PADDING) * (count > 1 ? 0.7 : 1);
  const total = all.reduce((ems, pair) => ems + widest(pair), 0);
  const size = sizeFor(total, to - from - count * PADDING, [16, 14]);
  const widths = all.map((pair) => Math.max(26, Math.min(widest(pair) * size + PADDING, limit)));
  const sum = (start: number, end: number) =>
    widths.slice(start, end).reduce((total, one) => total + one, 0);
  const target = at ?? 0;
  let first = 0;
  while (first < target && sum(first, target + 1) + (first ? PADDING : 0) > to - from - PADDING)
    first++;
  let last = target + 1;
  const start = from + (first ? PADDING : 0);
  while (last < count && start + sum(first, last + 1) + (last + 1 < count ? PADDING : 0) <= to)
    last++;
  return widths.slice(first, last).map((one, offset) => ({
    index: first + offset,
    x: start + sum(first, first + offset) + one / 2,
    width: one,
    size,
    texts: texts(first + offset, (one - PADDING) / size + 0.01),
  }));
}

/** `[` and `]` around a list, or `…` where a part of it is not shown. */
function brackets(cells: Cell[], row: number, length: number, at: number | null, side: Side) {
  const own = cells.filter(({ index }) => index < length);
  const [first, last] = [own[0], own.at(-1)];
  if (!first || !last) return [];
  /** Close to the text, or outside the frame of the cell that differs. */
  const beside = (cell: Cell, direction: Side) =>
    cell.x +
    direction *
      (cell.index === at ? cell.width / 2 + 3 : (textWidth(cell.texts[row]!) * cell.size) / 2 + 7);
  const sign = (text: string, cell: Cell, direction: Side, index: number): Part => {
    const x = beside(cell, direction);
    return {
      side,
      index,
      x,
      draw: (y) => (
        <text
          className={`out bracket ${direction < 0 ? 'to' : 'from'}`}
          x={x - direction * 4}
          y={y + 5}
        >
          {text}
        </text>
      ),
    };
  };
  return [
    sign(first.index > 0 ? '[…' : '[', first, -1, 0),
    sign(last.index === length - 1 ? ']' : '…', last, 1, last.index),
  ];
}

function Hot(props: { lanes: ItemLanes; isEmpty: boolean; cell: Cell; y: number; lane: number }) {
  const { lanes, isEmpty, cell, y, lane } = props;
  const { x, width } = cell;
  if (lanes.kind === 'marks') {
    const radius = Math.max(Math.min(lane * 0.27, width * 0.42), HOT_MARK) + 4.5;
    return <circle className={isEmpty ? 'hot empty' : 'hot'} cx={x} cy={y} r={radius} />;
  }
  const height = lane * 0.64;
  return (
    <>
      <rect
        className={isEmpty ? 'hot empty' : 'hot'}
        x={x - width / 2 + 3}
        y={y - height / 2}
        width={width - 6}
        height={height}
      />
      {isEmpty && width > 62 && (
        <text className="nothing" x={x} y={y + 5}>
          nothing
        </text>
      )}
    </>
  );
}

/** Yes is a filled disc with a tick, no is an open one with a bar. Very small ones are a tall and a low bar. */
function Mark(props: {
  on?: boolean | undefined;
  x: number;
  y: number;
  radius: number;
  width?: number;
}) {
  const { on, x, y, radius, width = 0 } = props;
  if (radius < 5) {
    const height = on ? 16 : 3;
    return (
      <rect
        className="yes"
        x={x - width * 0.32}
        y={y + 8 - height}
        width={width * 0.64}
        height={height}
      />
    );
  }
  const q = radius * 0.45;
  return on ? (
    <>
      <circle className="yes" cx={x} cy={y} r={radius} />
      <path className="tick" d={`M${x - q} ${y}l${q * 0.8} ${q * 0.8}L${x + q} ${y - q * 0.8}`} />
    </>
  ) : (
    <>
      <circle className="no" cx={x} cy={y} r={radius - 0.75} />
      <path className="dash" d={`M${x - q} ${y}h${2 * q}`} />
    </>
  );
}
