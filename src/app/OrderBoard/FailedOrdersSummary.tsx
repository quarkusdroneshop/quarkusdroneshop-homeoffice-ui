import * as React from 'react';
import { PageSection, TextContent, Text, Card, CardBody, Badge, Label } from '@patternfly/react-core';
import { gql } from '@apollo/client';
import client from 'src/apolloclient';

const GET_FAILED_SUMMARY = gql`
  query FailedOrdersSummary {
    failedOrders {
      orderId
      name
      item
      failedAt
      verdict
      status
    }
  }
`;

interface Failed {
  orderId: string;
  name: string;
  item: string;
  failedAt: string;
  verdict: string;
  status: string;
}

const VERDICT: Record<string, [string, 'green' | 'orange' | 'grey']> = {
  COMPLETED: ['製造済み', 'green'],
  INCOMPLETE: ['未完了', 'orange'],
  UNKNOWN: ['判断できない', 'grey'],
};

/** 注文ボードの下に出す、失敗した注文の一覧。操作は「失敗した注文」の画面で行う。 */
export const FailedOrdersSummary: React.FunctionComponent = () => {
  const [orders, setOrders] = React.useState<Failed[] | null>(null);
  const [error, setError] = React.useState(false);

  React.useEffect(() => {
    let active = true;
    const load = () =>
      client
        .query({ query: GET_FAILED_SUMMARY, fetchPolicy: 'no-cache' })
        .then(res => {
          if (!active) return;
          setOrders(res?.data?.failedOrders ?? []);
          setError(false);
        })
        .catch(() => active && setError(true));
    load();
    // DLQ のトピックを読むので、進行中の注文より間隔を長くする
    const id = window.setInterval(load, 30000);
    return () => {
      active = false;
      window.clearInterval(id);
    };
  }, []);

  return (
    <PageSection>
      <TextContent style={{ marginBottom: 8 }}>
        <Text component="h2">
          失敗した注文 <Badge isRead={!orders?.length}>{orders ? orders.length : '-'}</Badge>
        </Text>
        <Text component="p">
          <a href="/support">分析、再投入、破棄はこちら</a>
        </Text>
      </TextContent>
      {error && <Text component="p">失敗した注文を取得できません</Text>}
      {orders && orders.length === 0 && <Text component="p">失敗した注文はありません</Text>}
      {(orders ?? []).map(o => {
        const [label, color] = VERDICT[o.verdict] ?? VERDICT.UNKNOWN;
        return (
          <Card key={o.orderId} isCompact style={{ marginBottom: 8, borderLeft: '4px solid #c9190b' }}>
            <CardBody>
              <strong>{o.name}</strong> — {o.item} <Label color={color} isCompact>{label}</Label>
              {o.status === 'RETRIED' && <> <Label color="blue" isCompact>再投入を依頼中</Label></>}
              <br />
              <small>{o.orderId.slice(0, 8)} / {new Date(o.failedAt).toLocaleString('ja-JP')}</small>
            </CardBody>
          </Card>
        );
      })}
    </PageSection>
  );
};
