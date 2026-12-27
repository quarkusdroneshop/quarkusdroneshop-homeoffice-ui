import { gql } from '@apollo/client';

export const GET_STOCK = gql`
  query Stock {
    warehousePartLevels {
      partId
      quantity
      restockSeconds
    }
    warehouseInventoryLevels {
      item
      inStockQuantity
    }
  }
`;

export const GET_RESTOCK_ORDERS = gql`
  query RestockOrders {
    restockOrders {
      requestId
      itemId
      quantity
      note
      state
      requestedAt
    }
  }
`;

export const REQUEST_RESTOCK = gql`
  mutation RequestRestock($kind: String!, $itemId: String!, $quantity: Int!, $note: String) {
    requestRestock(kind: $kind, itemId: $itemId, quantity: $quantity, note: $note) {
      success
      message
    }
  }
`;

export interface RestockOrder {
  requestId: string;
  itemId: string;
  quantity: number;
  note?: string;
  state: 'PENDING' | 'APPROVED' | 'REJECTED';
  requestedAt: string;
}

export const ORDER_LABEL: Record<RestockOrder['state'], string> = {
  PENDING: '承認待ち', APPROVED: '承認', REJECTED: '却下',
};

export type Kind = 'part' | 'item';

export interface StockRow {
  kind: Kind;
  id: string;
  name: string;
  category: string;
  quantity: number;
  restockSeconds?: number;
}

export type Status = 'out' | 'low' | 'ok';

export const statusOf = (quantity: number, lowThreshold: number): Status =>
  quantity <= 0 ? 'out' : quantity <= lowThreshold ? 'low' : 'ok';

export const STATUS_LABEL: Record<Status, string> = { out: '在庫切れ', low: '残りわずか', ok: '十分' };

// 部品 ID の先頭の語で分類する。知らない語は「その他」
const CATEGORIES: Record<string, string> = {
  FRAME: 'フレーム', MOTOR: 'モーター', PROP: 'プロペラ', BATTERY: 'バッテリー', SPARE: 'バッテリー',
  GUARD: 'ガード', ESC: '制御', FC: '制御', CAMERA: 'カメラ', SENSOR: 'センサー', RC: '送信機',
  CANOPY: '外装', LED: '外装', BUZZER: '外装', CASE: 'ケース・充電', CHARGER: 'ケース・充電', PAD: 'ケース・充電',
};

// 品名は production-control の部品カタログ (Flyway) の写し。無い部品は ID を表示する
const NAMES: Record<string, string> = {
  BATTERY_2S: 'バッテリー 2S',
  BATTERY_4S: 'バッテリー 4S',
  BATTERY_6S: '大容量バッテリー 6S',
  BUZZER: '紛失防止ブザー',
  CAMERA_4K: '4K ジンバルカメラ',
  CAMERA_HD: 'HD カメラ',
  CANOPY_LITE: '軽量キャノピー',
  CANOPY_MOUNT: 'カメラマウント付きキャノピー',
  CARE_1Y: '保証サービス 1年',
  CASE_L: 'ハードケース',
  CASE_S: '収納バッグ',
  CHARGER_HUB: '充電ハブ',
  ESC_40A: '4in1 ESC 40A',
  FC_BASIC: 'フライトコントローラー Basic',
  FC_PRO: 'フライトコントローラー Pro',
  FRAME_L: '業務用フレーム L',
  FRAME_M: 'カーボンフレーム M',
  FRAME_S: 'カーボンフレーム S',
  GOGGLES: 'FPV ゴーグル',
  GUARD_LARGE: 'プロペラガード 大',
  GUARD_SMALL: 'プロペラガード 小',
  LED_STRIP: 'LED ストリップ',
  MOTOR_HEAVY: '高出力モーター 6S',
  MOTOR_LIGHT: '軽量モーター 2S',
  MOTOR_STD: '標準モーター 4S',
  PAD_L: 'ランディングパッド L',
  PAD_M: 'ランディングパッド M',
  PROP_LARGE: 'プロペラ 10インチ',
  PROP_MID: 'プロペラ 5インチ',
  PROP_SMALL: 'プロペラ 3インチ',
  RC_BASIC: '送信機 (スマホ接続)',
  RC_SCREEN: '画面付き送信機',
  SD_128: 'microSD 128GB',
  SENSOR_GPS: '高精度 GPS',
  SENSOR_LIDAR: 'LiDAR センサー',
  SPARE_BATTERY_L: '予備バッテリー 大型',
  SPARE_BATTERY_S: '予備バッテリー 小型',
};

export const toRows = (data: any): StockRow[] => [
  ...(data?.warehousePartLevels ?? []).map((p: any) => ({
    kind: 'part' as Kind,
    id: p.partId,
    name: NAMES[p.partId] ?? p.partId,
    category: CATEGORIES[p.partId.split('_')[0]] ?? 'その他',
    quantity: p.quantity,
    restockSeconds: p.restockSeconds,
  })),
  ...(data?.warehouseInventoryLevels ?? []).map((i: any) => ({
    kind: 'item' as Kind,
    id: i.item,
    name: i.item,
    category: '機材',
    quantity: i.inStockQuantity,
  })),
];
