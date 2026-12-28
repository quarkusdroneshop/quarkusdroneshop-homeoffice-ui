import React from "react";
import {
  PageSection,
  PageSectionVariants,
  TextContent,
  Text,
  Flex,
  FlexItem,
  Alert,
  Label,
  Select,
  SelectOption,
  SelectVariant,
} from "@patternfly/react-core";
import { gql } from "@apollo/client";
import client from "src/apolloclient";
import { SettingsContext } from "../utils/SettingsContext";
import { FailedOrdersSummary } from "./FailedOrdersSummary";
import { PageHeader } from "../utils/PageHeader";

const GET_LIVE_ORDERS = gql`
  query LiveOrders {
    liveOrders {
      orderId
      name
      item
      status
      madeBy
      site
      createdAt
      updatedAt
    }
  }
`;

// 追跡データと工場の工程の進捗から作った段階。取れないときは、注文の状態だけで表示する
const GET_ORDER_STAGES = gql`
  query OrderStages {
    orderStages {
      orderId
      stage
    }
  }
`;

type OrderStatus = "IN_QUEUE" | "IN_PROGRESS" | "FULFILLED";
type SiteKey = "ALL" | "A" | "B" | "C";

const STAGES = ["RECEIVED", "TRANSPORT", "PRODUCTION", "SHIPPING", "DONE"] as const;
type Stage = typeof STAGES[number] | "CANCELLED";

const STAGE_LABELS: Record<Stage, string> = {
  RECEIVED: "受付",
  TRANSPORT: "移送",
  PRODUCTION: "製造",
  SHIPPING: "発送",
  DONE: "完了",
  CANCELLED: "キャンセル",
};

interface LiveOrder {
  orderId: string;
  name: string;
  item: string;
  status: OrderStatus;
  madeBy?: string;
  site?: string;
  createdAt: string;
  updatedAt?: string;
}

type State = {
  orders: LiveOrder[];
  stages: Record<string, Stage>;
  error: string | null;
  selectedSite: SiteKey;
  isSiteSelectOpen: boolean;
};

const MAX_ORDERS = 50;

/** 追跡がある注文は、その段階。無い注文は、本社が知っている状態 (受付、製造、完了) にする。 */
export function stageOf(status: OrderStatus, tracked?: Stage): Stage {
  if (tracked === "CANCELLED") return tracked;
  if (status === "FULFILLED") return tracked === "SHIPPING" ? "SHIPPING" : "DONE";
  if (tracked) return tracked;
  return status === "IN_PROGRESS" ? "PRODUCTION" : "RECEIVED";
}

// サイト判定用の識別子はクラスタドメイン (Cluster Settings / clusters.env 由来) から決める。
// "apps.ocp.rs8bq.sandbox417.opentlc.com" → "rs8bq"
const shortId = (domain?: string): string =>
  (domain ?? "").replace(/^apps\.(ocp\.)?/, "").split(".")[0];

type SiteDomains = {
  "a-cluster"?: string;
  "b-cluster"?: string;
  "c-cluster"?: string;
};

function sitePatterns(site: SiteKey, d: SiteDomains): string[] {
  const id = (k: keyof SiteDomains) => shortId(d[k]);
  switch (site) {
    case "A":
      return [id("a-cluster"), "site-a", "siteA", "asite", "A"].filter(Boolean);
    case "B":
      return [id("b-cluster"), "site-b", "siteB", "bsite", "B"].filter(Boolean);
    case "C":
      return [id("c-cluster"), "site-c", "siteC", "csite", "C"].filter(Boolean);
    default:
      return [];
  }
}

function siteOptions(d: SiteDomains): { key: SiteKey; label: string }[] {
  const lbl = (name: string, k: keyof SiteDomains) =>
    shortId(d[k]) ? `${name} (${shortId(d[k])})` : name;
  return [
    { key: "ALL", label: "All Sites" },
    { key: "A", label: lbl("Site A", "a-cluster") },
    { key: "B", label: lbl("Site B", "b-cluster") },
    { key: "C", label: lbl("Site C", "c-cluster") },
  ];
}

function elapsedLabel(isoStr: string): string {
  const diffSec = Math.floor((Date.now() - new Date(isoStr).getTime()) / 1000);
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  return `${Math.floor(diffMin / 60)}h ago`;
}

function matchesSite(
  order: LiveOrder,
  site: SiteKey,
  domains: SiteDomains,
): boolean {
  if (site === "ALL") return true;
  const patterns = sitePatterns(site, domains);
  const siteField = order.site ?? "";
  const madeByField = order.madeBy ?? "";
  return patterns.some(
    (p) =>
      siteField.toLowerCase().includes(p.toLowerCase()) ||
      madeByField.toLowerCase().includes(p.toLowerCase()),
  );
}

