import type { ComponentChildren } from 'preact';
import { useRef } from 'preact/hooks';
import type { Sketch as SketchData } from '../../drawings';
import { useTexts } from '../language';
import type { Texts } from '../languages/types';
import { columns, gutter, type Columns } from './layout';
import { fit, keepSpaces, textWidth } from './text';
import { useSize } from './useSize';

export interface SketchProps {
  /** From `drawInput`. */
  sketch: SketchData;
  /** `evidence` is for the proof and the outage. The bench uses a lower drawing on small screens. */
  size?: 'bench' | 'evidence';
}

/** The input, drawn before Run. It shows only what the player typed and what the spec says. */
export function Sketch({ sketch, size = 'bench' }: SketchProps) {
  const t = useTexts().lanes;
  const paper = useRef<HTMLDivElement>(null);
  const { width, phone, docked, short } = useSize(paper);
  const compact = size === 'evidence' ? phone : docked || short;
  const drawn = width > 0 && draw(sketch, width, compact, t);
  return (
    <div className="sketch" ref={paper} aria-hidden="true">
      {drawn && <svg viewBox={`0 0 ${width} ${drawn.height}`}>{drawn.picture}</svg>}
    </div>
  );
}

interface Drawn {
  height: number;
  picture: ComponentChildren;
}

type Kind<Name> = Extract<SketchData, { kind: Name }>;

/** Free space at the right edge. The columns end there too. */
const EDGE = 10;
/** Widths of the 14px fonts, in pixels per em of `textWidth`. */
const CODE = 14;
const NAME = 11;

function draw(sketch: SketchData, width: number, compact: boolean, t: Texts['lanes']): Drawn {
  switch (sketch.kind) {
    case 'timeline':
      return timeline(sketch, width, compact);
    case 'bars':
      return bars(sketch, width, compact);
    case 'spans':
      return spans(sketch, width, compact);
    case 'dial':
      return dial(sketch, width, compact);
    case 'units':
      return units(sketch, width, compact);
    case 'cells':
      return cells(sketch, width, t);
  }
}

const fitted = (text: string, room: number, em = CODE) => keepSpaces(fit(text, room / em));

/**
 * Shows every label, or every second, third or later one when they are too wide for the columns. The
 * last one may be wider than its column and the edge, so it stands a little to the left then.
 */
function underColumns(labels: string[], { width: column, x }: Columns, width: number, y: number) {
  const widest = Math.max(...labels.map(textWidth)) * CODE;
  const placed = (step: number) =>
    labels.flatMap((label, index) => {
      if (index % step) return [];
      const text = fit(label, (column * step) / CODE);
      return [{ index, text, at: Math.min(x(index), width - 2 - (textWidth(text) * CODE) / 2) }];
    });
  let step = Math.max(1, Math.ceil((widest + 8) / column));
  let shown = placed(step);
  // Moving to the left must not end on the label before it.
  while (isTight(shown)) shown = placed(++step);
  return shown.map(({ index, text, at }) => (
    <text key={index} x={at} y={y}>
      {keepSpaces(text)}
    </text>
  ));
}

const isTight = (shown: { text: string; at: number }[]) =>
  shown.some(({ text, at }, index) => {
    const before = shown[index - 1];
    const room = ((textWidth(text) + textWidth(before?.text ?? '')) * CODE) / 2 + 4;
    return before !== undefined && at - before.at < room;
  });

/** A note such as "percentOff 10", left of the columns. Its value goes below when it is too wide. */
function Aside({ text, y, room }: { text: string; y: number; room: number }) {
  const cut = text.lastIndexOf(' ');
  if (textWidth(text) * NAME <= room || cut < 1) {
    return (
      <text className="name from" x={EDGE} y={y}>
        {fitted(text, room, NAME)}
      </text>
    );
  }
  return (
    <>
      <text className="name from" x={EDGE} y={y - 17}>
        {fitted(text.slice(0, cut), room, NAME)}
      </text>
      <text className="from" x={EDGE} y={y}>
        {fitted(text.slice(cut + 1), room)}
      </text>
    </>
  );
}

