import * as React from "react";
import {
  PageSection,
  PageSectionVariants,
  TextContent,
  Text,
  Card,
  CardBody,
  CardTitle,
  Form,
  FormGroup,
  Slider,
  ActionGroup,
  Button,
  Alert,
  AlertActionCloseButton,
  Modal,
  ModalVariant,
  Spinner,
} from "@patternfly/react-core";
import ExclamationTriangleIcon from "@patternfly/react-icons/dist/js/icons/exclamation-triangle-icon";
import { gql } from "@apollo/client";
import client from "src/apolloclient";
import { SettingsContext } from "../../utils/SettingsContext";
import { PageHeader } from "../../utils/PageHeader";

const RESET_DATA = gql`
  mutation ResetData {
    resetData {
      success
      message
    }
  }
`;

type State = {
  pollingInterval: number;
  alertThreshold: number;
  saved: boolean;
  resetModalOpen: boolean;
  resetting: boolean;
  resetSuccess: string | null;
  resetError: string | null;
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
      resetModalOpen: false,
      resetting: false,
      resetSuccess: null,
      resetError: null,
    };
    this.handleSave = this.handleSave.bind(this);
    this.handleReset = this.handleReset.bind(this);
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

  handleReset() {
    this.setState({ resetting: true, resetModalOpen: false });
    client
      .mutate({ mutation: RESET_DATA })
      .then((res) => {
        const result = res?.data?.resetData;
        if (result?.success) {
          this.setState({ resetting: false, resetSuccess: result.message });
        } else {
          this.setState({
            resetting: false,
            resetError: result?.message ?? "リセットに失敗しました",
          });
        }
      })
      .catch((err) => {
        this.setState({ resetting: false, resetError: String(err) });
      });
  }

  relatedLinks() {
    const { clusterDomains, serviceCluster } = this.context.settings;
    const links = [
      {
        key: "CustomerUI",
        label: "Customer UI (顧客の画面)",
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
          const domain =
            clusterDomains[serviceCluster[link.key] ?? link.cluster];
          return (
            <li key={link.key} style={{ marginBottom: "8px" }}>
              {domain ? (
                <a
                  href={`https://${link.host}.${domain}${link.path}`}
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
    const {
      pollingInterval,
      alertThreshold,
      saved,
      resetModalOpen,
      resetting,
      resetSuccess,
      resetError,
    } = this.state;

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
          {resetSuccess && (
            <Alert
              variant="success"
              title="データを消しました"
              actionClose={
                <AlertActionCloseButton
                  onClose={() => this.setState({ resetSuccess: null })}
                />
              }
              style={{ marginBottom: "16px" }}
            >
              {resetSuccess}
            </Alert>
          )}
          {resetError && (
            <Alert
              variant="danger"
              title="データを消せませんでした"
              actionClose={
                <AlertActionCloseButton
                  onClose={() => this.setState({ resetError: null })}
                />
              }
              style={{ marginBottom: "16px" }}
            >
              {resetError}
            </Alert>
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

          {/* Data Reset */}
          <Card style={{ borderLeft: "4px solid #c9190b" }}>
            <CardTitle>
              <span style={{ color: "#c9190b", fontWeight: 700 }}>
                <ExclamationTriangleIcon style={{ marginRight: "8px" }} />
                データの削除
              </span>
            </CardTitle>
            <CardBody>
              <TextContent style={{ marginBottom: "16px" }}>
                <Text component="p">
                  データベースの注文データをすべて消します。元に戻せません。
                </Text>
                <Text
                  component="small"
                  style={{ color: "var(--pf-global--Color--200)" }}
                >
                  対象: orders / lineItems / storeServerSales / productSales /
                  productItemSales / averageOrderUpTime
                </Text>
              </TextContent>
              <Button
                variant="danger"
                isLoading={resetting}
                isDisabled={resetting}
                onClick={() => this.setState({ resetModalOpen: true })}
              >
                {resetting ? "削除中…" : "データを消す"}
              </Button>
            </CardBody>
          </Card>
        </PageSection>

        {/* Confirmation Modal */}
        <Modal
          variant={ModalVariant.small}
          title="データの削除の確認"
          titleIconVariant="warning"
          isOpen={resetModalOpen}
          onClose={() => this.setState({ resetModalOpen: false })}
          actions={[
            <Button key="confirm" variant="danger" onClick={this.handleReset}>
              削除する
            </Button>,
            <Button
              key="cancel"
              variant="link"
              onClick={() => this.setState({ resetModalOpen: false })}
            >
              キャンセル
            </Button>,
          ]}
        >
          <TextContent>
            <Text component="p">
              <strong>注文データはすべて完全に消えます。</strong>
            </Text>
            <Text component="p">元に戻せません。よろしいですか?</Text>
          </TextContent>
        </Modal>
      </React.Fragment>
    );
  }
}

const GeneralSettings = GeneralSettingsPage;
export { GeneralSettings };
