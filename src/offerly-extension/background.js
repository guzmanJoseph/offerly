importScripts("submission.js","link.js");
chrome.storage.local.setAccessLevel({accessLevel:"TRUSTED_CONTEXTS"});
chrome.runtime.onMessageExternal.addListener((message,sender)=>{
  if(sender.origin!=="https://offerlyjob.com" || sender.frameId!==0 || message?.type!=="OFFERLY_WEB_LOGOUT") return;
  chrome.storage.local.get("offerlySession").then(async({offerlySession})=>{
    if(!offerlySession?.oauthClient)return;
    await chrome.storage.local.remove("offerlySession");
    await chrome.storage.session.clear();
  });
});
/*
 * Offerly Background Service Worker
 *
 * Features:
 * - Chrome tab-specific side panel
 * - Trusted browser dropdown clicks
 * - Application submission tracking
 * - Automatic Saved -> Applied updates
 *
 * Does not automatically submit applications.
 */

// =========================================
// 1. TAB-SPECIFIC SIDE PANEL
// =========================================

// Let Chrome handle toolbar clicks.
// The manifest must NOT declare default_popup.

chrome.sidePanel
  .setPanelBehavior({
    openPanelOnActionClick: true,
  })
  .catch((error) => {
    console.error(
      "Offerly side panel behavior:",
      error
    );
  });

// Configure a tab-specific panel, without
// configuring a window-wide default panel.

async function configurePanel(tabId) {
  if (!Number.isInteger(tabId)) {
    return;
  }

  try {
    await chrome.sidePanel.setOptions({
      tabId,
      path: "sidepanel.html",
      enabled: true,
    });
  } catch (error) {
    console.warn(
      "Offerly panel configuration:",
      error
    );
  }
}

// Prepare newly opened tabs so the toolbar
// button can open a tab-scoped side panel.

chrome.tabs.onCreated.addListener((tab) => {
  if (tab.id) {
    configurePanel(tab.id);
  }
});

// Prepare the active tab when switching tabs.

chrome.tabs.onActivated.addListener(
  ({ tabId }) => {
    configurePanel(tabId);
  }
);

// Configure tabs that existed before the
// extension was installed or reloaded.

async function initializeSidePanels() {
  try {
    const tabs = await chrome.tabs.query({});

    await Promise.all(
      tabs
        .filter((tab) =>
          Number.isInteger(tab.id)
        )
        .map((tab) =>
          configurePanel(tab.id)
        )
    );
  } catch (error) {
    console.error(
      "Offerly panel initialization:",
      error
    );
  }
}

chrome.runtime.onInstalled.addListener(
  initializeSidePanels
);

chrome.runtime.onStartup.addListener(
  initializeSidePanels
);

// Service workers may restart independently.
initializeSidePanels();


// =========================================
// 2. TRUSTED DROPDOWN CLICKS
// =========================================

function isOfferlyInterface(sender) {
  if (sender.id !== chrome.runtime.id) {
    return false;
  }

  const allowed = [
    chrome.runtime.getURL("popup.html"),
    chrome.runtime.getURL("sidepanel.html"),
  ];

  return allowed.includes(sender.url);
}

async function trustedClick(message, sender) {
  if (!isOfferlyInterface(sender)) {
    throw new Error(
      "Untrusted Offerly request."
    );
  }

  const { tabId, x, y } = message;

  if (
    !Number.isInteger(tabId) ||
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    x < 0 ||
    y < 0
  ) {
    throw new Error(
      "Invalid dropdown click coordinates."
    );
  }

  const tab = await chrome.tabs.get(tabId);

  const [activeTab] = await chrome.tabs.query({
    active: true,
    currentWindow: true,
  });

  if (
    tabId !== activeTab?.id ||
    !/^https:\/\//i.test(tab.url || "")
  ) {
    throw new Error(
      "Select an active HTTPS application tab."
    );
  }

  const target = { tabId };

  let attached = false;

  try {
    await chrome.debugger.attach(
      target,
      "1.3"
    );

    attached = true;

    await chrome.debugger.sendCommand(
      target,
      "Input.dispatchMouseEvent",
      {
        type: "mouseMoved",
        x,
        y,
      }
    );

    await chrome.debugger.sendCommand(
      target,
      "Input.dispatchMouseEvent",
      {
        type: "mousePressed",
        x,
        y,
        button: "left",
        clickCount: 1,
      }
    );

    await chrome.debugger.sendCommand(
      target,
      "Input.dispatchMouseEvent",
      {
        type: "mouseReleased",
        x,
        y,
        button: "left",
        clickCount: 1,
      }
    );

    return { ok: true };
  } finally {
    if (attached) {
      await chrome.debugger
        .detach(target)
        .catch(() => {});
    }
  }
}