function timeline({ at, unit, ruler, aside }: Kind<'timeline'>, width: number, compact: boolean) {
  const height = compact ? 66 : 104;
  const across = columns(at.length, width);
  const { left, x: columnAt } = across;
  const start = Math.min(...at);
  const span = Math.max(Math.max(...at) - start, ruler ?? 0) || 1;
  const from = columnAt(0);
  const right = width - EDGE;
  // A few moments use a short line, so that each one stays near its own column.
  const end = Math.min(
    right - 6,
    Math.max(columnAt(at.length - 1) + (at.length < 4 ? 40 : 0), from + 120),
  );
  const x = (time: number) => from + ((time - start) / span) * (end - from);
  const axis = compact ? 22 : 34;
  const foot = height - 15;
  return {
    height,
    picture: (
      <>
        {!!ruler && (
          <Ruler
            length={((end - from) * ruler) / span}
            text={`${ruler} ${unit}`}
            right={right}
            y={compact ? 8 : 13}
            avoid={at.map(x)}
          />
        )}
        <path className="line" d={`M${from - 8} ${axis}H${end + 8}`} />
        {at.map((time, index) => {
          const [top, bottom] = [x(time), columnAt(index)];
          const bend = (foot - 12 - axis) / 2;
          return (
            <g key={index}>
              <path
                className="fine"
                d={`M${top} ${axis}C${top} ${axis + bend} ${bottom} ${foot - 12 - bend} ${bottom} ${foot - 12}`}
              />
              <circle className="dot" cx={top} cy={axis} r={4} />
            </g>
          );
        })}
        {underColumns(at.map(String), across, width, foot + 3)}
        {aside && <Aside text={aside} y={foot + 3} room={left - EDGE - 2} />}
      </>
    ),
  };
}

/**
 * A length from the spec, like the scale on a map. It stands at the right edge, away from the line,
 * and moves a little if an end would stand exactly above a moment: it measures nothing by itself.
 */
function Ruler(props: { length: number; text: string; right: number; y: number; avoid: number[] }) {
  const { length, text, right, y, avoid } = props;
  const clear = (shift: number) =>
    Math.min(
      ...avoid.flatMap((x) =>
        [right - shift, right - shift - length].map((end) => Math.abs(end - x)),
      ),
    );
  const shifts = [0, 2, 4, 6, 8, 10, 12];
  const shift =
    shifts.find((one) => clear(one) >= 5) ??
    shifts.reduce((best, one) => (clear(one) > clear(best) ? one : best));
  const [from, to] = [right - shift - length, right - shift];
  const label = textWidth(text) * CODE + 10;
  const isInside = length > label + 16;
  const middle = (from + to) / 2;
  return (
    <>
      <path
        className="line"
        d={
          `M${from} ${y - 4}v8M${to} ${y - 4}v8M${from} ${y}` +
          (isInside ? `H${middle - label / 2}M${middle + label / 2} ${y}H${to}` : `H${to}`)
        }
      />
      <text
        className={isInside ? 'scale' : 'scale to'}
        x={isInside ? middle : from - 6}
        y={y + 4.5}
      >
        {keepSpaces(fit(text))}
      </text>
    </>
  );
}

function bars({ values, aside }: Kind<'bars'>, width: number, compact: boolean): Drawn {
  const height = compact ? 66 : 104;
  const across = columns(values.length, width);
  const { left, width: column, x } = across;
  const low = Math.min(0, ...values);
  const high = Math.max(0, ...values);
  const base = height - 22;
  const y = (value: number) => base - ((value - low) / (high - low || 1)) * (base - 6);
  const thick = Math.min(column * 0.6, 34);
  return {
    height,
    picture: (
      <>
        {values.map((value, index) => (
          <rect
            key={index}
            className="fill"
            x={x(index) - thick / 2}
            y={Math.min(y(value), y(0))}
            width={thick}
            height={Math.max(Math.abs(y(value) - y(0)), 1.5)}
          />
        ))}
        {underColumns(values.map(String), across, width, height - 5)}
        <path className="line" d={`M${left} ${y(0)}H${width - EDGE}`} />
        {aside && <Aside text={aside} y={height - 5} room={left - EDGE - 2} />}
      </>
    ),
  };
}

