import { siteHost } from "./siteHost";

const SINGLE = "homeoffice-ui-quarkusdroneshop-demo-c.apps.example.com";

describe("siteHost", () => {
  it("複数クラスタ構成では、名前を変えない", () => {
    expect(siteHost("web-quarkusdroneshop-demo", "a-cluster", "homeoffice-ui-quarkusdroneshop-demo.apps.c.example.com"))
      .toBe("web-quarkusdroneshop-demo");
  });
  it("1 クラスタ構成では、置き先のサイトを付ける", () => {
    expect(siteHost("web-quarkusdroneshop-demo", "a-cluster", SINGLE)).toBe("web-quarkusdroneshop-demo-a");
    expect(siteHost("inventory-quarkusdroneshop-demo", "b-cluster", SINGLE)).toBe("inventory-quarkusdroneshop-demo-b");
  });
  it("工場は B を指す", () => {
    expect(siteHost("factory-quarkusdroneshop-demo", "f-cluster", SINGLE)).toBe("factory-quarkusdroneshop-demo-b");
  });
});