chrome.runtime.onMessage.addListener(
  (message, sender, sendResponse) => {
    if (
      message?.type !==
      "OFFERLY_TRUSTED_CLICK"
    ) {
      return false;
    }

    trustedClick(message, sender)
      .then(sendResponse)
      .catch((error) => {
        sendResponse({
          ok: false,
          error: error.message,
        });
      });

    return true;
  }
);


// =========================================
// 3. SUPABASE CONFIGURATION
// =========================================

const OFFERLY_BASE =
  "https://cezdzqaayzlalspukapl.supabase.co";

const OFFERLY_KEY =
  "sb_publishable_IT1rTAKqu7oUP9oILUIyaQ_fm_DOAir";

const submissionUpdatesInProgress =
  new Set();

function submissionKey(tabId) {
  return `offerlySubmissionTab_${tabId}`;
}


// =========================================
// 4. SUPPORTED APPLICATION URLS
// =========================================

function isSupportedApplicationUrl(url) {
  return Boolean(globalThis.offerlySubmission.identity(url));
}


// =========================================
// 5. AUTHENTICATED SUPABASE SESSION
// =========================================

chrome.runtime.onMessage.addListener((message,sender,reply)=>{
  if(message?.type!=="OFFERLY_SESSION" || !isOfferlyInterface(sender))return false;
  getSubmissionSession().then(({access_token,user,expires_at})=>reply({access_token,user,expires_at})).catch(()=>reply(null));
  return true;
});

let refreshing;
function getSubmissionSession(){
  refreshing ??= readSession().finally(()=>{refreshing=null;});
  return refreshing;
}
async function readSession() {
  let { offerlySession: session } =
    await chrome.storage.local.get(
      "offerlySession"
    );

  if (!session?.user?.id) {
    throw new Error(
      "Offerly is not signed in."
    );
  }

  const now =
    Math.floor(Date.now() / 1000);

  if (
    session.access_token &&
    session.expires_at > now + 60
  ) {
    return session;
  }

  if (!session.refresh_token) {
    throw new Error(
      "Offerly session expired."
    );
  }

  let refreshed;
  if(session.oauthClient){
    refreshed=await globalThis.offerlyLink.exchange(OFFERLY_BASE,OFFERLY_KEY,{
      grant_type:"refresh_token",refresh_token:session.refresh_token
    });
  } else {
    const response=await fetch(OFFERLY_BASE+"/auth/v1/token?grant_type=refresh_token",{
      method:"POST",headers:{apikey:OFFERLY_KEY,"Content-Type":"application/json"},
      body:JSON.stringify({refresh_token:session.refresh_token}),signal:AbortSignal.timeout(12000)
    });
    if(!response.ok) throw new Error("Session expired.");
    refreshed=await response.json();
  }
  const latest=await chrome.storage.local.get("offerlySession");
  if(!refreshed.access_token || refreshed.user?.id!==session.user.id ||
      latest.offerlySession?.refresh_token!==session.refresh_token) throw new Error("Account changed.");
  session=refreshed;
  await chrome.storage.local.set({offerlySession:session});
  return session;
}


// =========================================
// 6. SUPABASE REQUEST HELPER
// =========================================

