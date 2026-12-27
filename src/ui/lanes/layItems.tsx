import type { Texts } from '../languages/types';
import { columns } from './layout';
import type { Item, ItemLanes } from './model';
import { SIDES, sizeFor, type Content, type Part, type Side } from './parts';
import { fit, fitPair, keepSpaces, textWidth, whole } from './text';

export function layItems(
  lanes: ItemLanes & { at: number | null },
  width: number,
  lane: number,
  t: Texts['lanes'],
): Content {
  const count = Math.max(lanes.old.length, lanes.new.length);
  const at = lanes.at;
  const cells = lanes.kind === 'marks' ? layMarks(count, width) : layCells(lanes, at, width);
  // Only the end of the list fits. It would tell at once that the lanes part late, so the list starts
  // to print from its beginning, as one that matches does, and is swapped when the lanes part.
  const isLate = at !== null && cells[0]!.index > 0;
  const parts: Part[] = isLate ? layStart(lanes.old, count, at, width) : [];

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
          draw: (y) => (
            <Hot
              lanes={lanes}
              isEmpty={isEmpty}
              cell={cell}
              y={y}
              lane={lane}
              nothing={t.nothing}
            />
          ),
        });
      }
      if (!item) continue;
      const radius = Math.min(lane * 0.27, cell.width * 0.42);
      parts.push({
        side,
        index: cell.index,
        x: cell.x,
        isHot: isLate && cell.index <= at,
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
            <CellText text={cell.texts[row]!} x={cell.x} y={y} size={cell.size} />
          ),
      });
    }
    if (lanes.kind === 'list') {
      for (const part of brackets(cells, row, items.length, at, side))
        parts.push({ ...part, isHot: isLate && part.index <= at });
    }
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
  const { long, short } = t.different(fit(lanes.each), (at ?? 0) + 1);
  const place = [long, short].find((text) => textWidth(text) * (lane > 50 ? 13.05 : 11.4) <= room);
  const isCut =
    lanes.kind === 'list' &&
    (cells.length < count ||
      cells.some(({ index, texts }) =>
        [lanes.old, lanes.new].some((items, row) => {
          const { text } = items[index] ?? {};
          return text !== undefined && texts[row]!.includes('…') && !text.includes('…');
        }),
      ));
  return { bend, parts, isCut, ...(place && { place }) };
}

/** The start of a list that parts at an item further on. Up to there, both lanes print the same. */
function layStart(items: Item[], count: number, at: number, width: number): Part[] {
  const cells = layCells({ kind: 'list', old: items, new: items, each: '' }, null, width);
  const early = cells.filter(({ index }) => index < at);
  return SIDES.flatMap((side, row) => [
    ...early.map(({ index, x, size, texts }): Part => ({
      side,
      index,
      x,
      isUnmarked: true,
      draw: (y) => <CellText text={texts[row]!} x={x} y={y} size={size} />,
    })),
    ...brackets(early, row, count, null, side).map((part) => ({ ...part, isUnmarked: true })),
  ]);
}

const CellText = ({ text, x, y, size }: { text: string; x: number; y: number; size: number }) => (
  <text className={`out s${size}`} x={x} y={y + 5}>
    {keepSpaces(text)}
  </text>
);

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

function Hot(props: {
  lanes: ItemLanes;
  isEmpty: boolean;
  cell: Cell;
  y: number;
  lane: number;
  nothing: string;
}) {
  const { lanes, isEmpty, cell, y, lane, nothing } = props;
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
      {isEmpty && width > 14 + textWidth(nothing) * 11 && (
        <text className="nothing" x={x} y={y + 5}>
          {nothing}
        </text>
      )}
    </>
  );
}

/** Yes is a filled disc with a tick, no is an open one with a bar. Very small ones are a tall and a low bar. */
export function Mark(props: {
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
