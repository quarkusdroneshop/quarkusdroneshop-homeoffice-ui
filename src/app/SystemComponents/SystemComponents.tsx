import * as React from "react";
import {
  PageSection,
  PageSectionVariants,
  Title,
  Button,
  ButtonVariant,
  Divider,
  Drawer,
  DrawerActions,
  DrawerCloseButton,
  DrawerContent,
  DrawerContentBody,
  DrawerHead,
  DrawerPanelBody,
  DrawerPanelContent,
  Flex,
  FlexItem,
  DataList,
  DataListItem,
  DataListItemRow,
  DataListItemCells,
  DataListCell,
  DataListAction,
  Stack,
  StackItem,
  Text,
  TextContent,
  Spinner,
  Label,
  DescriptionList,
  DescriptionListGroup,
  DescriptionListTerm,
  DescriptionListDescription,
} from "@patternfly/react-core";

import { ChartDonut } from "@patternfly/react-charts";

import CheckCircleIcon from "@patternfly/react-icons/dist/js/icons/check-circle-icon";
import ExclamationTriangleIcon from "@patternfly/react-icons/dist/js/icons/exclamation-triangle-icon";
import { gql } from "@apollo/client";
import client from "src/apolloclient";
import { publishSystemAlerts } from "@app/utils/systemHealthStore";
import { SettingsContext, ClusterName } from "@app/utils/SettingsContext";
import { PageHeader } from "../utils/PageHeader";
import { siteHost } from "@app/utils/siteHost";

const GET_INVENTORY = gql`
  query InventoryLevels {
    inventoryLevels {
      itemName
      remaining
      capacity
    }
  }
`;

const GET_SERVICE_HEALTH = gql`
  query ServiceHealthChecks($inputs: [ServiceHealthInput]!) {
    serviceHealthChecks(inputs: $inputs) {
      name
      status
      detail
    }
  }
`;

const GET_SERVICE_METRICS = gql`
  query ServiceMetrics($inputs: [ServiceHealthInput]!) {
    serviceMetrics(inputs: $inputs) {
      name
      cpuUsage
      heapUsedBytes
      heapMaxBytes
      nonHeapUsedBytes
      liveThreads
      uptimeSeconds
      error
    }
  }
`;

interface InventoryLevel {
  itemName: string;
  remaining: number;
  capacity: number;
}

interface PodStatus {
  name: string;
  status: "OK" | "NG" | "UNKNOWN";
  readyPods: number;
  totalPods: number;
  restarts: number;
  startedAt?: string | null;
  cpuMillicores?: number | null;
  memoryBytes?: number | null;
  detail?: string | null;
}

type ServiceStatus = "UP" | "DOWN" | "UNKNOWN" | "CHECKING";

interface ServiceMetricsData {
  cpuUsage: number;
  heapUsedBytes: number;
  heapMaxBytes: number;
  nonHeapUsedBytes: number;
  liveThreads: number;
  uptimeSeconds: number;
  error?: string;
}

interface State {
  isDrawerExpanded: boolean;
  drawerTitle: string;
  drawerContent: React.ReactNode;
  selectedDataListItemId: string;
  inventory: InventoryLevel[];
  inventoryLoading: boolean;
  pods: Record<string, PodStatus>;
  podsLoading: boolean;
  backendHealth: "ok" | "error" | "checking";
  serviceHealth: Record<string, ServiceStatus>;
  serviceHealthDetail: Record<string, string>;
  serviceMetrics: Record<string, ServiceMetricsData>;
  serviceMetricsError: string | null;
}

const REPOS: Record<
  string,
  {
    repo: string;
    label: string;
    desc: string;
    cluster: ClusterName;
    routePrefix: string;
  }