async function submissionRequest(
  path,
  options = {}
) {
  const session =
    await getSubmissionSession();

  const response = await fetch(
    `${OFFERLY_BASE}/rest/v1/${path}`,
    {
      ...options,
      headers: {
        apikey: OFFERLY_KEY,
        Authorization:
          `Bearer ${session.access_token}`,
        "Content-Type":
          "application/json",
        ...options.headers,
      },
    }
  );

  if (!response.ok) {
    throw new Error(
      `Offerly update failed (${response.status}).`
    );
  }

  if (response.status === 204) {
    return null;
  }

  return response.json();
}


// =========================================
// 7. SUBMISSION WATCHER
// =========================================

async function installSubmissionWatcher(
  tabId
) {
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ["submission.js", "submissionWatch.js"],
    });
  } catch (error) {
    console.warn(
      "Could not install submission watcher:",
      error.message
    );
  }
}


// =========================================
// 8. VERIFY SUBMISSION CONFIRMATION
// =========================================

async function checkSubmissionPage(tabId, identity) {
  const [frame] = await chrome.scripting.executeScript({
    target: {tabId},
    args: [identity],
    func: expected => {
      const helper = globalThis.offerlySubmission;
      return expected && helper?.identity(location.href) === expected && helper.confirmation(document);
    }
  });
  return frame?.result==="previous"?"previous":frame?.result==="submitted"||frame?.result===true;
}

// =========================================
// 9. REGISTER A SAVED APPLICATION
// =========================================

async function registerSubmissionTab(
  tabId,
  jobId, guided=false
) {
  const tab =
    await chrome.tabs.get(tabId);

  if (
    !isSupportedApplicationUrl(tab.url)
  ) {
    return {
      ok: false,
      reason:
        "Use manual tracking for this posting.",
    };
  }

  const session =
    await getSubmissionSession();

  if (!guided && !await globalThis.offerlySubmission.enabled(submissionRequest,session.user.id)) {
    return {ok:false,reason:"Automatic tracking is off or unavailable."};
  }

  const query = new URLSearchParams({
    select: "id,status,job_url",
    id: `eq.${jobId}`,
    user_id:
      `eq.${session.user.id}`,
    limit: "1",
  });

  const rows =
    await submissionRequest(
      `applications?${query}`
    );

  if (!rows?.length) {
    throw new Error(
      "Saved application could not be verified."
    );
  }

  const identity = globalThis.offerlySubmission.identity(tab.url);
  if (!identity || identity !== globalThis.offerlySubmission.identity(rows[0].job_url) ||
      rows[0].status !== "Saved") return {ok:false};
  const record = {
    identity,
    guided,
    jobId,
    userId: session.user.id,
    applied:
      rows[0].status === "Applied",
  };

  await chrome.storage.session.set({
    [submissionKey(tabId)]: record,
  });

  if (!record.applied) {
    await installSubmissionWatcher(
      tabId
    );
  }

  return { ok: true };
}


// =========================================
// 10. MARK CONFIRMED SUBMISSION
// =========================================

