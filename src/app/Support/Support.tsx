import * as React from "react";
import {
  PageSection,
  PageSectionVariants,
  Card,
  CardBody,
  CardTitle,
  Badge,
  Button,
  Checkbox,
  Spinner,
  EmptyState,
  EmptyStateBody,
  EmptyStateIcon,
  Title,
  Alert,
  AlertActionCloseButton,
  Flex,
  FlexItem,
  Label,
} from "@patternfly/react-core";
import CheckCircleIcon from "@patternfly/react-icons/dist/js/icons/check-circle-icon";
import { gql } from "@apollo/client";
import client from "src/apolloclient";
import { PageHeader } from "../utils/PageHeader";

const GET_FAILED_ORDERS = gql`
  query FailedOrders {
    failedOrders {
      orderId
      name
      item
      failureReason
      failedAt
      retryCount
      verdict
      status
      note
    }
  }
`;

const DISCARD = gql`
  mutation DiscardFailedOrders($orderIds: [String]) {
    discardFailedOrders(orderIds: $orderIds) {
      success
      message
    }
  }
`;

const RESUBMIT = gql`
  mutation ResubmitFailedOrders($orderIds: [String]) {
    resubmitFailedOrders(orderIds: $orderIds) {
      success
      message
    }
  }
`;

interface FailedOrder {
  orderId: string;
  name: string;
  item: string;
  failureReason: string;
  failedAt: string;
  retryCount: number;
  verdict: "COMPLETED" | "INCOMPLETE" | "UNKNOWN";
  status: "FAILED" | "RETRIED";
  note?: string | null;
}

type State = {
  orders: FailedOrder[];
  selected: string[];
  loading: boolean;
  busy: boolean;
  errorMsg: string | null;
  message: string | null;
};

const VERDICTS = {
  COMPLETED: {
    color: "green",
    label: "製造済み",
    advice: "完了の記録があります。破棄をおすすめします",
  },
  INCOMPLETE: {
    color: "orange",
    label: "未完了",
    advice: "完了の記録がありません。再投入をおすすめします",
  },
  UNKNOWN: {
    color: "grey",
    label: "判断できない",
    advice: "完了の記録を読めません。確認してから操作してください",
  },
} as const;

function reasonLabel(code: string): string {
  const map: Record<string, string> = {
    QUEUE_TIMEOUT: "製造が始まらないまま 30 分以上",
    PROCESSING_TIMEOUT: "製造中のまま 30 分以上",
  };
  return map[code] ?? code;
}

class SupportPage extends React.Component<{}, State> {
  constructor(props: {}) {
    super(props);
    this.state = {
      orders: [],
      selected: [],
      loading: true,
      busy: false,
      errorMsg: null,
      message: null,
    };
    this.loadData = this.loadData.bind(this);
  }

  intervalId: ReturnType<typeof setInterval> | undefined = undefined;

  componentDidMount() {
    this.loadData();
    this.intervalId = setInterval(() => this.loadData(true), 5000);
  }

  componentWillUnmount() {
    if (this.intervalId) clearInterval(this.intervalId);
  }

  loadData(silent = false) {
    if (!silent) this.setState({ loading: true });
    client
      .query({ query: GET_FAILED_ORDERS, fetchPolicy: "no-cache" })
      .then((res) => {
        const orders: FailedOrder[] = res?.data?.failedOrders ?? [];
        // 一覧から消えた注文や、依頼中になった注文は、選択から外す
        const open = orders
          .filter((o) => o.status === "FAILED")
          .map((o) => o.orderId);
        this.setState((prev) => ({
          orders,
          loading: false,
          selected: prev.selected.filter((id) => open.includes(id)),
        }));
      })
      .catch((err) => {
        console.error("FailedOrders GraphQL error:", err);
        this.setState({
          loading: false,
          errorMsg:
            "バックエンドに接続できません。少し待ってから「更新」を押してください。",
        });
      });
  }

  toggle(orderId: string, checked: boolean) {
    this.setState((prev) => ({
      selected: checked
        ? [...prev.selected, orderId]
        : prev.selected.filter((id) => id !== orderId),
    }));
  }

  run(action: "discard" | "resubmit") {
    const { selected, orders } = this.state;
    const completed = orders.filter(
      (o) => selected.includes(o.orderId) && o.verdict === "COMPLETED",
    ).length;
    const question =
      action === "discard"
        ? `${selected.length} 件を破棄します。元に戻せません。よろしいですか?`
        : `${selected.length} 件の再投入を依頼します。${completed ? `製造済みと判定した ${completed} 件が含まれます。` : ""}よろしいですか?`;
    if (!window.confirm(question)) return;
    this.setState({ busy: true, message: null, errorMsg: null });
    client
      .mutate({
        mutation: action === "discard" ? DISCARD : RESUBMIT,
        variables: { orderIds: selected },
      })
      .then((res) => {
        const result =
          res?.data?.[
            action === "discard"
              ? "discardFailedOrders"
              : "resubmitFailedOrders"
          ];
        if (result?.success) {
          this.setState({ busy: false, selected: [], message: result.message });
        } else {
          this.setState({
            busy: false,
            errorMsg: `操作できませんでした。${result?.message ?? ""}`,
          });
        }
        this.loadData(true);
      })
      .catch(() =>
        this.setState({ busy: false, errorMsg: "操作できませんでした。" }),
      );
  }