const Steps: React.FunctionComponent<{ stage: Stage }> = ({ stage }) => {
  if (stage === "CANCELLED") return <Label color="red" isCompact>キャンセル</Label>;
  const at = STAGES.indexOf(stage);
  return (
    <div className="ho-progress" aria-label={`段階: ${STAGE_LABELS[stage]}`}>
      {STAGES.map((step, i) => (
        <span
          key={step}
          className={i < at || stage === "DONE" ? "ho-past" : i === at ? "ho-now" : ""}
        >
          {STAGE_LABELS[step]}
        </span>
      ))}
    </div>
  );
};

export class OrderBoard extends React.Component<{}, State> {
  static contextType = SettingsContext;
  context!: React.ContextType<typeof SettingsContext>;
  private intervalId: number | null = null;

  constructor(props: {}) {
    super(props);
    this.state = {
      orders: [],
      stages: {},
      error: null,
      selectedSite: "ALL",
      isSiteSelectOpen: false,
    };
    this.loadData = this.loadData.bind(this);
  }

  componentDidMount() {
    this.loadData();
    const interval = this.context?.settings?.pollingIntervalMs ?? 3000;
    this.intervalId = window.setInterval(this.loadData, interval);
  }

  componentWillUnmount() {
    if (this.intervalId !== null) clearInterval(this.intervalId);
  }

  loadData() {
    client
      .query({ query: GET_LIVE_ORDERS, fetchPolicy: "no-cache" })
      .then((res) => {
        const orders: LiveOrder[] = (res?.data?.liveOrders ?? [])
          .slice()
          .sort(
            (a: LiveOrder, b: LiveOrder) =>
              new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
          )
          .slice(0, MAX_ORDERS);
        this.setState({ orders, error: null });
      })
      .catch((err) => this.setState({ error: String(err) }));

    client
      .query({ query: GET_ORDER_STAGES, fetchPolicy: "no-cache" })
      .then((res) => {
        const stages: Record<string, Stage> = {};
        (res?.data?.orderStages ?? []).forEach((o: { orderId: string; stage: Stage }) => {
          stages[o.orderId] = o.stage;
        });
        this.setState({ stages });
      })
      .catch(() => undefined);
  }

  render() {
    const { orders, stages, error, selectedSite, isSiteSelectOpen } = this.state;
    const domains: SiteDomains = this.context?.settings?.clusterDomains ?? {};
    const SITE_OPTIONS = siteOptions(domains);
    const rows = orders
      .filter((o) => matchesSite(o, selectedSite, domains))
      .map((o) => ({ ...o, stage: stageOf(o.status, stages[o.orderId]) }));

    return (
      <React.Fragment>
        <PageHeader
          title="注文ボード"
          description={`進行中の注文と失敗した注文を表示します。進行中の注文は自動で更新します (直近 ${MAX_ORDERS} 件)`}
        />
        <PageSection variant={PageSectionVariants.default}>
          {error && (
            <Alert variant="danger" title={error} style={{ marginBottom: "16px" }} />
          )}
          <Flex alignItems={{ default: "alignItemsCenter" }} style={{ marginBottom: 8 }}>
            <FlexItem>
              <TextContent>
                <Text component="h2">進行中の注文</Text>
              </TextContent>
            </FlexItem>
            {STAGES.map((stage) => (
              <FlexItem key={stage}>
                {STAGE_LABELS[stage]} {rows.filter((r) => r.stage === stage).length}
              </FlexItem>
            ))}
            <FlexItem align={{ default: "alignRight" }}>
              <Select
                variant={SelectVariant.single}
                aria-label="Site filter"
                onToggle={(open) => this.setState({ isSiteSelectOpen: open })}
                onSelect={(_, val) =>
                  this.setState({ selectedSite: val as SiteKey, isSiteSelectOpen: false })
                }
                selections={SITE_OPTIONS.find((o) => o.key === selectedSite)?.label}
                isOpen={isSiteSelectOpen}
                style={{ minWidth: 180 }}
              >
                {SITE_OPTIONS.map((opt) => (
                  <SelectOption key={opt.key} value={opt.key}>
                    {opt.label}
                  </SelectOption>
                ))}
              </Select>
            </FlexItem>
          </Flex>
          <div className="ho-card" style={{ overflowX: "auto" }}>
            <table className="ho-table" aria-label="進行中の注文">
              <thead>
                <tr>
                  <th>注文</th>
                  <th>注文者</th>
                  <th>品目</th>
                  <th>店舗</th>
                  <th style={{ width: "40%" }}>段階</th>
                  <th>経過</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((order) => (
                  <tr key={`${order.orderId}-${order.item}`}>
                    <td><code>{order.orderId.slice(0, 8)}</code></td>
                    <td>{order.name}</td>
                    <td>{order.item}</td>
                    <td>{order.site ?? "-"}</td>
                    <td><Steps stage={order.stage} /></td>
                    <td>{elapsedLabel(order.createdAt)}</td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={6}>注文はありません</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </PageSection>
        <FailedOrdersSummary />
      </React.Fragment>
    );
  }
}