async function markConfirmedSubmission(
  tabId
) {
  const key = submissionKey(tabId);

  if (
    submissionUpdatesInProgress.has(
      tabId
    )
  ) {
    return {
      ok: false,
      reason: "Already checking",
    };
  }

  submissionUpdatesInProgress.add(
    tabId
  );

  try {
    const stored =
      await chrome.storage.session.get(
        key
      );

    const record = stored[key];

    if (
      !record ||
      record.applied
    ) {
      return {
        ok: false,
        reason: "No pending job",
      };
    }

    const tab =
      await chrome.tabs.get(tabId);

    if (
      !isSupportedApplicationUrl(tab.url)
    ) {
      return {
        ok: false,
        reason:
          "Not on a supported confirmation page",
      };
    }

    const confirmed =
      await checkSubmissionPage(
        tabId, record.identity
      );

    if (!confirmed) {
      return {
        ok: false,
        reason:
          "Submission is not confirmed",
      };
    }

    const session =
      await getSubmissionSession();

    if (
      session.user.id !==
      record.userId
    ) {
      throw new Error(
        "Offerly account changed."
      );
    }

    if (!record.guided && !await globalThis.offerlySubmission.enabled(submissionRequest,session.user.id)) {
      return {ok:false,reason:"Automatic tracking is off or unavailable."};
    }

    const query = new URLSearchParams({
      select: "id,status,job_url",
      id: `eq.${record.jobId}`,
      user_id:
        `eq.${session.user.id}`,
      limit: "1",
    });

    const rows =
      await submissionRequest(
        `applications?${query}`
      );

    if (!rows?.length) {
      throw new Error(
        "Application record not found."
      );
    }

    if (globalThis.offerlySubmission.identity(rows[0].job_url) !== record.identity) return {ok:false};
    if (
      rows[0].status !== "Applied"
    ) {
      const updateQuery =
        new URLSearchParams({
          id: `eq.${record.jobId}`,
          user_id:
            `eq.${session.user.id}`,
          job_url: 'eq.' + rows[0].job_url,
          status: "eq.Saved",
        });

      const updated =
        await submissionRequest(
          `applications?${updateQuery}`,
          {
            method: "PATCH",
            headers: {
              Prefer:
                "return=representation",
            },
            body: JSON.stringify({
              status: "Applied",
              date_applied:confirmed==="previous"?undefined:
                new Date()
                  .toISOString()
                  .slice(0, 10),
            }),
          }
        );

      if (!updated?.length) {
        return {
          ok: false,
          reason:
            "Application status changed elsewhere",
        };
      }
    }

    await chrome.storage.session.set({
      [key]: {
        ...record,
        applied: true,
      },
    });

    return { ok: true };
  } finally {
    submissionUpdatesInProgress.delete(
      tabId
    );
  }
}


// =========================================
// 11. REGISTER APPLICATION MESSAGE
// =========================================

chrome.runtime.onMessage.addListener(
  (message, sender, reply) => {
    if (
      message?.type !==
      "OFFERLY_TRACK_APPLICATION"
    ) {
      return false;
    }

    if (!isOfferlyInterface(sender)) {
      reply({
        ok: false,
        reason: "Untrusted sender",
      });

      return false;
    }

    registerSubmissionTab(
      message.tabId,
      message.jobId, message.guided===true
    )
      .then(reply)
      .catch((error) => {
        reply({
          ok: false,
          reason: error.message,
        });
      });

    return true;
  }
);


// =========================================
// 12. SUBMISSION CONFIRMATION MESSAGE
// =========================================

chrome.runtime.onMessage.addListener(
  (message, sender, reply) => {
    if (
      message?.type !==
      "OFFERLY_SUBMISSION_CONFIRMED"
    ) {
      return false;
    }

    if (sender.id !== chrome.runtime.id || sender.frameId !== 0 || !sender.tab?.id ||
        !globalThis.offerlySubmission.identity(sender.url)) {
      reply({ ok: false });
      return false;
    }

    markConfirmedSubmission(
      sender.tab.id
    )
      .then(reply)
      .catch((error) => {
        console.error(
          "Offerly submission update:",
          error
        );

        reply({
          ok: false,
          reason: error.message,
        });
      });

    return true;
  }
);


// =========================================
// 13. REINSTALL SUBMISSION WATCHER
// =========================================

chrome.tabs.onUpdated.addListener(
  async (
    tabId,
    changeInfo,
    tab
  ) => {
    if (
      changeInfo.status !==
      "complete"
    ) {
      return;
    }

    const key =
      submissionKey(tabId);

    try {
      const stored =
        await chrome.storage.session.get(
          key
        );

      const record = stored[key];

      if (
        record &&
        !record.applied &&
        isSupportedApplicationUrl(tab.url)
      ) {
        await installSubmissionWatcher(
          tabId
        );
      }
    } catch (error) {
      console.warn(
        "Offerly submission watcher:",
        error
      );
    }
  }
);


// =========================================
// 14. CLEAN UP CLOSED TABS
// =========================================

