import type { Comparison } from '../../game/comparison';

export function ComparisonTable({ comparison }: { comparison: Comparison }) {
  const { input, expected, actual, mutation } = comparison;
  return (
    <dl className="comparison">
      <Row label="Input" value={input} />
      <Row label="Expected" value={expected} />
      <Row label="Actual" value={actual} differs={actual !== expected} />
      {mutation && (
        <>
          <Row label="Arguments afterwards, expected" value={mutation.expected} />
          <Row
            label="Arguments afterwards, actual"
            value={mutation.actual}
            differs={mutation.actual !== mutation.expected}
          />
        </>
      )}
    </dl>
  );
}

function Row({ label, value, differs }: { label: string; value: string; differs?: boolean }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        <code className={differs ? 'differs' : undefined}>{value}</code>
      </dd>
    </div>
  );
}