> = {
  Web: {
    repo: "quarkusdroneshop/quarkusdroneshop-web",
    label: "Web",
    desc: "注文を受け付ける Web 画面",
    cluster: "a-cluster",
    routePrefix: "web-quarkusdroneshop-demo",
  },
  Counter: {
    repo: "quarkusdroneshop/quarkusdroneshop-counter",
    label: "Counter",
    desc: "イベントの調整と注文の振り分け",
    cluster: "a-cluster",
    routePrefix: "counter-quarkusdroneshop-demo",
  },
  QDCA10: {
    repo: "quarkusdroneshop/quarkusdroneshop-qdca10",
    label: "QDCA10",
    desc: "DroneA10 シリーズの在庫と出荷",
    cluster: "b-cluster",
    routePrefix: "qdca10-quarkusdroneshop-demo",
  },
  QDCA10Pro: {
    repo: "quarkusdroneshop/quarkusdroneshop-qdca10pro",
    label: "QDCA10Pro",
    desc: "DroneA10Pro シリーズの在庫と出荷",
    cluster: "b-cluster",
    routePrefix: "qdca10pro-quarkusdroneshop-demo",
  },
  Inventory: {
    repo: "quarkusdroneshop/quarkusdroneshop-inventory",
    label: "Inventory",
    desc: "ドローンの在庫管理と補充",
    cluster: "b-cluster",
    routePrefix: "inventory-quarkusdroneshop-demo",
  },
  ProductionControl: {
    repo: "quarkusdroneshop/quarkusdroneshop-production-control",
    label: "生産管理",
    desc: "生産計画、在庫の引き当て、補充の承認",
    cluster: "b-cluster",
    routePrefix: "production-control-quarkusdroneshop-demo",
  },
  Homeoffice: {
    repo: "quarkusdroneshop/quarkusdroneshop-homeoffice",
    label: "Homeoffice",
    desc: "バックエンドの GraphQL API",
    cluster: "c-cluster",
    routePrefix: "homeoffice-backend-quarkusdroneshop-demo",
  },
  HomeofficUI: {
    repo: "quarkusdroneshop/quarkusdroneshop-homeoffice-ui",
    label: "Homeoffice UI",
    desc: "本社の管理ダッシュボード",
    cluster: "c-cluster",
    routePrefix: "homeoffice-ui-quarkusdroneshop-demo",
  },
  CustomerUI: {
    repo: "quarkusdroneshop/quarkusdroneshop-homecustomer-ui",
    label: "Customer UI",
    desc: "顧客の情報をまとめた画面",
    cluster: "c-cluster",
    routePrefix: "homecustomer-ui-quarkusdroneshop-demo",
  },
  Factory: {
    repo: "quarkusdroneshop/quarkusdroneshop-factory",
    label: "Factory",
    desc: "工場の工程 (出庫、搬送、加工、仕分け) の実行",
    cluster: "f-cluster",
    routePrefix: "factory-quarkusdroneshop-demo",
  },
};

const GET_POD_STATUSES = gql`
  query PodStatuses($inputs: [PodStatusInput]) {
    podStatuses(inputs: $inputs) {
      name
      status
      readyPods
      totalPods
      restarts
      startedAt
      cpuMillicores
      memoryBytes
      detail
    }
  }
`;

function formatBytes(b: number): string {
  if (b >= 1073741824) return `${(b / 1073741824).toFixed(1)} GB`;
  return `${Math.round(b / 1048576)} MB`;
}

function formatSeconds(s: number): string {
  if (s < 60) return `${Math.floor(s)} 秒`;
  if (s < 3600) return `${Math.floor(s / 60)} 分`;
  if (s < 86400)
    return `${Math.floor(s / 3600)} 時間 ${Math.floor((s % 3600) / 60)} 分`;
  return `${Math.floor(s / 86400)} 日 ${Math.floor((s % 86400) / 3600)} 時間`;
}

function formatStarted(iso?: string | null): string {
  if (!iso) return "—";
  const since = formatSeconds((Date.now() - new Date(iso).getTime()) / 1000);
  return `${new Date(iso).toLocaleString("ja-JP")} (${since}前)`;
}

export class SystemComponents extends React.Component<{}, State> {
  static contextType = SettingsContext;
  context!: React.ContextType<typeof SettingsContext>;
  private intervalId: number | null = null;
  private _prevSettingsKey = "";

  constructor(props: {}) {
    super(props);
    const initialServiceHealth: Record<string, ServiceStatus> =
      Object.fromEntries(
        Object.keys(REPOS).map((k) => [k, "CHECKING" as ServiceStatus]),
      );

    this.state = {
      isDrawerExpanded: false,
      drawerTitle: "",
      drawerContent: null,
      selectedDataListItemId: "",
      inventory: [],
      inventoryLoading: true,
      pods: {},
      podsLoading: true,
      backendHealth: "checking",
      serviceHealth: initialServiceHealth,
      serviceHealthDetail: {},
      serviceMetrics: {},
      serviceMetricsError: null,
    };
    this.onCloseDrawerClick = this.onCloseDrawerClick.bind(this);
  }

  componentDidMount() {
    const curr = this.context?.settings;
    if (curr) {
      this._prevSettingsKey = JSON.stringify({
        d: curr.clusterDomains,
        s: curr.serviceCluster,
      });
    }
    this.loadInventory();
    this.loadPods();
    this.checkBackendHealth();
    this.loadServiceHealth();
    this.loadServiceMetrics();
    this.intervalId = window.setInterval(() => {
      this.loadPods();
      this.loadInventory();
      this.checkBackendHealth();
      this.loadServiceHealth();
      this.loadServiceMetrics();
    }, 30000);
  }