  render() {
    const { orders, selected, loading, busy, errorMsg, message } = this.state;
    const open = orders.filter((o) => o.status === "FAILED");
    const suggested = open
      .filter((o) => o.verdict === "COMPLETED")
      .map((o) => o.orderId);

    return (
      <React.Fragment>
        <PageHeader
          title="失敗した注文"
          description="30 分以上完了していない注文 (DLQ) を分析して、破棄か再投入を選びます"
        />

        <PageSection variant={PageSectionVariants.default}>
          {errorMsg && (
            <Alert
              variant="danger"
              title={errorMsg}
              style={{ marginBottom: "16px" }}
              actionClose={
                <AlertActionCloseButton
                  onClose={() => this.setState({ errorMsg: null })}
                />
              }
            />
          )}
          {message && (
            <Alert
              variant="success"
              title={message}
              style={{ marginBottom: "16px" }}
              actionClose={
                <AlertActionCloseButton
                  onClose={() => this.setState({ message: null })}
                />
              }
            />
          )}

          <Card>
            <CardTitle>
              <Flex alignItems={{ default: "alignItemsCenter" }}>
                <FlexItem>
                  対応が必要な注文 (DLQ){" "}
                  <Badge isRead={orders.length === 0}>
                    {loading ? "..." : orders.length}
                  </Badge>
                </FlexItem>
                <FlexItem align={{ default: "alignRight" }}>
                  <Button
                    variant="link"
                    isDisabled={busy || suggested.length === 0}
                    onClick={() => this.setState({ selected: suggested })}
                  >
                    製造済みをすべて選ぶ
                  </Button>
                  <Button
                    variant="primary"
                    isDisabled={busy || selected.length === 0}
                    onClick={() => this.run("resubmit")}
                  >
                    再投入
                  </Button>{" "}
                  <Button
                    variant="danger"
                    isDisabled={busy || selected.length === 0}
                    onClick={() => this.run("discard")}
                  >
                    破棄
                  </Button>{" "}
                  <Button
                    variant="secondary"
                    onClick={() => this.loadData()}
                    isDisabled={loading}
                  >
                    更新
                  </Button>
                </FlexItem>
              </Flex>
            </CardTitle>
            <CardBody>
              {loading ? (
                <Spinner aria-label="失敗した注文を読み込み中" />
              ) : orders.length === 0 ? (
                <EmptyState>
                  <EmptyStateIcon icon={CheckCircleIcon} />
                  <Title headingLevel="h2" size="lg">
                    失敗した注文はありません
                  </Title>
                  <EmptyStateBody>DLQ は空です</EmptyStateBody>
                </EmptyState>
              ) : (
                orders.map((order) => {
                  const verdict = VERDICTS[order.verdict] ?? VERDICTS.UNKNOWN;
                  return (
                    <Card
                      key={order.orderId}
                      isCompact
                      style={{ marginBottom: "8px" }}
                    >
                      <CardBody>
                        <Flex
                          alignItems={{ default: "alignItemsCenter" }}
                          style={{ gap: "16px" }}
                        >
                          <FlexItem>
                            <Checkbox
                              id={`select-${order.orderId}`}
                              aria-label={`注文 ${order.orderId} を選ぶ`}
                              isDisabled={busy || order.status !== "FAILED"}
                              isChecked={selected.includes(order.orderId)}
                              onChange={(checked) =>
                                this.toggle(order.orderId, checked)
                              }
                            />
                          </FlexItem>
                          <FlexItem flex={{ default: "flex_1" }}>
                            <strong>{order.orderId}</strong> — {order.name}
                            <br />
                            <small>
                              品目: {order.item} /{" "}
                              {reasonLabel(order.failureReason)} /{" "}
                              {new Date(order.failedAt).toLocaleString("ja-JP")}
                              {order.retryCount > 0
                                ? ` / 再投入 ${order.retryCount} 回`
                                : ""}
                            </small>
                            <br />
                            <Label color={verdict.color} isCompact>
                              {verdict.label}
                            </Label>{" "}
                            <small>
                              {order.status === "RETRIED"
                                ? "再投入を依頼中です"
                                : verdict.advice}
                            </small>
                            {order.note && (
                              <>
                                <br />
                                <small>{order.note}</small>
                              </>
                            )}
                          </FlexItem>
                        </Flex>
                      </CardBody>
                    </Card>
                  );
                })
              )}
            </CardBody>
          </Card>
        </PageSection>
      </React.Fragment>
    );
  }
}

const Support = SupportPage;
export { Support };
