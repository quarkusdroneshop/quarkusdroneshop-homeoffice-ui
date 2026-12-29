import * as React from "react";
import {
  PageSection,
  PageSectionVariants,
  Card,
  CardBody,
  CardTitle,
  Form,
  FormGroup,
  Slider,
  ActionGroup,
  Button,
  Alert,
} from "@patternfly/react-core";
import { SettingsContext } from "../../utils/SettingsContext";
import { PageHeader } from "../../utils/PageHeader";
import { DataResetCard } from "./DataResetCard";
import { siteHost } from "@app/utils/siteHost";

type State = {
  pollingInterval: number;
  alertThreshold: number;
  saved: boolean;
};

class GeneralSettingsPage extends React.Component<{}, State> {
  static contextType = SettingsContext;
  context!: React.ContextType<typeof SettingsContext>;

  constructor(props: {}) {
    super(props);
    this.state = {
      pollingInterval: 3,
      alertThreshold: 20,
      saved: false,
    };
    this.handleSave = this.handleSave.bind(this);
  }

  componentDidMount() {
    const { settings } = this.context;
    this.setState({
      pollingInterval: Math.round(settings.pollingIntervalMs / 1000),
      alertThreshold: settings.inventoryAlertThreshold,
    });
  }

  handleSave() {
    const { updateSettings } = this.context;
    const { pollingInterval, alertThreshold } = this.state;
    updateSettings({
      pollingIntervalMs: pollingInterval * 1000,
      inventoryAlertThreshold: alertThreshold,
    });
    this.setState({ saved: true });
    setTimeout(() => this.setState({ saved: false }), 3000);
  }

  relatedLinks() {
    const { clusterDomains, serviceCluster } = this.context.settings;
    const links = [
      {
        key: "CustomerUI",
        label: "顧客360の画面",
        host: "homecustomer-ui-quarkusdroneshop-demo",
        path: "/",
        cluster: "c-cluster",
      },
      {
        key: "ProductionControl",
        label: "生産管理の画面",
        host: "production-control-quarkusdroneshop-demo",
        path: "/admin",
        cluster: "b-cluster",
      },
    ] as const;
    return (
      <ul>
        {links.map((link) => {
          const cluster = serviceCluster[link.key] ?? link.cluster;
          const domain = clusterDomains[cluster];
          return (
            <li key={link.key} style={{ marginBottom: "8px" }}>
              {domain ? (
                <a
                  href={`https://${siteHost(link.host, cluster)}.${domain}${link.path}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  {link.label}
                </a>
              ) : (
                <span>
                  {link.label} — クラスタの設定でドメインを登録してください
                </span>
              )}
            </li>
          );
        })}
      </ul>
    );
  }

  render() {
    const { pollingInterval, alertThreshold, saved } = this.state;

    return (
      <React.Fragment>
        <PageHeader
          title="一般の設定"
          description="画面の更新間隔、残りわずかの基準、データの管理を設定します。"
        />

        <PageSection variant={PageSectionVariants.default}>
          {saved && (
            <Alert
              variant="success"
              title="設定を保存しました"
              style={{ marginBottom: "16px" }}
            />
          )}
          {/* 関連する画面 */}
          <Card style={{ marginBottom: "24px" }}>
            <CardTitle>関連する画面</CardTitle>
            <CardBody>{this.relatedLinks()}</CardBody>
          </Card>

          {/* Data Fetching */}
          <Card style={{ marginBottom: "24px" }}>
            <CardTitle>データの取得</CardTitle>
            <CardBody>
              <Form>
                <FormGroup
                  label={`更新間隔: ${pollingInterval} 秒`}
                  fieldId="polling-interval"
                  helperText="ダッシュボードと注文ボードを自動で更新する間隔です (1〜60 秒)"
                >
                  <Slider
                    id="polling-interval"
                    value={pollingInterval}
                    min={1}
                    max={60}
                    step={1}
                    showBoundaries
                    isInputVisible
                    inputValue={pollingInterval ?? 0}
                    onChange={(_e, val) =>
                      this.setState({ pollingInterval: val ?? pollingInterval })
                    }
                  />
                </FormGroup>

                <FormGroup
                  label={`残りわずかと表示する残数: ${alertThreshold} 個`}
                  fieldId="alert-threshold"
                  helperText="残数がこの数以下の部品と機材を「残りわずか」と表示します (1〜50 個)"
                >
                  <Slider
                    id="alert-threshold"
                    value={alertThreshold}
                    min={1}
                    max={50}
                    step={1}
                    showBoundaries
                    isInputVisible
                    inputValue={alertThreshold ?? 0}
                    onChange={(_e, val) =>
                      this.setState({ alertThreshold: val ?? alertThreshold })
                    }
                  />
                </FormGroup>

                <ActionGroup>
                  <Button variant="primary" onClick={this.handleSave}>
                    保存
                  </Button>
                  <Button
                    variant="link"
                    onClick={() =>
                      this.setState({ pollingInterval: 3, alertThreshold: 20 })
                    }
                  >
                    初期値に戻す
                  </Button>
                </ActionGroup>
              </Form>
            </CardBody>
          </Card>

          <DataResetCard />
        </PageSection>
      </React.Fragment>
    );
  }
}

const GeneralSettings = GeneralSettingsPage;
export { GeneralSettings };
