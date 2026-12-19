(function (root) {
  "use strict";
  const source = {
    workspace: {
      welcome: "Hello {name}, welcome to {team}.",
      invite: "Invite {{count}} people to {{team}}.",
      usage: "%s used %d credits",
      quota: "Limit reached",
      help: "Read the setup guide"
    },
    billing: {
      due: "%1$s is due on %2$s.",
      cost: "Total: %.2f USD",
      receipt: "Get receipt"
    },
    menu: ["History", "Settings"]
  };
  const fixed = {
    workspace: {
      welcome: "欢迎加入 {team}，{name}。",
      invite: "邀请 {{count}} 人加入 {{team}}。",
      usage: "%s 已使用 %d 点额度",
      quota: "已达上限",
      help: "阅读设置指南"
    },
    billing: {
      due: "%2$s 前应支付 %1$s。",
      cost: "合计：%.2f 美元",
      receipt: "下载收据"
    },
    menu: ["历史记录", "设置"]
  };
  const draft = {
    workspace: {
      welcome: fixed.workspace.welcome,
      invite: "邀请 {{count}} 人加入。",
      usage: "已使用 %d 点额度的用户是 %s",
      quota: null
    },
    billing: {
      due: fixed.billing.due,
      cost: "合计：%f 美元",
      receipt: { label: "下载收据" }
    },
    menu: fixed.menu
  };
  const data = { source, draft, fixed };
  if (typeof module === "object" && module.exports) module.exports = data;
  else root.LocaleProofExamples = data;
})(globalThis);
