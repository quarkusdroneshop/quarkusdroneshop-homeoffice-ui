import * as React from "react";
import {
  Alert,
  Button,
  Card,
  CardBody,
  CardTitle,
  Modal,
  ModalVariant,
  Text,
  TextContent,
  TextInput,
} from "@patternfly/react-core";
import ExclamationTriangleIcon from "@patternfly/react-icons/dist/js/icons/exclamation-triangle-icon";
import { gql } from "@apollo/client";
import client from "src/apolloclient";

const RESET_STATUS = gql`
  query ResetStatus {
    resetStatus {
      state
      message
    }
  }
`;

const RESET_ALL_DATA = gql`
  mutation ResetAllData($passphrase: String) {
    resetAllData(passphrase: $passphrase) {
      state
      message
    }
  }
`;

interface ResetStatus {
  state: string;
  message: string;
}

const VARIANTS: Record<string, "info" | "success" | "danger" | "warning"> = {
  RUNNING: "info",
  SUCCEEDED: "success",
  FAILED: "danger",
  REJECTED: "danger",
  UNAVAILABLE: "warning",
};

export const DataResetCard: React.FunctionComponent = () => {
  const [status, setStatus] = React.useState<ResetStatus | null>(null);
  const [open, setOpen] = React.useState(false);
  const [passphrase, setPassphrase] = React.useState("");
  const [sending, setSending] = React.useState(false);

  const load = React.useCallback(() => {
    client
      .query({ query: RESET_STATUS, fetchPolicy: "no-cache" })
      .then((res) => setStatus(res?.data?.resetStatus ?? null))
      // 実行中はバックエンドも止まるので、次の問い合わせで取り直す
      .catch(() => undefined);
  }, []);

  React.useEffect(() => {
    load();
    const timer = window.setInterval(load, 10000);
    return () => window.clearInterval(timer);
  }, [load]);

  const close = () => {
    setOpen(false);
    setPassphrase("");
  };

  const run = () => {
    setSending(true);
    close();
    client
      .mutate({ mutation: RESET_ALL_DATA, variables: { passphrase } })
      .then((res) => setStatus(res?.data?.resetAllData ?? null))
      .catch((err) => setStatus({ state: "FAILED", message: String(err) }))
      .finally(() => setSending(false));
  };

  const running = sending || status?.state === "RUNNING";

  return (
    <Card style={{ borderLeft: "4px solid #c9190b" }}>
      <CardTitle>
        <span style={{ color: "#c9190b", fontWeight: 700 }}>
          <ExclamationTriangleIcon style={{ marginRight: "8px" }} />
          データの削除
        </span>
      </CardTitle>
      <CardBody>
        {status && VARIANTS[status.state] && (
          <Alert
            isInline
            variant={VARIANTS[status.state]}
            title={status.message}
            style={{ marginBottom: "16px" }}
          />
        )}
        <TextContent style={{ marginBottom: "16px" }}>
          <Text component="p">
            A、B、C
            のデータをすべて消し、マスタと在庫を初期値に戻します。元に戻せません。
          </Text>
          <Text component="small">
            対象: データベース、Kafka の記録、Iceberg の表、Flink
            の途中状態。実行中は、各サービスが止まります。
          </Text>
        </TextContent>
        <Button
          variant="danger"
          isLoading={running}
          isDisabled={running || status?.state === "UNAVAILABLE"}
          onClick={() => setOpen(true)}
        >
          {running ? "削除中…" : "データを消す"}
        </Button>
      </CardBody>
      <Modal
        variant={ModalVariant.small}
        title="データの削除の確認"
        titleIconVariant="warning"
        isOpen={open}
        onClose={close}
        actions={[
          <Button
            key="confirm"
            variant="danger"
            isDisabled={!passphrase}
            onClick={run}
          >
            削除する
          </Button>,
          <Button key="cancel" variant="link" onClick={close}>
            キャンセル
          </Button>,
        ]}
      >
        <TextContent>
          <Text component="p">
            <strong>A、B、C のデータはすべて完全に消えます。</strong>
          </Text>
          <Text component="p">実行するには、合言葉を入力してください。</Text>
        </TextContent>
        <TextInput
          id="reset-passphrase"
          type="password"
          aria-label="合言葉"
          autoComplete="off"
          value={passphrase}
          onChange={(value) => setPassphrase(value)}
        />
      </Modal>
    </Card>
  );
};