  componentDidUpdate() {
    const curr = this.context?.settings;
    if (!curr) return;
    const key = JSON.stringify({
      d: curr.clusterDomains,
      s: curr.serviceCluster,
    });
    if (key !== this._prevSettingsKey) {
      this._prevSettingsKey = key;
      const resetting: Record<string, ServiceStatus> = Object.fromEntries(
        Object.keys(REPOS).map((k) => [k, "CHECKING" as ServiceStatus]),
      );
      resetting["HomeofficUI"] = "UP";
      this.setState({ serviceHealth: resetting }, () => {
        this.loadServiceHealth();
        this.loadServiceMetrics();
        this.loadPods();
      });
    }
  }

  componentWillUnmount() {
    if (this.intervalId !== null) clearInterval(this.intervalId);
  }

  loadInventory() {
    client
      .query({ query: GET_INVENTORY, fetchPolicy: "no-cache" })
      .then((res) => {
        const levels: InventoryLevel[] = res?.data?.inventoryLevels ?? [];
        this.setState({ inventory: levels, inventoryLoading: false });
      })
      .catch(() => this.setState({ inventoryLoading: false }));
  }

  checkBackendHealth() {
    client
      .query({ query: GET_INVENTORY, fetchPolicy: "no-cache" })
      .then(() => this.setState({ backendHealth: "ok" }))
      .catch(() => this.setState({ backendHealth: "error" }));
  }

  buildHealthInputs(): { name: string; url: string }[] {
    const { settings } = this.context;
    const { clusterDomains, serviceCluster } = settings;
    return Object.keys(REPOS).map((key) => {
      const cluster: ClusterName =
        (serviceCluster[key] as ClusterName) || REPOS[key].cluster;
      const domain = clusterDomains[cluster] || "";
      const routePrefix = siteHost(REPOS[key].routePrefix, cluster);
      const url = domain ? `http://${routePrefix}.${domain}/q/health/live` : "";
      return { name: key, url };
    });
  }

  buildMetricsInputs(): { name: string; url: string }[] {
    const { settings } = this.context;
    const { clusterDomains, serviceCluster } = settings;
    return Object.keys(REPOS).map((key) => {
      const cluster: ClusterName =
        (serviceCluster[key] as ClusterName) || REPOS[key].cluster;
      const domain = clusterDomains[cluster] || "";
      const routePrefix = siteHost(REPOS[key].routePrefix, cluster);
      const url = domain ? `http://${routePrefix}.${domain}/q/metrics` : "";
      return { name: key, url };
    });
  }

  loadServiceMetrics() {
    const inputs = this.buildMetricsInputs();
    client
      .query({
        query: GET_SERVICE_METRICS,
        variables: { inputs },
        fetchPolicy: "no-cache",
      })
      .then((res) => {
        const list: (ServiceMetricsData & { name: string })[] =
          res?.data?.serviceMetrics ?? [];
        const map: Record<string, ServiceMetricsData> = {};
        list.forEach((m) => {
          map[m.name] = {
            cpuUsage: m.cpuUsage,
            heapUsedBytes: m.heapUsedBytes,
            heapMaxBytes: m.heapMaxBytes,
            nonHeapUsedBytes: m.nonHeapUsedBytes,
            liveThreads: m.liveThreads,
            uptimeSeconds: m.uptimeSeconds,
            error: m.error,
          };
        });
        this.setState({ serviceMetrics: map, serviceMetricsError: null });
      })
      .catch((err) => {
        const msg = err?.message ?? String(err);
        console.warn("[ServiceMetrics] fetch failed:", msg);
        this.setState({ serviceMetricsError: msg });
      });
  }

  loadServiceHealth() {
    const inputs = this.buildHealthInputs();
    client
      .query({
        query: GET_SERVICE_HEALTH,
        variables: { inputs },
        fetchPolicy: "no-cache",
      })
      .then((res) => {
        const checks: { name: string; status: string; detail: string }[] =
          res?.data?.serviceHealthChecks ?? [];
        const map: Record<string, ServiceStatus> = {};
        const detailMap: Record<string, string> = {};
        checks.forEach((c) => {
          map[c.name] = (
            c.status === "UP" ? "UP" : c.status === "DOWN" ? "DOWN" : "UNKNOWN"
          ) as ServiceStatus;
          if (c.detail) detailMap[c.name] = c.detail;
        });
        map["HomeofficUI"] = "UP";
        this.setState({ serviceHealth: map, serviceHealthDetail: detailMap });
      })
      .catch(() => {
        const map: Record<string, ServiceStatus> = Object.fromEntries(
          Object.keys(REPOS).map((k) => [k, "UNKNOWN" as ServiceStatus]),
        );
        map["HomeofficUI"] = "UP";
        this.setState({ serviceHealth: map });
      });
  }

