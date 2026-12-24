"use strict";
(() => {
  const $ = (id) => document.getElementById(id);
  const state = { session: "1", threadID: "", isGroup: false, replyTo: "", botID: "", threads: [], messages: [], timer: null };
  async function request(url, options = {}) {
    const response = await fetch(url, { headers: { "Content-Type": "application/json" }, ...options });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || ("HTTP " + response.status));
    return data;
  }
  const enc = encodeURIComponent;
  const remote = (action, payload = {}) => request("/api/remote/" + action, {
    method: "POST", body: JSON.stringify({ session: state.session, threadID: state.threadID, ...payload })
  });
  function setMessage(id, value) { const el = $(id); if (el) el.textContent = value || ""; }
  function selectedSession(id) { return String($(id)?.value || "1"); }
  function normalizeThread(t) {
    return { id: String(t.threadID || t.threadId || t.id || ""), name: String(t.name || t.threadName || t.snippet || t.threadID || "محادثة"), group: Boolean(t.isGroup || t.threadType === "GROUP"), raw: t };
  }
  async function loadThreads(target = "chat") {
    const session = target === "remote" ? selectedSession("remSession") : selectedSession("msgSession");
    if (target === "chat") state.session = session;
    const list = $(target === "remote" ? "remThread" : "chatList");
    if (!list) return;
    if (target === "chat") list.innerHTML = '<div class="muted chat-empty">جارٍ تحميل المحادثات…</div>';
    else list.innerHTML = '<option value="">جارٍ التحميل…</option>';
    try {
      const data = await request("/api/remote/threads?session=" + enc(session));
      const threads = (data.threads || data.result?.threads || []).map(normalizeThread).filter(t => t.id);
      if (target === "remote") {
        list.replaceChildren();
        const first = document.createElement("option"); first.value = ""; first.textContent = "اختر محادثة…"; list.appendChild(first);
        threads.forEach(t => { const o = document.createElement("option"); o.value = t.id; o.dataset.group = String(t.group); o.textContent = t.name + (t.group ? " · مجموعة" : ""); list.appendChild(o); });
        setMessage("remResult", threads.length ? "تم تحميل " + threads.length + " محادثة." : "لم يعثر الحساب على محادثات.");
      } else {
        state.threads = threads;
        renderThreads();
      }
    } catch (error) {
      if (target === "chat") list.innerHTML = '<div class="muted chat-empty"></div>', list.firstElementChild.textContent = "تعذر تحميل المحادثات: " + error.message;
      else { list.replaceChildren(); const o = document.createElement("option"); o.value = ""; o.textContent = "تعذر التحميل: " + error.message; list.appendChild(o); }
    }
  }
  function renderThreads() {
    const list = $("chatList"); if (!list) return;
    const filter = $("chatFilter")?.value || "all";
    const filtered = state.threads.filter(t => filter === "all" || (filter === "group" ? t.group : filter === "private" ? !t.group : true));
    list.replaceChildren();
    if (!filtered.length) { const empty = document.createElement("div"); empty.className = "muted chat-empty"; empty.textContent = "لا توجد محادثات في هذا التصنيف."; list.appendChild(empty); return; }
    filtered.forEach(t => {
      const button = document.createElement("button"); button.type = "button"; button.className = "chat-item" + (t.id === state.threadID ? " active" : "");
      const name = document.createElement("strong"); name.textContent = t.name;
      const meta = document.createElement("small"); meta.textContent = t.group ? "مجموعة" : "محادثة خاصة";
      button.append(name, meta); button.addEventListener("click", () => openThread(t)); list.appendChild(button);
    });
  }
  async function openThread(thread) {
    state.threadID = thread.id; state.isGroup = thread.group; state.replyTo = "";
    setMessage("chatHead", thread.name);
    $("chatInput").disabled = false; $("chatSend").disabled = false;
    $("chatRename")?.classList.toggle("hidden", !thread.group);
    $("chatNicks")?.classList.toggle("hidden", !thread.group);
    $("replyBar")?.classList.add("hidden");
    renderThreads();
    await loadHistory();
    clearInterval(state.timer); state.timer = setInterval(loadHistory, 5000);
  }
  function msgId(m) { return String(m.messageID || m.messageId || m.id || ""); }
  function renderMessages(messages) {
    const root = $("chatMessages"); if (!root) return;
    root.replaceChildren();
    messages.forEach(m => {
      const row = document.createElement("div"); row.className = "bubble" + (String(m.senderID || m.author || "") === state.botID ? " me" : "");
      const body = document.createElement("div"); body.textContent = String(m.body || m.text || (m.attachments?.length ? "مرفق" : ""));
      const meta = document.createElement("small"); const stamp = Number(m.timestamp || m.ts || 0); meta.textContent = (m.senderName || m.senderID || "") + (stamp ? " · " + new Date(stamp < 1e12 ? stamp * 1000 : stamp).toLocaleString() : "");
      row.append(body);
      (Array.isArray(m.attachments) ? m.attachments : []).forEach(a => {
        const source = String(a.url || a.previewUrl || a.largePreviewUrl || a.thumbnailUrl || "");
        if (/^https:\/\//i.test(source)) {
          const image = document.createElement("img");
          image.loading = "lazy"; image.alt = "مرفق صورة";
          image.src = "/api/remote/img?url=" + encodeURIComponent(source);
          image.style.cssText = "display:block;max-width:min(100%,320px);max-height:320px;border-radius:12px;margin-top:8px";
          row.appendChild(image);
        }
      });
      row.append(meta);
      const id = msgId(m);
      if (id) {
        const actions = document.createElement("div"); actions.className = "msg-actions";
        const reply = document.createElement("button"); reply.type = "button"; reply.textContent = "رد"; reply.addEventListener("click", () => { state.replyTo = id; $("replyText").textContent = "الرد على: " + (m.body || "رسالة"); $("replyBar").classList.remove("hidden"); $("chatInput").focus(); });
        const remove = document.createElement("button"); remove.type = "button"; remove.textContent = "حذف"; remove.addEventListener("click", async () => { try { await remote("unsend", { messageID: id }); await loadHistory(); } catch(e) { alert(e.message); } });
        actions.append(reply, remove); row.appendChild(actions);
      }
      root.appendChild(row);
    });
    root.scrollTop = root.scrollHeight;
  }
  async function loadHistory() {
    if (!state.threadID) return;
    try {
      const data = await request("/api/remote/history?session=" + enc(state.session) + "&threadID=" + enc(state.threadID));
      state.botID = String(data.botID || state.botID || "");
      state.messages = Array.isArray(data.messages) ? data.messages : [];
      renderMessages(state.messages);
    } catch (error) { setMessage("chatHead", "تعذر تحميل الرسائل: " + error.message); }
  }
  async function sendMessage(text, replyTo = "") {
    if (!state.threadID || !text.trim()) return;
    await remote("send", { text: text.trim(), replyTo, isGroup: state.isGroup });
    $("chatInput").value = ""; state.replyTo = ""; $("replyBar")?.classList.add("hidden"); await loadHistory();
  }
  $("msgSession")?.addEventListener("change", () => { state.threadID = ""; clearInterval(state.timer); $("chatMessages")?.replaceChildren(); loadThreads("chat"); });
  $("chatFilter")?.addEventListener("change", renderThreads);
  $("chatForm")?.addEventListener("submit", async e => { e.preventDefault(); try { await sendMessage($("chatInput").value, state.replyTo); } catch(error) { alert(error.message); } });
  $("replyCancel")?.addEventListener("click", () => { state.replyTo = ""; $("replyBar")?.classList.add("hidden"); });
  $("chatImage")?.addEventListener("change", async e => {
    const file = e.target.files?.[0]; if (!file) return;
    if (!state.threadID) { alert("اختر محادثة أولاً."); e.target.value = ""; return; }
    if (file.size > 5 * 1024 * 1024) { alert("الحد الأقصى للصورة 5MB."); e.target.value = ""; return; }
    try {
      const image = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(file); });
      await remote("sendimage", { image, text: $("chatInput").value || "", replyTo: state.replyTo });
      $("chatInput").value = ""; state.replyTo = ""; $("replyBar")?.classList.add("hidden"); await loadHistory();
    } catch(error) { alert(error.message); } finally { e.target.value = ""; }
  });
  $("chatRename")?.addEventListener("click", async () => {
    const name = prompt("الاسم الجديد للمجموعة:"); if (!name?.trim()) return;
    try { await remote("rename", { text: name.trim() }); setMessage("chatHead", name.trim()); } catch(e) { alert(e.message); }
  });
  $("chatNicks")?.addEventListener("click", async () => {
    const userID = prompt("UID العضو:"); if (!userID) return;
    const nickname = prompt("الكنية الجديدة (اتركها فارغة لإزالة الكنية):"); if (nickname === null) return;
    try { await remote("nickname", { userID, text: nickname }); alert("تم إرسال طلب تغيير الكنية."); } catch(e) { alert(e.message); }
  });
  $("msgSession")?.addEventListener("change", () => loadThreads("chat"));
  $("remSession")?.addEventListener("change", () => { $("remThread").value = ""; loadThreads("remote"); });
  $("remReload")?.addEventListener("click", () => loadThreads("remote"));
  $("remThread")?.addEventListener("change", () => { if ($("remThread").value) $("remThreadId").value = $("remThread").value; });
  $("remRun")?.addEventListener("click", async () => {
    const threadID = $("remThreadId")?.value.trim() || $("remThread")?.value || "";
    const text = $("remCommand")?.value.trim() || "";
    if (!threadID || !text) { setMessage("remResult", "اختر محادثة واكتب الأمر."); return; }
    const button = $("remRun"); button.disabled = true; setMessage("remResult", "جارٍ تنفيذ الأمر…");
    try {
      const selected = $("remThread")?.selectedOptions?.[0];
      const result = await request("/api/remote/command", { method: "POST", body: JSON.stringify({ session: selectedSession("remSession"), threadID, text, isGroup: selected ? selected.dataset.group === "true" : true }) });
      setMessage("remResult", result.executed ? "تم إرسال الأمر إلى معالج البوت." : "اكتمل الطلب.");
    } catch(error) { setMessage("remResult", "فشل التنفيذ: " + error.message); }
    finally { button.disabled = false; }
  });
  $("friendsReload")?.addEventListener("click", loadFriends);
  $("friendSession")?.addEventListener("change", loadFriends);
  async function loadFriends() {
    const list = $("friendList"); if (!list) return;
    list.textContent = "جارٍ تحميل الطلبات…";
    try {
      const data = await request("/api/remote/friends?session=" + enc(selectedSession("friendSession")));
      const requests = data.requests || data.friendRequests || data.data || [];
      list.replaceChildren(); setMessage("friendCount", requests.length + " طلب");
      if (!Array.isArray(requests) || !requests.length) { list.textContent = "لا توجد طلبات ظاهرة."; return; }
      requests.forEach(item => {
        const row = document.createElement("div"); row.className = "friend-row";
        const name = document.createElement("strong"); name.textContent = item.fullName || item.name || item.userID || item.userFbId || "مستخدم";
        const id = String(item.userID || item.userFbId || item.id || "");
        const accept = document.createElement("button"); accept.textContent = "قبول"; accept.addEventListener("click", () => friendAction(id, "accept"));
        const reject = document.createElement("button"); reject.textContent = "رفض"; reject.addEventListener("click", () => friendAction(id, "delete"));
        row.append(name, accept, reject); list.appendChild(row);
      });
    } catch(error) { list.textContent = "تعذر تحميل الطلبات: " + error.message; }
  }
  async function friendAction(userID, act) {
    try { await request("/api/remote/friendact", { method: "POST", body: JSON.stringify({ session: selectedSession("friendSession"), userID, act }) }); await loadFriends(); }
    catch(error) { alert(error.message); }
  }
  document.querySelectorAll('.nav-item[data-view="messenger"]').forEach(btn => btn.addEventListener("click", () => { if (!state.threads.length) loadThreads("chat"); }));
  document.querySelectorAll('.nav-item[data-view="remote"]').forEach(btn => btn.addEventListener("click", () => loadThreads("remote")));
  document.querySelectorAll('.nav-item[data-view="friends"]').forEach(btn => btn.addEventListener("click", loadFriends));
  loadThreads("chat");
})();