import * as React from 'react';
import { StockRow } from './stock';

/** 品目のイラスト。専用の絵が無い部品は分類の絵、それも無ければ何も出さない。 */
export const imageSources = (row: StockRow): string[] =>
  row.kind === 'item'
    ? [`/images/stock/base/${row.id}.svg`]
    : [`/images/stock/part/${row.id}.svg`, `/images/stock/part/${row.id.split('_')[0]}.svg`];

export const StockImage: React.FunctionComponent<{ row: StockRow; out: boolean; large?: boolean }> = ({
  row, out, large,
}) => {
  const sources = imageSources(row);
  const [index, setIndex] = React.useState(0);
  React.useEffect(() => setIndex(0), [row.id]);
  return (
    <span className={`ho-pic${large ? ' ho-pic-large' : ''}${out ? ' ho-pic-out' : ''}`}>
      {index < sources.length && <img alt="" src={sources[index]} onError={() => setIndex(index + 1)} />}
    </span>
  );
};
