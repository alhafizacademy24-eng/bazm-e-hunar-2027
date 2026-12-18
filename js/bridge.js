/* =========================================
   BAZM-E-HUNAR 2027
   GitHub Pages - Apps Script Bridge
   ========================================= */

const BEH_CONFIG = {
  API_URL: "https://script.google.com/macros/s/AKfycbyl_k2dk7N6A_nTfBKCxKVkWl2qz59ees5I1tzH8ftXziuRZuqxJh9RLm3oJ2RLe3vGNA/exec",
  TIMEOUT: 60000
};

const BEH_ALLOWED_ACTIONS = [
  "requestAdminOtp",
  "verifyAdminOtp",
  "getAdminSession",
  "logoutAdmin",
  "getDashboardData",
  "getAdminLists",
  "getAdminLists",
  "addAdminUser",
  "updateAdminStatus",
  "updateEvent",
  "updateRegistrationSetting",
  "setJudgeCount",
  "getBrandingAssets",
  "getLoginBrandingAssets",
  "getPaymentReviewList",
  "getPaymentScreenshot",
  "reviewPayment",
  "getPublicRegistrationInfo",
  "submitPublicRegistration"
];

let behFrame = null;
let behReady = false;
let behQueue = [];
let behRequests = new Map();

function initialiseBridge() {
  if (behFrame) return;

  window.addEventListener("message", handleBridgeMessage);

  behFrame = document.createElement("iframe");
  behFrame.id = "behAppsScriptBridge";
  behFrame.src = BEH_CONFIG.API_URL + "?page=bridge";

  Object.assign(behFrame.style, {
    position: "absolute",
    width: "1px",
    height: "1px",
    border: "0",
    opacity: "0",
    pointerEvents: "none"
  });

  document.body.appendChild(behFrame);
}

function handleBridgeMessage(event) {
  if (!behFrame || event.source !== behFrame.contentWindow) return;

  const message = event.data;

  if (!message || message.source !== "BEH_BRIDGE") return;

  if (message.type === "READY") {
    behReady = true;

    const queued = [...behQueue];
    behQueue = [];

    queued.forEach(sendBridgeRequest);
    return;
  }

  if (message.type !== "RESULT") return;

  const request = behRequests.get(message.id);
  if (!request) return;

  clearTimeout(request.timer);
  behRequests.delete(message.id);

  if (message.success) {
    request.resolve(message.result);
  } else {
    request.reject(
      new Error(message.error || "Server request failed.")
    );
  }
}

function sendBridgeRequest(request) {
  if (!behReady || !behFrame) {
    behQueue.push(request);
    return;
  }

  request.timer = setTimeout(() => {
    behRequests.delete(request.id);
    request.reject(
      new Error("Server request timed out. Please try again.")
    );
  }, BEH_CONFIG.TIMEOUT);

  behRequests.set(request.id, request);

  behFrame.contentWindow.postMessage({
    source: "BEH_PARENT",
    type: "CALL",
    id: request.id,
    functionName: request.action,
    args: request.args
  }, "*");
}

function callServer(action, ...args) {
  return new Promise((resolve, reject) => {
    if (!BEH_ALLOWED_ACTIONS.includes(action)) {
      reject(new Error("This server operation is not permitted."));
      return;
    }

    if (!behFrame) {
      reject(new Error("Communication bridge has not been initialised."));
      return;
    }

    const request = {
      id: "BEH-" + Date.now() + "-" +
          Math.random().toString(36).slice(2),
      action,
      args,
      resolve,
      reject
    };

    sendBridgeRequest(request);
  });
}

document.addEventListener("DOMContentLoaded", initialiseBridge);
