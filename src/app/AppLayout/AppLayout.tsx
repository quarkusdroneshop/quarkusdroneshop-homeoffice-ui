import * as React from "react";
import { NavLink, useLocation, useHistory } from "react-router-dom";
import { Tooltip } from "@patternfly/react-core";
import logo from "@app/images/drone-16x16.png";
// eslint-disable-next-line @typescript-eslint/no-var-requires
const packageJson: { version: string } = require("../../../package.json");
import BellIcon from "@patternfly/react-icons/dist/js/icons/bell-icon";
import CogIcon from "@patternfly/react-icons/dist/js/icons/cog-icon";
import { gql } from "@apollo/client";
import client from "src/apolloclient";
import { subscribeSystemAlerts } from "@app/utils/systemHealthStore";
import { SubMenuContext } from "../utils/PageHeader";
import "@app/app.css";

const GET_FAILED_ORDERS = gql`
  query FailedOrdersCount {
    failedOrders {
      orderId
    }
  }
`;

const GET_INVENTORY = gql`
  query InventoryHealthCheck {
    inventoryLevels {
      itemName
      remaining
      capacity
    }
  }
`;

const SECTIONS = [
  { label: "ダッシュボード", pages: [{ label: "ダッシュボード", path: "/" }] },
  {
    label: "注文ボード",
    pages: [
      { label: "進行中の注文", path: "/orderboard" },
      { label: "失敗した注文", path: "/support" },
    ],
  },
  { label: "在庫管理", pages: [{ label: "在庫管理", path: "/inventory" }] },
  { label: "納期遵守", pages: [{ label: "納期遵守", path: "/delivery" }] },
  {
    label: "システム",
    pages: [{ label: "システム", path: "/systemcomponents" }],
  },
  {
    label: "設定",
    pages: [
      { label: "一般", path: "/settings/general" },
      { label: "プロフィール", path: "/settings/profile" },
      { label: "クラスタ", path: "/settings/cluster" },
    ],
  },
];

interface IAppLayout {
  children: React.ReactNode;
}

interface NotificationState {
  dlqCount: number;
  systemAlert: boolean;
  alertMessages: string[];
}

const AppLayout: React.FunctionComponent<IAppLayout> = ({ children }) => {
  const [notifications, setNotifications] = React.useState<NotificationState>({
    dlqCount: 0,
    systemAlert: false,
    alertMessages: [],
  });

  // Backend polling (every 30s): DLQ + inventory health
  React.useEffect(() => {
    const poll = () => {
      const msgs: string[] = [];
      let dlq = 0;
      let sysAlert = false;

      client
        .query({ query: GET_FAILED_ORDERS, fetchPolicy: "no-cache" })
        .then((res) => {
          dlq = (res?.data?.failedOrders ?? []).length;
          if (dlq > 0) msgs.push(`DLQ: ${dlq} failed order(s)`);
        })
        .catch(() => {
          sysAlert = true;
          msgs.push("Backend unreachable");
        })
        .finally(() => {
          client
            .query({ query: GET_INVENTORY, fetchPolicy: "no-cache" })
            .then((res) => {
              const levels = res?.data?.inventoryLevels ?? [];
              const critical = levels.filter(
                (i: any) => i.capacity > 0 && i.remaining / i.capacity < 0.1,
              );
              if (critical.length > 0) {
                sysAlert = true;
                msgs.push(
                  `Low inventory: ${critical.map((i: any) => i.itemName).join(", ")}`,
                );
              }
            })
            .catch(() => {})
            .finally(() => {
              setNotifications((prev) => ({
                dlqCount: dlq,
                systemAlert: sysAlert,
                alertMessages: [
                  ...msgs,
                  ...prev.alertMessages.filter(
                    (m) => m.includes("Not fetched") || m.includes("commits"),
                  ),
                ],
              }));
            });
        });
    };

    poll();
    const id = window.setInterval(poll, 30000);
    return () => clearInterval(id);
  }, []);

  // Subscribe to SystemComponents GitHub fetch alerts
  React.useEffect(() => {
    const unsubscribe = subscribeSystemAlerts((sysAlerts) => {
      if (sysAlerts.length > 0) {
        setNotifications((prev) => ({
          ...prev,
          systemAlert: true,
          alertMessages: [
            ...prev.alertMessages.filter(
              (m) =>
                !m.includes("Not fetched") &&
                !m.includes("commits") &&
                !m.includes("No recent"),
            ),
            ...sysAlerts,
          ],
        }));
      }
    });
    return unsubscribe;
  }, []);

  const hasAlert = notifications.dlqCount > 0 || notifications.systemAlert;
  const tooltipMsg =
    notifications.alertMessages.length > 0
      ? notifications.alertMessages.join(" / ")
      : "すべて正常";

  const location = useLocation();
  const history = useHistory();

  const current = SECTIONS.find((section) =>
    section.pages.some((page) => page.path === location.pathname),
  );

  return (
    <div className="ho-app">
      <a className="ho-skip" href="#primary-app-container">
        Skip to Content
      </a>
      <header className="ho-header">
        <button
          type="button"
          className="ho-logo"
          onClick={() => history.push("/")}
        >
          <img src={logo} alt="Quarkus Droneshop Homeoffice" />
          <span>Quarkus Droneshop Homeoffice</span>
        </button>
        <nav className="ho-nav" aria-label="メインメニュー">
          {SECTIONS.filter((section) => section.label !== "設定").map(
            (section) => (
              <NavLink
                key={section.label}
                to={section.pages[0].path}
                className={section === current ? "ho-on" : ""}
                isActive={() => section === current}
              >
                {section.label}
                {section.label === "注文ボード" &&
                  notifications.dlqCount > 0 && (
                    <span className="ho-badge">{notifications.dlqCount}</span>
                  )}
              </NavLink>
            ),
          )}
        </nav>
        <div className="ho-tools app-notification-badge">
          <Tooltip content={tooltipMsg} position="bottom">
            <span
              style={{
                position: "relative",
                display: "inline-flex",
                cursor: "default",
              }}
            >
              <BellIcon
                style={{ color: "#aab2c8", fontSize: "18px" }}
                aria-label={hasAlert ? "システム警告あり" : "通知なし"}
              />
              {hasAlert && <span className="app-notification-dot" />}
            </span>
          </Tooltip>
          <NavLink
            to="/settings/general"
            className={current?.label === "設定" ? "ho-gear ho-on" : "ho-gear"}
            isActive={() => current?.label === "設定"}
            aria-label="設定"
            title="設定"
          >
            <CogIcon />
          </NavLink>
          <span>Release {packageJson.version}</span>
        </div>
      </header>
      <main id="primary-app-container" className="ho-main" tabIndex={-1}>
        <SubMenuContext.Provider
          value={
            current && current.pages.length > 1 ? (
              <nav
                className="ho-subnav"
                aria-label={`${current.label}のページ`}
              >
                {current.pages.map((page) => (
                  <NavLink
                    key={page.path}
                    exact
                    to={page.path}
                    activeClassName="ho-on"
                  >
                    {page.label}
                  </NavLink>
                ))}
              </nav>
            ) : null
          }
        >
          {children}
        </SubMenuContext.Provider>
      </main>
    </div>
  );
};

export { AppLayout };
