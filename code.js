// Blueprint: Comment To-Do — code.js
// Comments are not available via Plugin API — they require the Figma REST API.
// This sandbox's only jobs are:
//   1. Supply figma.fileKey and current-page info to the UI on boot
//   2. Persist preferences (PAT, group name, scope, source, theme) via clientStorage
//   3. Handle in-canvas navigation when the user clicks "Go to layer"

figma.showUI(__html__, {
  width: 480,
  height: 700,
  title: "Blueprint: Comment To-Do",
});

var PREFS_KEY = "bpCommentTodo.v2";

// ─── Preferences ─────────────────────────────────────────────────────────────

function sanitizePrefs(raw) {
  var p = raw && typeof raw === "object" ? raw : {};
  return {
    pat: typeof p.pat === "string" ? p.pat : "",
    groupName:
      typeof p.groupName === "string" ? p.groupName : "Blueprint Design",
    scope: p.scope === "page" ? "page" : "file",
    source: p.source === "inside" || p.source === "both" ? p.source : "outside",
    themeMode:
      p.themeMode === "light" || p.themeMode === "dark" ? p.themeMode : "auto",
  };
}

async function getPrefs() {
  try {
    return sanitizePrefs(await figma.clientStorage.getAsync(PREFS_KEY));
  } catch (e) {
    return sanitizePrefs(null);
  }
}

async function savePrefs(partial) {
  try {
    var current = await getPrefs();
    var next = sanitizePrefs(Object.assign({}, current, partial || {}));
    await figma.clientStorage.setAsync(PREFS_KEY, next);
    return next;
  } catch (e) {
    return sanitizePrefs(partial);
  }
}

// ─── Page map ─────────────────────────────────────────────────────────────────

function buildPageMap() {
  var map = {};
  for (var i = 0; i < figma.root.children.length; i++) {
    var pg = figma.root.children[i];
    map[pg.id] = pg.name;
  }
  return map;
}

// ─── Navigation ──────────────────────────────────────────────────────────────

async function handleNavigate(msg) {
  try {
    // msg.pageId and msg.nodeId come from the comment's client_meta
    if (msg.pageId) {
      for (var i = 0; i < figma.root.children.length; i++) {
        if (figma.root.children[i].id === msg.pageId) {
          await figma.setCurrentPageAsync(figma.root.children[i]);
          break;
        }
      }
    }

    if (msg.nodeId) {
      try {
        var node = await figma.getNodeByIdAsync(msg.nodeId);
        if (node) {
          figma.currentPage.selection = [node];
          figma.viewport.scrollAndZoomIntoView([node]);
          figma.notify("Navigated to comment layer.");
          return;
        }
      } catch (e) {
        /* node may be on a different page */
      }
    }

    figma.notify("Switched page. Use the 'Open' link for exact position.");
  } catch (e) {
    figma.notify("Navigation error: " + String(e), { error: true });
  }
}

// ─── Router ──────────────────────────────────────────────────────────────────

figma.ui.onmessage = async function (msg) {
  switch (msg.type) {
    case "boot":
      // Send everything the UI needs to start: file key, page info, saved prefs
      var prefs = await getPrefs();
      figma.ui.postMessage({
        type: "boot-data",
        fileKey: figma.fileKey || null,
        currentPageId: figma.currentPage.id,
        currentPageName: figma.currentPage.name,
        pageMap: buildPageMap(),
        prefs: prefs,
      });
      break;

    case "save-prefs":
      await savePrefs(msg.prefs || {});
      break;

    case "navigate":
      await handleNavigate(msg);
      break;

    case "resize":
      figma.ui.resize(msg.width, msg.height);
      break;

    case "close":
      figma.closePlugin();
      break;

    default:
      console.warn("Unknown message:", msg.type);
  }
};
