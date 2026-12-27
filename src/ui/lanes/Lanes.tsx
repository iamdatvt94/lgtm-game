import type { ComponentChildren, RefObject } from 'preact';
import { useMemo, useRef } from 'preact/hooks';
import type { Drawing } from '../../drawings';
import { useTexts } from '../language';
import type { Texts } from '../languages/types';
import { gutter, timing, type Timing } from './layout';
import { layItems, Mark } from './layItems';
import { layText } from './layText';
import { lanesOf } from './model';
import type { Lanes as LanesPrint, LanesResult } from './model';
import { SIDES, type Bend, type Content, type Side } from './parts';
import { fit, textWidth } from './text';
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
  /** Where a key or a press skips the printing. Without it, anywhere on the page. */
  skipIn?: RefObject<HTMLElement | null> | undefined;
}

/**
 * The two carbon copies: what the old code returned on canary, and the new code on mint. They are
 * joined while they agree, and part at the first difference. A key or a press skips to the end.
 *
 * They are only a picture. Who shows them also says the result in words, and shows the full text when
 * the picture has `data-cut`.
 */
export function Lanes(props: LanesProps) {
  const { result, drawing, size = 'bench', play = false, skipIn, ...events } = props;
  const t = useTexts().lanes;
  const paper = useRef<HTMLDivElement>(null);
  const { width, phone, short } = useSize(paper);
  const large = size === 'evidence';
  const lane = large ? (phone ? 34 : 56) : phone ? 30 : short ? 35 : 44;

  const run = useMemo(() => {
    if (!result) return null;
    const lanes = lanesOf(result, drawing, t);
    const count = lanes.kind === 'text' ? 1 : Math.max(lanes.old.length, lanes.new.length);
    return {
      of: result,
      lanes,
      timing: timing(count, lanes.at),
      splits: lanes.at !== null,
    };
  }, [result, drawing, t]);
  // Another language draws the lanes again, as another size does. The print goes on where it was.
  const layout = `${width} ${lane} ${t.oldCode}`;
  const printing = usePrinting(paper, play ? run : null, layout, events, skipIn);

  const lanes = run?.lanes;
  const content = lanes && width > 0 ? layOut(lanes, width, lane, t) : null;
  const state = !run ? 'blank' : printing ? 'printing' : run.splits ? 'split' : 'match';
  return (
    <div
      className={large && !phone ? 'lanes large' : 'lanes'}
      data-state={state}
      data-cut={content?.isCut || undefined}
    >
      <div className="lanes-paper" ref={paper} aria-hidden="true">
        {width > 0 && <Copies {...{ run, content, width, lane, t }} isPrinting={printing} />}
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

const layOut = (lanes: LanesPrint, width: number, lane: number, t: Texts['lanes']): Content =>
  lanes.kind === 'text' ? layText(lanes, width, lane) : layItems(lanes, width, lane, t);

const HOLES = 16;
const DASH = 8;

function Copies(props: {
  run: Run | null;
  content: Content | null;
  width: number;
  lane: number;
  isPrinting: boolean;
  t: Texts['lanes'];
}) {
  const { run, content, width, lane, isPrinting, t } = props;
  const gap = Math.round(lane * 0.62);
  // Whole numbers, so that the edges of the paper are sharp.
  const middle = Math.ceil(lane + gap / 2 + 2);
  const height = middle * 2;
  const holes = lane > 36;

  const at = run?.lanes.at ?? null;
  const bend = at === null || !content ? null : content.bend;

  /** How far the paper has moved from the perforation. */
  const lift = (x: number) => {
    if (!bend) return 0;
    const along = Math.min(1, Math.max(0, (x - bend.from) / (bend.to - bend.from)));
    return (gap / 2) * along * along * (3 - 2 * along);
  };
  // Every part has its own small group, so that only `transform` changes when the lanes part.
  const moved = (side: Side, x: number, key: string | number, children: ComponentChildren) => {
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

  const room = gutter(width) - 12;
  const paper = (side: Side) => {
    const name = side < 0 ? t.oldCode : t.newCode;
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
        <text className="name from" x={7} y={side * line + 4.5} {...squeezed(name, room, lane)}>
          {name}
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

/** The name of a lane stands before the values. In some languages it is long, and then narrower. */
const squeezed = (name: string, room: number, lane: number) =>
  textWidth(name) * (lane > 50 ? 12.6 : 11) > room
    ? { textLength: room, lengthAdjust: 'spacingAndGlyphs' as const }
    : {};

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
