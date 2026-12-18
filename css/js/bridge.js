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
  "getBrandingAssets",
  "updateRegistrationSetting",
  "getPaymentReviewList",
  "getPaymentScreenshot",
  "reviewPayment",
  "updateEvent",
  "setJudgeCount",
  "addAdminUser",
  "updateAdminStatus",
  "getLoginBrandingAssets"
];

let behFrame = null;
let behReady = false;
let behQueue = [];
let behRequests = new Map();

/* Create hidden Apps Script iframe */

function initialiseBridge() {

  if (behFrame) return;

  behFrame = document.createElement("iframe");

  behFrame.id = "behAppsScriptBridge";

  behFrame.src = BEH_CONFIG.API_URL + "?page=bridge";

  behFrame.style.position = "absolute";
  behFrame.style.width = "1px";
  behFrame.style.height = "1px";
  behFrame.style.border = "0";
  behFrame.style.opacity = "0";
  behFrame.style.pointerEvents = "none";

  document.body.appendChild(behFrame);

  window.addEventListener("message", handleBridgeMessage);

}

/* Handle messages from Apps Script */

function handleBridgeMessage(event) {

  if (!behFrame || event.source !== behFrame.contentWindow) {
    return;
  }

  const message = event.data;

  if (!message || message.source !== "BEH_BRIDGE") {
    return;
  }

  if (message.type === "READY") {

    behReady = true;

    const queued = [...behQueue];

    behQueue = [];

    queued.forEach(sendBridgeRequest);

    return;
  }

  const request = behRequests.get(message.id);

  if (!request) return;

  clearTimeout(request.timer);

  behRequests.delete(message.id);

  if (message.success) {
    request.resolve(message.result);
  } else {
    request.reject(new Error(message.result || "Server request failed."));
  }

}

/* Send request to Apps Script */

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

    source: "BEH_FRONTEND",
    id: request.id,
    action: request.action,
    args: request.args

  }, "*");

}

/* Main function used by the dashboard */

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

    if (behReady) {
      sendBridgeRequest(request);
    } else {
      behQueue.push(request);
    }

  });

}

/* Start bridge when page loads */

document.addEventListener("DOMContentLoaded", function() {

  initialiseBridge();

});
