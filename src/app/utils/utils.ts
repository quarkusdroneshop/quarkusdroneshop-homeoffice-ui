export function accessibleRouteChangeHandler() {
  return window.setTimeout(() => {
    const mainContainer = document.getElementById('primary-app-container');
    if (mainContainer) {
      // 上に固定したヘッダーの下にタイトルが隠れないように、フォーカスではスクロールさせず、先頭を表示する
      mainContainer.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  }, 50);
}
