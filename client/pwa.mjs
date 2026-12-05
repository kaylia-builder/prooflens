export function setupPwa({ window, navigator, document, localizeText }) {
  const button = document.getElementById("install-app");
  const status = document.getElementById("install-status");
  let promptEvent;
  const installed = () => window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone === true;
  const show = (source) => { status.hidden = false; localizeText(status, source); };
  if (installed()) button.hidden = true;
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault(); promptEvent = event;
    if (!installed()) button.hidden = false;
  });
  window.addEventListener("appinstalled", () => {
    promptEvent = undefined; button.hidden = true;
    show("应用已安装。请从桌面或应用列表打开 ProofLens。");
  });
  button.addEventListener("click", async () => {
    if (!promptEvent) {
      show("可在支持的浏览器菜单中选择“安装应用”或“添加到主屏幕”。桌面钱包签名请使用安装了 Concordium 扩展的 Chrome。");
      return;
    }
    const event = promptEvent; promptEvent = undefined;
    button.disabled = true;
    try {
      await event.prompt();
      const choice = await event.userChoice;
      show(choice.outcome === "accepted" ? "安装请求已接受，正在等待浏览器完成安装。" : "已取消安装，可以继续使用网页。");
    } catch { show("浏览器未能打开安装窗口，请从浏览器菜单尝试安装。"); }
    finally { button.disabled = false; }
  });
  if ("serviceWorker" in navigator && window.isSecureContext) {
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" })
      .catch(() => show("离线提示页暂未就绪，在线工作台仍可使用。"));
  }
}