  clusterOf(key: string): ClusterName {
    return (
      (this.context?.settings?.serviceCluster?.[key] as ClusterName) ||
      REPOS[key].cluster
    );
  }

  loadPods() {
    const inputs = Object.keys(REPOS).map((key) => ({
      name: key,
      cluster: this.clusterOf(key),
    }));
    client
      .query({
        query: GET_POD_STATUSES,
        variables: { inputs },
        fetchPolicy: "no-cache",
      })
      .then((res) => {
        const list: PodStatus[] = res?.data?.podStatuses ?? [];
        const pods = Object.fromEntries(list.map((p) => [p.name, p]));
        this.setState({ pods, podsLoading: false });
        this.publishAlerts(list);
      })
      .catch(() => this.setState({ pods: {}, podsLoading: false }));
  }

  publishAlerts(pods: PodStatus[]) {
    const alerts = pods
      .filter((p) => p.status === "NG")
      .map(
        (p) =>
          `${REPOS[p.name].label}: Pod が異常です (${p.readyPods}/${p.totalPods})`,
      );
    if (this.state.backendHealth === "error") {
      alerts.push("バックエンドの GraphQL が応答しません");
    }
    publishSystemAlerts(alerts);
  }

  inventoryPct(category: "drone" | "pro"): number {
    const { inventory } = this.state;
    const keywords =
      category === "drone"
        ? ["QDC_A101", "QDC_A102", "QDC_A103", "QDC_A104"]
        : ["QDC_A105_Pro"];
    const items = inventory.filter((i) =>
      keywords.some((k) => i.itemName.toUpperCase().includes(k.toUpperCase())),
    );
    if (items.length === 0) return category === "drone" ? 75 : 50;
    const total = items.reduce((s, i) => s + i.remaining, 0);
    const cap = items.reduce((s, i) => s + i.capacity, 0);
    return cap > 0 ? Math.round((total / cap) * 100) : 0;
  }

  openDrawer(id: string, title: string, content: React.ReactNode) {
    this.setState({
      isDrawerExpanded: true,
      drawerTitle: title,
      drawerContent: content,
      selectedDataListItemId: id,
    });
  }

  onCloseDrawerClick() {
    this.setState({ isDrawerExpanded: false, selectedDataListItemId: "" });
  }

  healthLabel(key: string) {
    if (this.state.podsLoading)
      return (
        <Label color="blue" isCompact>
          <Spinner size="sm" /> 確認中
        </Label>
      );
    const pod = this.state.pods[key];
    if (pod?.status === "OK")
      return (
        <Label color="green" isCompact>
          <CheckCircleIcon /> 正常
        </Label>
      );
    if (pod?.status === "NG")
      return (
        <Label color="red" isCompact>
          <ExclamationTriangleIcon /> 異常
        </Label>
      );
    return (
      <Label color="grey" isCompact>
        不明
      </Label>
    );
  }

  podSummary(key: string) {
    if (this.state.podsLoading) return <Spinner size="md" />;
    const pod = this.state.pods[key];
    if (!pod || pod.status === "UNKNOWN") {
      return (
        <small style={{ color: "var(--pf-global--Color--200)" }}>
          {pod?.detail ?? "Pod の情報を取得できません"}
        </small>
      );
    }
    const items: [string, string][] = [
      ["Pod", `${pod.readyPods} / ${pod.totalPods}`],
      ["再起動", `${pod.restarts} 回`],
      [
        "起動してから",
        pod.startedAt
          ? formatSeconds(
              (Date.now() - new Date(pod.startedAt).getTime()) / 1000,
            )
          : "—",
      ],
      [
        "CPU",
        pod.cpuMillicores != null ? `${Math.round(pod.cpuMillicores)} m` : "—",
      ],
      ["メモリ", pod.memoryBytes != null ? formatBytes(pod.memoryBytes) : "—"],
    ];
    return (
      <Flex aria-label={`${REPOS[key].label} の Pod`}>
        {items.map(([term, value]) => (
          <FlexItem key={term}>
            <small style={{ color: "var(--pf-global--Color--200)" }}>
              {term}
            </small>
            <div>
              <strong>{value}</strong>
            </div>
          </FlexItem>
        ))}
        {pod.detail && (
          <FlexItem>
            <Label color="red" isCompact>
              {pod.detail}
            </Label>
          </FlexItem>
        )}
      </Flex>
    );
  }

