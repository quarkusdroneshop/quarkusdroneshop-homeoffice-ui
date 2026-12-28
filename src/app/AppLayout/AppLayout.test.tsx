import * as React from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ApolloProvider } from "@apollo/react-hooks";
import mockClient from "src/__mocks__/apolloclient";

import { AppLayout } from "./AppLayout";
import { PageHeader } from "../utils/PageHeader";

const renderLayout = (path = "/") =>
  render(
    <ApolloProvider client={mockClient as any}>
      <MemoryRouter initialEntries={[path]}>
        <AppLayout>
          <>
            <div data-testid="child-content">Content</div>
            <PageHeader title="見出し" description="説明" />
          </>
        </AppLayout>
      </MemoryRouter>
    </ApolloProvider>,
  );

describe("AppLayout コンポーネント", () => {
  test("子要素がレンダリングされる", () => {
    renderLayout();
    expect(screen.getByTestId("child-content")).toBeInTheDocument();
  });

  test("ロゴ画像が表示される", () => {
    renderLayout();
    expect(
      screen.getByAltText("Quarkus Droneshop Homeoffice"),
    ).toBeInTheDocument();
  });

  test("バージョンがヘッダーに表示される", () => {
    renderLayout();
    const pkg = require("/package.json");
    expect(screen.getByText(`Release ${pkg.version}`)).toBeInTheDocument();
  });

  test("主なメニューが6つ表示される", () => {
    renderLayout();
    [
      "ダッシュボード",
      "在庫管理",
      "注文ボード",
      "納期遵守",
      "システム",
      "設定",
    ].forEach((name) =>
      expect(screen.getByRole("link", { name })).toBeInTheDocument(),
    );
  });

  test("設定の中のページを切り替えられる", () => {
    renderLayout("/settings/cluster");
    ["一般", "プロフィール", "クラスタ"].forEach((name) =>
      expect(screen.getByRole("link", { name })).toBeInTheDocument(),
    );
    expect(screen.getByRole("link", { name: "設定" })).toHaveClass("ho-on");
  });

  test("SkipToContent が存在する", () => {
    renderLayout();
    expect(screen.getByText("Skip to Content")).toBeInTheDocument();
  });
});