chrome.tabs.onRemoved.addListener(
  async (tabId) => {
    try {
      await chrome.storage.session.remove(
        [submissionKey(tabId),"offerlyCareer_"+tabId,"offerlyPosting_"+tabId]
      );
    } catch (error) {
      console.warn(
        "Offerly tab cleanup:",
        error
      );
    }
  }
);

// Only public posting text, bounded to the same top-level tab and requisition.
chrome.runtime.onMessage.addListener((message,sender,reply)=>{
  if(!["OFFERLY_POSTING","OFFERLY_READ_POSTING"].includes(message?.type))return false;
  if(sender.id!==chrome.runtime.id||sender.frameId!==0||!Number.isInteger(sender.tab?.id))return false;
  const id=globalThis.offerlySubmission.identity(sender.url);
  if(!id||id!==globalThis.offerlySubmission.identity(sender.tab.url)||!new URL(sender.url).hostname.endsWith(".myworkdayjobs.com"))return false;
  const key="offerlyPosting_"+sender.tab.id;
  if(message.type==="OFFERLY_POSTING"){
    if(/\/apply(?:\/|$)/.test(new URL(sender.url).pathname)||typeof message.description!=="string")return false;
    chrome.storage.session.set({[key]:{id,posting:message.posting,metadata:message.metadata,text:message.description.slice(0,14000),time:Date.now()}}).then(()=>reply(true),()=>reply(false));
  }else{
    chrome.storage.session.get(key).then(rows=>{
      const record=rows[key];
      reply(record?.id===id&&Date.now()-record.time<3600000?record.text:"");
    },()=>reply(""));
  }
  return true;
});

// Written-answer requests from Offerly's injected editor.
chrome.runtime.onMessage.addListener(
  (message, sender, reply) => {
    if (message?.type !== "OFFERLY_DRAFT_REQUEST") {
      return false;
    }

  function isHttps(value) {
  try {
    const url=new URL(value);
    return url.protocol==="https:" && url.hostname!=="mail.google.com";
  } catch {
    return false;
  }
}

const frameIsHttps = isHttps(sender.url);

const inheritedFrameIsHttps =
  (
    sender.url === "about:blank" ||
    sender.url === "about:srcdoc"
  ) &&
  isHttps(sender.origin);

if (
  sender.id !== chrome.runtime.id ||
  !Number.isInteger(sender.tab?.id) ||
  !isHttps(sender.tab.url) ||
  (!frameIsHttps && !inheritedFrameIsHttps)
) {
  reply({
    error: "Open an HTTPS job application page.",
  });

  return false;
}

    (async () => {
      const payload = message.payload;

      if (
        !payload ||
        !["draftAnswer", "draftCoverLetter"].includes(payload.mode)
      ) {
        throw new Error("Invalid draft request.");
      }

      const session = await getSubmissionSession();

      const key="offerlyCareer_"+sender.tab.id;
      const choice=(await chrome.storage.session.get(key))[key];
      const job=globalThis.offerlySubmission.identity(sender.tab.url)||sender.tab.url;
      const careerId=choice?.owner===session.user.id && choice.identity===job ? choice.id : "";
      const response = await fetch(
        `${OFFERLY_BASE}/functions/v1/offerly-ai-agent`,
        {
          method: "POST",
          signal: AbortSignal.timeout(60_000),
          headers: {
            apikey: OFFERLY_KEY,
            Authorization: `Bearer ${session.access_token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            mode: payload.mode,
            careerId,revision:payload.revision,maxCharacters:payload.maxCharacters,
            question: payload.question,
            jobDescription: payload.jobDescription,
            company: payload.company,
            role: payload.role,
            existingDraft: payload.existingDraft,
            tone: payload.tone,
            maxWords: payload.maxWords,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Could not generate a draft.");
      }

      return result;
    })()
      .then(reply)
      .catch(error => {
        reply({
          error: error.message || "Could not generate a draft.",
        });
      });

    return true;
  }
);