function spans({ list }: Kind<'spans'>, width: number, compact: boolean): Drawn {
  const height = compact ? 66 : 104;
  const low = Math.min(...list.map(([start]) => start));
  const high = Math.max(...list.map(([, end]) => end));
  const x = (value: number) => 12 + ((value - low) / (high - low || 1)) * (width - 24);
  const row = Math.min(20, (height - 26) / list.length);
  const base = height - 19;
  return {
    height,
    picture: (
      <>
        {list.map(([start, end], index) => (
          <rect
            key={index}
            className="fill"
            x={x(start)}
            y={5 + index * row}
            width={Math.max(x(end) - x(start), 2)}
            height={row * 0.74}
          />
        ))}
        <path className="line" d={`M8 ${base}H${width - 8}`} />
        <text className="from" x={8} y={height - 4}>
          {fitted(String(low), width / 2 - 14)}
        </text>
        <text className="to" x={width - 8} y={height - 4}>
          {fitted(String(high), width / 2 - 14)}
        </text>
      </>
    ),
  };
}

/** Marks with a hand are the clock's hand. The others get a dot, a ring, then squares. */
function dial({ of, marks }: Kind<'dial'>, width: number, compact: boolean): Drawn {
  const row = compact ? 23 : 26;
  const height = Math.max(compact ? 92 : 112, marks.length * row + 12);
  const radius = (compact ? 92 : 112) / 2 - 15;
  const [cx, cy] = [radius + 34, height / 2];
  const point = (value: number, distance: number) => {
    const angle = (value / of) * 2 * Math.PI - Math.PI / 2;
    return `${(cx + Math.cos(angle) * distance).toFixed(1)} ${(cy + Math.sin(angle) * distance).toFixed(1)}`;
  };
  const isNear = (step: number) =>
    marks.some(({ at, hand }) => {
      const away = Math.abs(at - step);
      return !hand && Math.min(away, of - away) < of / 12;
    });
  const ticks = of <= 60 ? Array.from({ length: of }, (_, step) => step) : [];
  const quarters = [0, of / 4, of / 2, (of * 3) / 4].filter(Number.isInteger);

  const others = marks.filter(({ hand }) => !hand);
  const mark = (index: number, hand?: boolean): ComponentChildren => {
    if (hand) return <path className="hand" d="M-6 0H7" />;
    if (index === 0) return <circle className="dot" r={5.5} />;
    if (index === 1) return <circle className="ring" r={7.5} />;
    return (
      <rect
        className="ring"
        x={-9 - index}
        y={-9 - index}
        width={18 + 2 * index}
        height={18 + 2 * index}
      />
    );
  };
  const legend = cx + radius + 42;
  const names = Math.min(Math.max(...marks.map(({ label }) => textWidth(label))) * NAME, width / 4);
  return {
    height,
    picture: (
      <>
        <circle className="line" cx={cx} cy={cy} r={radius} />
        <path
          className="line"
          d={ticks
            .map(
              (step) =>
                `M${point(step, radius)}L${point(step, radius - (quarters.includes(step) ? 8 : 4))}`,
            )
            .join('')}
        />
        {quarters
          .filter((step) => !isNear(step))
          .map((step) => (
            <text
              key={step}
              className="scale"
              transform={`translate(${point(step, radius + 9)})`}
              y={4.5}
            >
              {step}
            </text>
          ))}
        {marks.map(({ at, label, hand }, index) => {
          const y = cy + (index - (marks.length - 1) / 2) * row;
          const shape = mark(
            others.findIndex((one) => one === marks[index]),
            hand,
          );
          return (
            <g key={index}>
              {hand ? (
                <path className="hand" d={`M${cx} ${cy}L${point(at, radius - 13)}`} />
              ) : (
                <g transform={`translate(${point(at, radius)})`}>{shape}</g>
              )}
              <g transform={`translate(${legend} ${y})`}>
                {shape}
                <text className="name from" x={18} y={5}>
                  {fitted(label, names + 1, NAME)}
                </text>
                <text className="big from" x={30 + names} y={5.5}>
                  {fitted(String(at), width - legend - names - 40, 16)}
                </text>
              </g>
            </g>
          );
        })}
        {marks.some(({ hand }) => hand) && <circle className="dot" cx={cx} cy={cy} r={4} />}
      </>
    ),
  };
}