  // 詳細パネル: Pod の状態と、在庫など
  repoDetail(key: string, extraContent?: React.ReactNode) {
    const pod = this.state.pods[key];
    const { repo } = REPOS[key];

    return (
      <Stack hasGutter>
        <StackItem>
          <TextContent>
            <Text component="h3">Pod の状態</Text>
          </TextContent>
          <DescriptionList isCompact isHorizontal>
            <DescriptionListGroup>
              <DescriptionListTerm>状態</DescriptionListTerm>
              <DescriptionListDescription>
                {this.healthLabel(key)}
              </DescriptionListDescription>
            </DescriptionListGroup>
            <DescriptionListGroup>
              <DescriptionListTerm>起動時刻</DescriptionListTerm>
              <DescriptionListDescription>
                {formatStarted(pod?.startedAt)}
              </DescriptionListDescription>
            </DescriptionListGroup>
            <DescriptionListGroup>
              <DescriptionListTerm>ソースコード</DescriptionListTerm>
              <DescriptionListDescription>
                <a
                  href={`https://github.com/${repo}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  github.com/{repo}
                </a>
              </DescriptionListDescription>
            </DescriptionListGroup>
          </DescriptionList>
          {this.podSummary(key)}
        </StackItem>

        {extraContent && (
          <StackItem>
            <Divider component="div" style={{ margin: "8px 0" }} />
            {extraContent}
          </StackItem>
        )}

        <StackItem>
          <Divider component="div" style={{ margin: "8px 0" }} />
          {this.healthDetailPanel(key)}
        </StackItem>

        <StackItem>
          <Divider component="div" style={{ margin: "8px 0" }} />
          {this.resourceMetricsPanel(key)}
        </StackItem>
      </Stack>
    );
  }

  inventoryDetail(items: InventoryLevel[]) {
    if (items.length === 0)
      return (
        <TextContent>
          <Text component="h3">在庫</Text>
          <Text>在庫のデータがありません</Text>
        </TextContent>
      );
    return (
      <Stack>
        <StackItem>
          <TextContent>
            <Text component="h3">在庫の残り</Text>
          </TextContent>
        </StackItem>
        <StackItem>
          <DataList aria-label="inventory detail" isCompact>
            {items.map((i) => {
              const pct =
                i.capacity > 0
                  ? Math.round((i.remaining / i.capacity) * 100)
                  : 0;
              return (
                <DataListItem key={i.itemName}>
                  <DataListItemRow>
                    <DataListItemCells
                      dataListCells={[
                        <DataListCell key="name">
                          <strong>{i.itemName}</strong>
                        </DataListCell>,
                        <DataListCell key="val">
                          {i.remaining} / {i.capacity}
                          <Label
                            color={
                              pct < 20 ? "red" : pct < 50 ? "orange" : "green"
                            }
                            style={{ marginLeft: 8 }}
                          >
                            {pct}%
                          </Label>
                        </DataListCell>,
                      ]}
                    />
                  </DataListItemRow>
                </DataListItem>
              );
            })}
          </DataList>
        </StackItem>
      </Stack>
    );
  }

  healthDetailPanel(key: string) {
    const raw = this.state.serviceHealthDetail[key];
    const status = this.state.serviceHealth[key] ?? "CHECKING";

    if (status === "CHECKING") {
      return (
        <TextContent>
          <Text component="h3">ヘルスチェック</Text>
          <Spinner size="sm" />
        </TextContent>
      );
    }

    if (status === "UNKNOWN") {
      return (
        <TextContent>
          <Text component="h3">ヘルスチェック</Text>
          <Text>
            <span style={{ color: "var(--pf-global--Color--200)" }}>
              URL がありません。クラスタの設定でドメインを登録してください。
            </span>
          </Text>
        </TextContent>
      );
    }

    let checks: {
      name: string;
      status: string;
      data?: Record<string, string>;
    }[] = [];
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.checks)) checks = parsed.checks;
      } catch {
        // not JSON (e.g. error message)
      }
    }

    const statusLabel = (s: string) => {
      const up = s === "UP";
      return (
        <Label color={up ? "green" : "red"} isCompact>
          {up ? <CheckCircleIcon /> : <ExclamationTriangleIcon />} {s}
        </Label>
      );
    };

    if (checks.length === 0) {
      return (
        <TextContent>
          <Text component="h3">ヘルスチェック</Text>
          <Text>
            {status === "DOWN" ? (
              <Label color="red" isCompact>
                <ExclamationTriangleIcon /> DOWN
              </Label>
            ) : (
              raw || "データがありません"
            )}
          </Text>
        </TextContent>
      );
    }

    const isLiveness = (name: string) =>
      name.toLowerCase().includes("liveness");

    return (
      <Stack hasGutter>
        <StackItem>
          <TextContent>
            <Text component="h3">ヘルスチェック</Text>
          </TextContent>
        </StackItem>
        <StackItem>
          <DataList aria-label="health checks" isCompact>
            {checks.map((check) => (
              <DataListItem key={check.name}>
                <DataListItemRow>
                  <DataListItemCells
                    dataListCells={[
                      <DataListCell key="name" width={3}>
                        <strong>{check.name}</strong>
                      </DataListCell>,
                      <DataListCell key="status" width={1}>
                        {statusLabel(check.status)}
                      </DataListCell>,
                    ]}
                  />
                </DataListItemRow>
                {isLiveness(check.name) &&
                  check.data &&
                  Object.keys(check.data).length > 0 && (
                    <DataListItemRow>
                      <DataListItemCells
                        dataListCells={[
                          <DataListCell
                            key="sub"
                            style={{ paddingLeft: 24, paddingTop: 0 }}
                          >
                            <DataList
                              aria-label={`${check.name} details`}
                              isCompact
                              style={{ border: "none" }}
                            >
                              {Object.entries(check.data).map(([ch, val]) => (
                                <DataListItem key={ch}>
                                  <DataListItemRow>
                                    <DataListItemCells
                                      dataListCells={[
                                        <DataListCell key="ch" width={3}>
                                          <span
                                            style={{
                                              color:
                                                "var(--pf-global--Color--200)",
                                              paddingLeft: 16,
                                            }}
                                          >
                                            {ch}
                                          </span>
                                        </DataListCell>,
                                        <DataListCell key="val" width={1}>
                                          <Label
                                            color={
                                              val === "[OK]" ? "green" : "red"
                                            }
                                            isCompact
                                          >
                                            {val}
                                          </Label>
                                        </DataListCell>,
                                      ]}
                                    />
                                  </DataListItemRow>
                                </DataListItem>
                              ))}
                            </DataList>
                          </DataListCell>,
                        ]}
                      />
                    </DataListItemRow>
                  )}
              </DataListItem>
            ))}
          </DataList>
        </StackItem>
      </Stack>
    );
  }

  resourceMetricsPanel(key: string) {
    const m = this.state.serviceMetrics[key];
    const healthStatus = this.state.serviceHealth[key] ?? "CHECKING";

    const fmtBytes = (b: number) => {
      if (b >= 1073741824) return `${(b / 1073741824).toFixed(1)} GB`;
      if (b >= 1048576) return `${(b / 1048576).toFixed(0)} MB`;
      return `${(b / 1024).toFixed(0)} KB`;
    };
    const fmtUptime = formatSeconds;

    if (healthStatus === "CHECKING") {
      return (
        <TextContent>
          <Text component="h3">JVM の情報</Text>
          <Spinner size="sm" />
        </TextContent>
      );
    }

    if (healthStatus === "UNKNOWN" || !m) {
      const { serviceMetricsError } = this.state;
      return (
        <TextContent>
          <Text component="h3">JVM の情報</Text>
          <Text>
            <span style={{ color: "var(--pf-global--Color--200)" }}>
              {healthStatus === "UNKNOWN"
                ? "URL がありません。クラスタの設定でドメインを登録してください。"
                : serviceMetricsError
                  ? `問い合わせに失敗しました: ${serviceMetricsError}`
                  : "メトリクスがありません。"}
            </span>
          </Text>
        </TextContent>
      );
    }

    if (m.error) {
      return (
        <TextContent>
          <Text component="h3">JVM の情報</Text>
          <Text>
            <span style={{ color: "var(--pf-global--Color--200)" }}>
              {m.error}
            </span>
          </Text>
        </TextContent>
      );
    }

    const cpuPct = Math.round(m.cpuUsage * 100 * 10) / 10;
    const cpuFree = Math.round((100 - cpuPct) * 10) / 10;
    const cpuColor =
      cpuPct > 80 ? "#c9190b" : cpuPct > 50 ? "#f0ab00" : "#3e8635";

    const heapUsedMB = Math.round(m.heapUsedBytes / 1048576);
    const nonHeapUsedMB = Math.round((m.nonHeapUsedBytes || 0) / 1048576);
    const memTotal = heapUsedMB + nonHeapUsedMB;

    return (
      <Stack hasGutter>
        <StackItem>
          <TextContent>
            <Text component="h3">JVM の情報</Text>
          </TextContent>
        </StackItem>
        <StackItem>
          <DescriptionList isHorizontal isCompact>
            <DescriptionListGroup>
              <DescriptionListTerm>稼働時間</DescriptionListTerm>
              <DescriptionListDescription>
                {fmtUptime(m.uptimeSeconds)}
              </DescriptionListDescription>
            </DescriptionListGroup>
            <DescriptionListGroup>
              <DescriptionListTerm>スレッド数</DescriptionListTerm>
              <DescriptionListDescription>
                {m.liveThreads}
              </DescriptionListDescription>
            </DescriptionListGroup>
          </DescriptionList>
        </StackItem>

        {/* Charts row */}
        <StackItem>
          <div
            style={{
              display: "flex",
              gap: "32px",
              alignItems: "flex-start",
              flexWrap: "wrap",
            }}
          >
            {/* CPU Donut */}
            <div style={{ textAlign: "center" }}>
              <div style={{ height: 160, width: 200 }}>
                <ChartDonut
                  ariaDesc="CPU Usage"
                  ariaTitle="CPU"
                  data={[
                    { x: "Used", y: cpuPct },
                    { x: "Free", y: cpuFree },
                  ]}
                  labels={({ datum }) => `${datum.x}: ${datum.y}%`}
                  colorScale={[cpuColor, "#d2d2d2"]}
                  title={`${cpuPct}%`}
                  subTitle="CPU"
                  height={160}
                  width={200}
                  padding={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  style={{ data: { stroke: "none" } }}
                />
              </div>
              <div
                style={{
                  fontSize: "0.75rem",
                  color: "var(--pf-global--Color--200)",
                  marginTop: 4,
                }}
              >
                System CPU Usage
              </div>
            </div>

            {/* Memory Donut */}
            {memTotal > 0 && (
              <div style={{ textAlign: "center" }}>
                <div style={{ height: 160, width: 200 }}>
                  <ChartDonut
                    ariaDesc="Memory Usage"
                    ariaTitle="Memory"
                    data={[
                      { x: "Heap", y: heapUsedMB },
                      { x: "NonHeap", y: nonHeapUsedMB },
                    ]}
                    labels={({ datum }) => `${datum.x}: ${datum.y} MB`}
                    colorScale={["#0066cc", "#8476d1"]}
                    title={fmtBytes(
                      m.heapUsedBytes + (m.nonHeapUsedBytes || 0),
                    )}
                    subTitle="Used"
                    height={160}
                    width={200}
                    padding={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    style={{ data: { stroke: "none" } }}
                  />
                </div>
                <div
                  style={{
                    fontSize: "0.75rem",
                    color: "var(--pf-global--Color--200)",
                    marginTop: 4,
                  }}
                >
                  <span style={{ color: "#0066cc" }}>■</span> Heap {heapUsedMB}
                  MB &nbsp;
                  <span style={{ color: "#8476d1" }}>■</span> NonHeap{" "}
                  {nonHeapUsedMB}MB
                </div>
              </div>
            )}
          </div>
        </StackItem>
      </Stack>
    );
  }

  clusterBadge(cluster: ClusterName) {
    const color =
      cluster === "a-cluster"
        ? "purple"
        : cluster === "c-cluster"
          ? "orange"
          : cluster === "f-cluster"
            ? "green"
            : "cyan";
    return (
      <Label
        color={color}
        isCompact
        style={{ fontFamily: "monospace", fontSize: "0.7em" }}
      >
        {cluster}
      </Label>
    );
  }

  componentRow(
    key: string,
    chartContent: React.ReactNode,
    detailContent: React.ReactNode,
  ) {
    const { label } = REPOS[key];
    // Cluster Settings の serviceCluster を優先し、未設定時は REPOS のデフォルト値を使う
    const cluster: ClusterName =
      (this.context?.settings?.serviceCluster?.[key] as ClusterName) ??
      REPOS[key].cluster;
    return (
      <DataListItem key={key} id={key}>
        <DataListItemRow>
          <DataListItemCells
            dataListCells={[
              <DataListCell key="info" width={2}>
                <Flex direction={{ default: "column" }}>
                  <FlexItem>
                    <Flex
                      alignItems={{ default: "alignItemsCenter" }}
                      spaceItems={{ default: "spaceItemsSm" }}
                    >
                      <FlexItem>
                        <Title headingLevel="h3" size="xl">
                          {label}
                        </Title>
                      </FlexItem>
                      <FlexItem>{this.clusterBadge(cluster)}</FlexItem>
                      <FlexItem>{this.healthLabel(key)}</FlexItem>
                    </Flex>
                    <small style={{ color: "var(--pf-global--Color--200)" }}>
                      {REPOS[key].desc}
                    </small>
                  </FlexItem>
                </Flex>
              </DataListCell>,
              <DataListCell key="chart" width={3}>
                {chartContent}
              </DataListCell>,
              <DataListAction
                key="action"
                id={`${key}-action`}
                aria-label={`${key} actions`}
                aria-labelledby={key}
              >
                <Stack>
                  <StackItem>
                    <Button
                      variant={ButtonVariant.secondary}
                      onClick={() =>
                        this.openDrawer(key, `${label} の詳細`, detailContent)
                      }
                    >
                      詳細
                    </Button>
                  </StackItem>
                </Stack>
              </DataListAction>,
            ]}
          />
        </DataListItemRow>
      </DataListItem>
    );
  }

  render() {
    const {
      isDrawerExpanded,
      drawerTitle,
      drawerContent: drawerBody,
      selectedDataListItemId,
      inventory,
      inventoryLoading,
      backendHealth,
    } = this.state;

    const droneItems = inventory.filter((i) =>
      ["DRONE", "drone", "Drone"].some((k) =>
        i.itemName.toUpperCase().includes(k.toUpperCase()),
      ),
    );

    const inventorySummary = (
      <Flex direction={{ default: "column" }}>
        {inventory.slice(0, 4).map((i) => {
          const pct =
            i.capacity > 0 ? Math.round((i.remaining / i.capacity) * 100) : 0;
          return (
            <FlexItem key={i.itemName}>
              <Label
                color={pct < 20 ? "red" : pct < 50 ? "orange" : "green"}
                isCompact
              >
                {i.itemName}: {pct}%
              </Label>
            </FlexItem>
          );
        })}
      </Flex>
    );

    const panelContent = (
      <DrawerPanelContent minSize="420px">
        <DrawerHead>
          <Title headingLevel="h2" size="xl">
            {drawerTitle}
          </Title>
          <DrawerActions>
            <DrawerCloseButton onClick={this.onCloseDrawerClick} />
          </DrawerActions>
        </DrawerHead>
        <DrawerPanelBody>{drawerBody}</DrawerPanelBody>
      </DrawerPanelContent>
    );

    const drawerContent = (
      <DataList
        aria-label="system components"
        selectedDataListItemId={selectedDataListItemId}
        onSelectDataListItem={(id) =>
          this.setState({ selectedDataListItemId: id })
        }
      >
        {this.componentRow(
          "Web",
          this.podSummary("Web"),
          this.repoDetail("Web"),
        )}

        {this.componentRow(
          "Counter",
          this.podSummary("Counter"),
          this.repoDetail("Counter"),
        )}

        {this.componentRow(
          "QDCA10",
          this.podSummary("QDCA10"),
          this.repoDetail("QDCA10", this.inventoryDetail(droneItems)),
        )}

        {this.componentRow(
          "QDCA10Pro",
          this.podSummary("QDCA10Pro"),
          this.repoDetail("QDCA10Pro", this.inventoryDetail(droneItems)),
        )}

        {this.componentRow(
          "Inventory",
          <div style={{ display: "flex", gap: 16, alignItems: "flex-start" }}>
            {inventoryLoading ? <Spinner size="md" /> : inventorySummary}
            {this.podSummary("Inventory")}
          </div>,
          this.repoDetail("Inventory", this.inventoryDetail(inventory)),
        )}

        {this.componentRow(
          "ProductionControl",
          this.podSummary("ProductionControl"),
          this.repoDetail("ProductionControl"),
        )}

        {this.componentRow(
          "Homeoffice",
          this.podSummary("Homeoffice"),
          this.repoDetail(
            "Homeoffice",
            <TextContent>
              <Text component="h3">GraphQL バックエンド</Text>
              <Text>
                状態:{" "}
                {backendHealth === "ok"
                  ? "✅ 応答あり"
                  : backendHealth === "error"
                    ? "❌ 応答なし"
                    : "⏳ 確認中"}
              </Text>
            </TextContent>,
          ),
        )}

        {this.componentRow(
          "HomeofficUI",
          this.podSummary("HomeofficUI"),
          this.repoDetail(
            "HomeofficUI",
            <TextContent>
              <Text component="h3">この画面</Text>
              <Text>
                この画面が表示できているので、サービスは動いています。
              </Text>
            </TextContent>,
          ),
        )}

        {this.componentRow(
          "CustomerUI",
          this.podSummary("CustomerUI"),
          this.repoDetail("CustomerUI"),
        )}
        {this.componentRow(
          "Factory",
          this.podSummary("Factory"),
          this.repoDetail("Factory"),
        )}
      </DataList>
    );

    return (
      <React.Fragment>
        <PageHeader
          title="システム"
          description="サービスごとの Pod の状態、再起動の回数、起動時間、CPU、メモリ"
        />
        <PageSection
          variant={PageSectionVariants.light}
          padding={{ default: "noPadding" }}
        >
          <Drawer isExpanded={isDrawerExpanded} isInline>
            <DrawerContent panelContent={panelContent}>
              <DrawerContentBody>{drawerContent}</DrawerContentBody>
            </DrawerContent>
          </Drawer>
        </PageSection>
      </React.Fragment>
    );
  }
}
