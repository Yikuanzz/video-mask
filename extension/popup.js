document.getElementById('edit').addEventListener('click', async () => {
  const status = document.getElementById('status');
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) throw new Error('没有可用标签页');
    const response = await chrome.tabs.sendMessage(tab.id, { kind: 'video-mask-edit' });
    if (!response?.ok) throw new Error('当前页面未检测到视频');
    window.close();
  } catch {
    status.textContent = '请先打开含视频的网页，必要时刷新页面。';
  }
});