function units(sketch: Kind<'units'>, width: number, compact: boolean): Drawn {
  const { count, sizes, unit, container } = sketch;
  const step = compact ? 9 : 13;
  const row = Math.max(16, Math.min(24, ((compact ? 72 : 112) - 24) / sizes.length));
  const height = Math.max(compact ? 72 : 112, 26 + sizes.length * row);
  const left = compact ? 124 : 176;
  const things = `${count} ${unit}`;
  // All containers use one scale, so their lengths can be compared.
  const scale = Math.min(step, (width - left - 44) / Math.max(...sizes));
  return {
    height,
    picture: (
      <>
        <text className="name from" x={EDGE} y={15}>
          {fitted(things, left - EDGE - 10, NAME)}
        </text>
        {Array.from({ length: count }, (_, index) => (
          <circle
            key={index}
            className="dot"
            cx={15 + (index % 10) * step}
            cy={27 + Math.floor(index / 10) * step * (compact ? 0.85 : 1)}
            r={step * 0.32}
          />
        ))}
        <text className="name from" x={left} y={15}>
          {fitted(container, width - left - EDGE, NAME)}
        </text>
        {sizes.map((size, index) => {
          const y = 22 + index * row;
          const tall = row - 4;
          const lines = Array.from(
            { length: size - 1 },
            (_, k) => `M${left + (k + 1) * scale} ${y}v${tall}`,
          );
          return (
            <g key={index}>
              <rect className="box" x={left} y={y} width={size * scale} height={tall} />
              {scale > 3 && <path className="fine" d={lines.join('')} />}
              <text className="from" x={left + size * scale + 8} y={y + tall / 2 + 4.8}>
                {size}
              </text>
            </g>
          );
        })}
      </>
    ),
  };
}

const ROW = 26;
const MAX_CELL = 24;

function cells({ rows }: Kind<'cells'>, width: number, t: Texts['lanes']): Drawn {
  const left = gutter(width);
  const right = width - EDGE;
  return {
    height: rows.length * ROW + 8,
    picture: rows.map(({ name, items }, index) => {
      const y = 6 + index * ROW;
      const shown: ComponentChildren[] = [];
      let x = left;
      for (const [n, item] of items.entries()) {
        const rest = items.length - n;
        const more = textWidth(t.more(rest)) * CODE + 6;
        const room = right - x - 14 - (rest > 1 ? more : 0);
        const text = fit(item, Math.max(3, Math.min(MAX_CELL * 0.605, room / CODE)));
        const cell = textWidth(text) * CODE + 12;
        const isCramped = text !== item && text.length < 8;
        if (n > 0 && (isCramped || x + cell + (rest > 1 ? more : 0) > right)) {
          shown.push(
            <text key="more" className="scale from" x={x + 3} y={y + 15.5}>
              {keepSpaces(t.more(rest))}
            </text>,
          );
          break;
        }
        shown.push(
          <g key={n}>
            <rect className="box" x={x} y={y} width={cell} height={21} />
            <text x={x + cell / 2} y={y + 15.5}>
              {keepSpaces(text)}
            </text>
          </g>,
        );
        x += cell + 5;
      }
      return (
        <g key={index}>
          <text className="name from" x={EDGE} y={y + 15.5}>
            {fitted(name, left - EDGE - 2, NAME)}
          </text>
          {items.length ? (
            shown
          ) : (
            <text className="scale from" x={left} y={y + 15.5}>
              {keepSpaces(t.emptyList)}
            </text>
          )}
        </g>
      );
    }),
  };
}
