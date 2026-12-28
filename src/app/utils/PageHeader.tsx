import * as React from "react";

/** 画面の切り替え (サブメニュー)。中身は AppLayout が渡す。 */
export const SubMenuContext = React.createContext<React.ReactNode>(null);

/** どの画面も「タイトル、説明、サブメニュー」の順で始め、その下に内容を表示する。 */
export const PageHeader: React.FunctionComponent<{
  title: string;
  description: React.ReactNode;
}> = ({ title, description }) => {
  const subMenu = React.useContext(SubMenuContext);
  return (
    <div className="ho-head">
      <h1>{title}</h1>
      <p className="ho-sub">{description}</p>
      {subMenu}
    </div>
  );
};
