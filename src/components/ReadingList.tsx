import { Fragment } from 'react';

/** Lesungen eines Kanji; umgebrochen wird nur zwischen zwei Lesungen, nie mitten in さ(がる). */
export function ReadingList({ readings }: { readings: string[] }) {
  if (readings.length === 0) return <>–</>;
  return (
    <>
      {readings.map((r, i) => (
        <Fragment key={r}>
          <span style={{ display: 'inline-block', whiteSpace: 'nowrap' }}>
            {r}
            {i < readings.length - 1 && '・'}
          </span>
          <wbr />
        </Fragment>
      ))}
    </>
  );
}
