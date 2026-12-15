const workspace = chrome.runtime.getURL('dist/d1/index.html');
async function openWorkspace() {
  const [tab] = await chrome.runtime.getContexts({contextTypes:[chrome.runtime.ContextType.TAB],documentUrls:[workspace]});
  if (tab) { await chrome.tabs.update(tab.tabId, {active:true}); await chrome.windows.update(tab.windowId, {focused:true}); }
  else await chrome.tabs.create({url:workspace});
}
chrome.action.onClicked.addListener(() => {void openWorkspace();});
chrome.runtime.onMessage.addListener((message, sender) => {
  if (message?.type === 'open-workspace' && sender.id === chrome.runtime.id) void openWorkspace();
});
