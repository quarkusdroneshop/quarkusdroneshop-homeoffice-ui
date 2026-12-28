import * as React from "react";
import {
  Card,
  CardBody,
  CardTitle,
  Grid,
  GridItem,
  PageSection,
} from "@patternfly/react-core";
import {
  TableComposable,
  Thead,
  Tbody,
  Tr,
  Th,
  Td,
} from "@patternfly/react-table";
import { gql } from "@apollo/client";
import client from "src/apolloclient";
import { PageHeader } from "../utils/PageHeader";

export interface DeliveryRow {
  lineItemId: string;
  orderId: string;
  item: string | null;
  deliveryOption: string | null;
  promisedDueAt: number;
  completedAt: number;
  delaySeconds: number;
  processSeconds: string | null;
  attempts: number;
  simulated: boolean;
}

const QUERY = gql`
  query DeliveryPerformance {
    deliveryPerformance {
      lineItemId
      orderId
      item
      deliveryOption
      promisedDueAt
      completedAt
      delaySeconds
      processSeconds
      attempts
      simulated
    }
  }
`;

/** 遵守率 (0 以下の遅れが遵守)、遅れた明細 (遅れの大きい順)、工程ごとの平均秒数を出す。 */
export function summarize(rows: DeliveryRow[]) {
  const late = rows
    .filter((r) => r.delaySeconds > 0)
    .sort((a, b) => b.delaySeconds - a.delaySeconds);
  const processes = new Map<string, { total: number; count: number }>();
  rows.forEach((r) =>
    (r.processSeconds || "").split(",").forEach((pair) => {
      const [name, seconds] = pair.split("=");
      if (!name || seconds === undefined) return;
      const sum = processes.get(name) || { total: 0, count: 0 };
      processes.set(name, {
        total: sum.total + Number(seconds),
        count: sum.count + 1,
      });
    }),
  );
  return {
    total: rows.length,
    late,
    onTimeRate:
      rows.length === 0
        ? null
        : Math.round(((rows.length - late.length) / rows.length) * 1000) / 10,
    processes: Array.from(processes, ([name, s]) => ({
      name,
      average: Math.round(s.total / s.count),
      count: s.count,
    })),
  };
}

const time = (millis: number) =>
  new Date(millis).toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" });

export const DeliveryPerformance: React.FunctionComponent = () => {
  const [rows, setRows] = React.useState<DeliveryRow[]>([]);
  const [failed, setFailed] = React.useState(false);
  const [option, setOption] = React.useState("");
  const [line, setLine] = React.useState("");

  React.useEffect(() => {
    const load = () =>
      client
        .query({ query: QUERY, fetchPolicy: "no-cache" })
        .then((result: any) => {
          setRows(result.data.deliveryPerformance);
          setFailed(false);
        })
        .catch(() => setFailed(true));
    load();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, []);

  const shown = rows.filter(
    (r) =>
      (!option || r.deliveryOption === option) &&
      (!line || String(r.simulated) === line),
  );
  const summary = summarize(shown);
  const options = Array.from(
    new Set(rows.map((r) => r.deliveryOption).filter(Boolean)),
  ) as string[];

  return (
    <>
      <PageHeader
        title="納期遵守"
        description="明細ごとの納期と完了の記録から、守れた割合を表示します"
      />
      <PageSection>
        {failed && <p>データを取得できません。</p>}
        <div className="ho-filters">
          <span className="ho-filter">
            <label htmlFor="delivery-option">配送 </label>
            <select
              id="delivery-option"
              value={option}
              onChange={(e) => setOption(e.target.value)}
            >
              <option value="">すべて</option>
              {options.map((o) => (
                <option key={o} value={o}>
                  {o}
                </option>
              ))}
            </select>
          </span>
          <span className="ho-filter">
            <label htmlFor="delivery-line"> 製造 </label>
            <select
              id="delivery-line"
              value={line}
              onChange={(e) => setLine(e.target.value)}
            >
              <option value="">すべて</option>
              <option value="false">実機</option>
              <option value="true">模擬</option>
            </select>
          </span>
        </div>
        <Grid hasGutter>
          <GridItem span={4}>
            <Card>
              <CardTitle>遵守率</CardTitle>
              <CardBody data-testid="on-time-rate">
                {summary.onTimeRate === null
                  ? "完了した明細はまだありません"
                  : `${summary.onTimeRate}%`}
              </CardBody>
            </Card>
          </GridItem>
          <GridItem span={4}>
            <Card>
              <CardTitle>完了した明細</CardTitle>
              <CardBody>{summary.total}</CardBody>
            </Card>
          </GridItem>
          <GridItem span={4}>
            <Card>
              <CardTitle>遅れた明細</CardTitle>
              <CardBody>{summary.late.length}</CardBody>
            </Card>
          </GridItem>
          <GridItem span={12}>
            <Card>
              <CardTitle>工程ごとの平均時間</CardTitle>
              <CardBody>
                <TableComposable
                  aria-label="工程ごとの平均時間"
                  variant="compact"
                >
                  <Thead>
                    <Tr>
                      <Th>工程</Th>
                      <Th>平均 (秒)</Th>
                      <Th>明細の数</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {summary.processes.map((p) => (
                      <Tr key={p.name}>
                        <Td>{p.name}</Td>
                        <Td>{p.average}</Td>
                        <Td>{p.count}</Td>
                      </Tr>
                    ))}
                  </Tbody>
                </TableComposable>
              </CardBody>
            </Card>
          </GridItem>
          <GridItem span={12}>
            <Card>
              <CardTitle>遅れた明細 (遅れの大きい順、100 件まで)</CardTitle>
              <CardBody>
                <TableComposable aria-label="遅れた明細" variant="compact">
                  <Thead>
                    <Tr>
                      <Th>注文</Th>
                      <Th>品目</Th>
                      <Th>回答した納期</Th>
                      <Th>完了</Th>
                      <Th>遅れ (秒)</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {summary.late.slice(0, 100).map((r) => (
                      <Tr key={r.lineItemId}>
                        <Td>{r.orderId}</Td>
                        <Td>{r.item}</Td>
                        <Td>{time(r.promisedDueAt)}</Td>
                        <Td>{time(r.completedAt)}</Td>
                        <Td>{r.delaySeconds}</Td>
                      </Tr>
                    ))}
                  </Tbody>
                </TableComposable>
              </CardBody>
            </Card>
          </GridItem>
        </Grid>
      </PageSection>
    </>
  );
};
