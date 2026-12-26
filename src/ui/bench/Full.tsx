import type { Match } from './sandbox';

/** What both versions did, as text. It shows when the lanes cannot show all of it. */
export function Full({ match }: { match: Match }) {
  const [verb, value] = match.did;
  const { mutation } = match.comparison;
  return (
    <p className="full">
      Both versions {verb} <code>{value}</code>
      {mutation && (
        <>
          {' '}
          and left the input as <code>{mutation.expected}</code>
        </>
      )}
    </p>
  );
}
