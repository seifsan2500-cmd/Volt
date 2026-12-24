(function () {
  const loginView = document.getElementById("loginView");
  const appView = document.getElementById("appView");
  const loginForm = document.getElementById("loginForm");
  const passwordInput = document.getElementById("password");
  const loginError = document.getElementById("loginError");
  const logoutBtn = document.getElementById("logoutBtn");
  const refreshBtn = document.getElementById("refreshBtn");
  const terminalBody = document.getElementById("terminalBody");

  let currentLogSession = "1";
  let pollTimer = null;

  async function api(url, opts = {}) {
    const res = await fetch(url, {
      headers: { "Content-Type": "application/json" },
      ...opts
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  }

  function showLogin(msg = "") {
    clearInterval(pollTimer);
    appView?.classList.add("hidden");
    loginView?.classList.remove("hidden");
    if (loginError) loginError.textContent = msg;
  }

  function showApp() {
    loginView?.classList.add("hidden");
    appView?.classList.remove("hidden");
    if (loginError) loginError.textContent = "";
    refreshStatus();
    clearInterval(pollTimer);
    pollTimer = setInterval(refreshStatus, 5000);
  }

  function fmtUptime(sec) {
    sec = Math.max(0, Math.floor(Number(sec) || 0));
    const d = Math.floor(sec / 86400), h = Math.floor(sec % 86400 / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60;
    return [d ? d + "ي" : "", d || h ? h + "س" : "", d || h || m ? m + "د" : "", s + "ث"].filter(Boolean).join(" ");
  }

  function renderSessions(targetId, sessions) {
    const el = document.getElementById(targetId);
    if (!el) return;
    el.innerHTML = (sessions || []).map(s => `
      <div class="panel-card">
        <div class="panel-heading">
          <h3>الجلسة ${s.id}</h3>
          <span class="status-pill ${s.ready ? "online" : ""}">${s.ready ? "تعمل" : (s.running ? "جاري الاتصال..." : "متوقفة")}</span>
        </div>
        <p>ملف appState: ${s.appStateExists ? "موجود" : "غير موجود"} | PID: ${s.pid || "-"}</p>
        <p class="bot-uptime">⏱ أبتايم البوت: <b>${s.ready ? fmtUptime(s.uptimeSeconds) : "—"}</b>${s.botId ? ` | ID: ${s.botId}` : ""}</p>
        <div class="quick-actions">
          <button onclick="window.__voltAction('${s.id}','start')">تشغيل</button>
          <button onclick="window.__voltAction('${s.id}','stop')">إيقاف</button>
          <button onclick="window.__voltAction('${s.id}','restart')">إعادة تشغيل</button>
        </div>
      </div>
    `).join("");
  }

  let logRequestId = 0;
  async function loadLogs(id = currentLogSession) {
    currentLogSession = String(id);
    if (!terminalBody) return;
    const requestId = ++logRequestId;
    terminalBody.replaceChildren();
    const loading = document.createElement("div");
    loading.className = "terminal-empty";
    loading.textContent = "جارٍ تحميل السجلات...";
    terminalBody.appendChild(loading);

    try {
      const data = await api(`/api/sessions/${encodeURIComponent(currentLogSession)}/logs?limit=250`);
      if (requestId !== logRequestId) return;
      if (!data || !Array.isArray(data.logs)) throw new Error("استجابة السجلات غير صالحة");
      terminalBody.replaceChildren();
      if (!data.logs.length) {
        const empty = document.createElement("div");
        empty.className = "terminal-empty";
        empty.textContent = "لا توجد سجلات بعد.";
        terminalBody.appendChild(empty);
        return;
      }
      for (const item of data.logs) {
        const line = document.createElement("div");
        line.textContent = `[${item.time || "--"}] [${item.stream || "log"}] ${item.text ?? ""}`;
        terminalBody.appendChild(line);
      }
      terminalBody.scrollTop = terminalBody.scrollHeight;
    } catch (error) {
      if (requestId !== logRequestId) return;
      terminalBody.replaceChildren();
      const failed = document.createElement("div");
      failed.className = "terminal-empty";
      failed.textContent = `تعذر تحميل السجل: ${error.message || "خطأ غير معروف"}`;
      terminalBody.appendChild(failed);
    }
  }

  async function refreshStatus() {
    try {
      const data = await api("/api/status");
      document.getElementById("onlineCount").innerHTML = `${(data.sessions || []).filter(s => s.ready).length} <small>/ 3</small>`;
      document.getElementById("messageCount").textContent = data.totals?.messages ?? 0;
      document.getElementById("commandCount").textContent = data.totals?.commands ?? 0;
      document.getElementById("memoryValue").innerHTML = `${data.system?.memoryMb ?? "—"} <small>MB</small>`;
      const memTotal = document.getElementById("memoryTotal"); if (memTotal) memTotal.textContent = `${data.system?.totalMemoryMb ?? "—"} MB`;
      const memPercent = document.getElementById("memoryPercent"); if (memPercent) memPercent.textContent = `${data.system?.memoryPercent ?? "—"}%`;
      const nodeValue = document.getElementById("nodeValue"); if (nodeValue) nodeValue.textContent = `Node.js ${data.system?.node || "—"}`;
      document.getElementById("systemNode").textContent = data.system?.node || "—";
      const nodeSys = document.getElementById("systemNodeSystem"); if (nodeSys) nodeSys.textContent = data.system?.node || "—";
      const platformSys = document.getElementById("systemPlatformSystem"); if (platformSys) platformSys.textContent = data.system?.platform || "—";
      const memSys = document.getElementById("memoryValueSystem"); if (memSys) memSys.textContent = String(data.system?.memoryMb ?? "—") + " MB";
      const memTotalSys = document.getElementById("memoryTotalSystem"); if (memTotalSys) memTotalSys.textContent = String(data.system?.totalMemoryMb ?? "—") + " MB";
      const memPercentSys = document.getElementById("memoryPercentSystem"); if (memPercentSys) memPercentSys.textContent = String(data.system?.memoryPercent ?? "—") + "%";
      document.getElementById("systemPlatform").textContent = data.system?.platform || "—";
      const up = Number(data.system?.uptimeSeconds);
      const upSystem = document.getElementById("panelUptimeSystem"); if (upSystem) upSystem.textContent = Number.isFinite(up) ? Math.floor(up / 3600) + "س " + Math.floor(up % 3600 / 60) + "د " + (up % 60) + "ث" : "—";
      const upEl = document.getElementById("panelUptime");
      if (upEl) upEl.textContent = Number.isFinite(up) ? `${Math.floor(up / 3600)}س ${Math.floor(up % 3600 / 60)}د ${up % 60}ث` : "—";
      renderSessions("overviewSessions", data.sessions);
      renderSessions("fullSessions", data.sessions);
      await loadLogs(currentLogSession);
    } catch {
      showLogin();
    }
  }

  window.__voltAction = async (id, action) => {
    await api(`/api/sessions/${id}/${action}`, { method: "POST" }).catch(e => alert(e.message));
    refreshStatus();
  };
  document.getElementById("startAllSessionsBtn")?.addEventListener("click", async () => {
    const btn = document.getElementById("startAllSessionsBtn");
    const msg = document.getElementById("startAllSessionsMsg");
    btn.disabled = true;
    if (msg) msg.textContent = "جارٍ بدء تشغيل الجلسات الثلاث...";
    try {
      const result = await api("/api/sessions/start-all", { method: "POST" });
      const lines = (result.results || []).map(item => item.ok
        ? `الجلسة ${item.id}: ${item.alreadyRunning ? "تعمل بالفعل" : "بدأ التشغيل"}`
        : `الجلسة ${item.id}: ${item.error}`);
      if (msg) msg.textContent = lines.join(" | ");
      await refreshStatus();
    } catch (error) {
      if (msg) msg.textContent = error.message;
    } finally {
      btn.disabled = false;
    }
  });

  document.querySelectorAll("[data-goto]").forEach(btn => btn.addEventListener("click", () => {
    const target = btn.dataset.goto;
    const nav = document.querySelector('.nav-item[data-view="' + target + '"]');
    if (nav) nav.click();
  }));

  document.querySelectorAll(".nav-item[data-view]").forEach(btn => {
    btn.addEventListener("click", () => {
      const view = btn.dataset.view;
      document.querySelectorAll(".view-section").forEach(sec => sec.classList.add("hidden"));
      document.getElementById(`${view}View`)?.classList.remove("hidden");
      document.querySelectorAll(".nav-item").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
    });
  });

  document.querySelectorAll("[data-log-session]").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-log-session]").forEach(b => b.classList.toggle("active", b === btn));
      loadLogs(btn.dataset.logSession);
    });
  });

  document.getElementById("showPassword")?.addEventListener("click", () => {
    passwordInput.type = passwordInput.type === "password" ? "text" : "password";
  });

  loginForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await api("/api/login", { method: "POST", body: JSON.stringify({ password: passwordInput.value }) });
      showApp();
    } catch (err) {
      showLogin(err.message);
    }
  });

  logoutBtn?.addEventListener("click", async () => {
    await api("/api/logout", { method: "POST" }).catch(() => {});
    showLogin();
  });

  refreshBtn?.addEventListener("click", refreshStatus);
  document.getElementById("clearLogsViewRefresh")?.addEventListener("click", () => loadLogs(currentLogSession));
  api("/api/status").then(() => showApp()).catch(() => showLogin());
})();

/* volt-workspace-v1 */
(function(){
  async function req(u,o){const r=await fetch(u,{headers:{"Content-Type":"application/json"},...o});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||("HTTP "+r.status));return d;}
  let admins=[],adminsSnap=[];
  const tagsEl=document.getElementById("adminTags"),uidEl=document.getElementById("adminUidInput"),aMsg=document.getElementById("adminMsg");
  function renderAdmins(){if(!tagsEl)return;tagsEl.innerHTML=admins.map((id,i)=>'<span class="volt-tag">'+id+'<button type="button" data-i="'+i+'">×</button></span>').join("")||'<span class="muted">لا يوجد أدمن مضاف</span>';tagsEl.querySelectorAll("[data-i]").forEach(b=>b.addEventListener("click",()=>{admins.splice(Number(b.dataset.i),1);renderAdmins();}));}
  async function loadAdmins(){try{const d=await req("/api/admins");admins=Array.isArray(d.admins)?d.admins.map(String):[];adminsSnap=[...admins];renderAdmins();if(aMsg)aMsg.textContent="";}catch(e){if(aMsg)aMsg.textContent=e.message;}}
  document.getElementById("adminAddBtn")?.addEventListener("click",()=>{const v=(uidEl?.value||"").trim();if(!v)return;if(!admins.includes(v))admins.push(v);uidEl.value="";renderAdmins();});
  document.getElementById("adminSaveBtn")?.addEventListener("click",async()=>{try{await req("/api/admins",{method:"POST",body:JSON.stringify({admins})});adminsSnap=[...admins];if(aMsg)aMsg.textContent="تم الحفظ ✓";}catch(e){if(aMsg)aMsg.textContent=e.message;}});
  document.getElementById("adminCancelBtn")?.addEventListener("click",()=>{admins=[...adminsSnap];renderAdmins();if(aMsg)aMsg.textContent="تم إلغاء التعديلات";});
  const cSel=document.getElementById("wsCookieSession"),cArea=document.getElementById("wsCookieArea"),cMsg=document.getElementById("wsCookieMsg");
  let cSnap="";
  async function loadCookie(){if(!cSel||!cArea)return;try{const d=await req("/api/cookies/"+cSel.value);cArea.value=d.content||"";cSnap=cArea.value;if(cMsg)cMsg.textContent=d.file||"";}catch(e){if(cMsg)cMsg.textContent=e.message;}}
  cSel?.addEventListener("change",loadCookie);
  document.getElementById("wsCookieSaveBtn")?.addEventListener("click",async()=>{try{await req("/api/cookies/"+cSel.value,{method:"POST",body:JSON.stringify({content:cArea.value})});cSnap=cArea.value;if(cMsg)cMsg.textContent="تم حفظ الكوكيز ✓";}catch(e){if(cMsg)cMsg.textContent=e.message;}});
  document.getElementById("wsCookieCancelBtn")?.addEventListener("click",()=>{cArea.value=cSnap;if(cMsg)cMsg.textContent="تم إلغاء التعديلات";});
  const fSel=document.getElementById("wsFileSelect"),fArea=document.getElementById("wsFileArea"),fMsg=document.getElementById("wsFileMsg");
  const aiStatus=document.getElementById("wsAiStatus"),aiMsg=document.getElementById("wsAiMsg"),aiPrompt=document.getElementById("wsAiInstruction"),aiSuggestion=document.getElementById("wsAiSuggestion");
  let fSnap="";
  async function loadFiles(selectPath){
    if(!fSel)return;
    try{
      const d=await req("/api/files");
      const files=d.files||[];
      fSel.replaceChildren();
      files.forEach(path=>{const option=document.createElement("option");option.value=path;option.textContent=path;fSel.appendChild(option);});
      if(selectPath&&files.includes(selectPath))fSel.value=selectPath;
      if(files.length){await openFile(fSel.value||files[0]);}
      else {fArea.value="";fSnap="";if(fMsg)fMsg.textContent="لا توجد ملفات قابلة للتحرير.";}
    }catch(e){if(fMsg)fMsg.textContent=e.message;}
  }
  async function openFile(path){
    if(!path)return;
    try{const d=await req("/api/files/read?path="+encodeURIComponent(path));fArea.value=d.content||"";fSnap=fArea.value;if(fMsg)fMsg.textContent=d.path;}
    catch(e){if(fMsg)fMsg.textContent=e.message;}
  }
  fSel?.addEventListener("change",()=>openFile(fSel.value));
  document.getElementById("wsFileSaveBtn")?.addEventListener("click",async()=>{
    try{await req("/api/files/save",{method:"POST",body:JSON.stringify({path:fSel.value,content:fArea.value})});fSnap=fArea.value;if(fMsg)fMsg.textContent="تم حفظ الملف ✓";}
    catch(e){if(fMsg)fMsg.textContent=e.message;}
  });
  document.getElementById("wsFileCancelBtn")?.addEventListener("click",()=>{fArea.value=fSnap;if(fMsg)fMsg.textContent="تم التراجع عن التعديلات غير المحفوظة.";});
  document.getElementById("wsFilesRefreshBtn")?.addEventListener("click",()=>loadFiles(fSel?.value));
  document.getElementById("wsCreateFileBtn")?.addEventListener("click",async()=>{
    const path=(document.getElementById("wsNewFilePath")?.value||"").trim();
    if(!path){if(fMsg)fMsg.textContent="اكتب مسار واسم الملف أولاً.";return;}
    try{await req("/api/files/save",{method:"POST",body:JSON.stringify({path,content:fArea.value,create:true})});document.getElementById("wsNewFilePath").value="";await loadFiles(path);if(fMsg)fMsg.textContent="تم إنشاء الملف ✓";}
    catch(e){if(fMsg)fMsg.textContent=e.message;}
  });
  document.getElementById("wsUploadFile")?.addEventListener("change",async event=>{
    const file=event.target.files?.[0],msg=document.getElementById("wsUploadMsg");
    if(!file)return;
    if(file.size>4*1024*1024){if(msg)msg.textContent="حجم الملف أكبر من 4MB.";event.target.value="";return;}
    try{
      const base64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(",")[1]||"");reader.onerror=()=>reject(new Error("تعذرت قراءة الملف."));reader.readAsDataURL(file);});
      await req("/api/files/upload",{method:"POST",body:JSON.stringify({path:file.name,base64})});
      if(msg)msg.textContent="تم رفع "+file.name+" ✓";
      await loadFiles(file.name);
    }catch(e){if(msg)msg.textContent=e.message;}
    finally{event.target.value="";}
  });

  async function loadAiStatus(){
    try{const d=await req("/api/ai/status");if(aiStatus){aiStatus.textContent=d.configured?"AI جاهز":"AI غير مضبوط";aiStatus.className="status-pill "+(d.configured?"online":"offline");}
      if(aiMsg)aiMsg.textContent=d.configured?"المزوّد: "+d.provider+" · النموذج: "+d.model+" — الاقتراحات لا تُحفظ إلا بعد موافقتك.":"أضف GEMINI_API_KEY إلى متغيرات الاستضافة ثم أعد تشغيلها.";
      const run=document.getElementById("wsAiRunBtn");if(run)run.disabled=!d.configured;
    }catch(e){if(aiMsg)aiMsg.textContent=e.message;}
  }
  document.getElementById("wsAiRunBtn")?.addEventListener("click",async()=>{
    const btn=document.getElementById("wsAiRunBtn");
    if(!fSel?.value){if(aiMsg)aiMsg.textContent="اختر ملفاً أولاً.";return;}
    if(!aiPrompt?.value.trim()){if(aiMsg)aiMsg.textContent="اكتب وصف التعديل المطلوب.";return;}
    btn.disabled=true;btn.textContent="AI يعمل...";
    try{const d=await req("/api/ai/suggest",{method:"POST",body:JSON.stringify({path:fSel.value,instruction:aiPrompt.value})});aiSuggestion.value=d.suggestion||"";if(aiMsg)aiMsg.textContent="اقتراح جاهز من "+(d.provider||"AI")+" · "+d.model+" — راجعه قبل استخدامه.";}
    catch(e){if(aiMsg)aiMsg.textContent=e.message;}
    finally{btn.disabled=false;btn.textContent="اطلب اقتراحاً من AI";}
  });
  document.getElementById("wsAiUseBtn")?.addEventListener("click",()=>{
    if(!aiSuggestion?.value.trim()){if(aiMsg)aiMsg.textContent="لا يوجد اقتراح لنقله.";return;}
    fArea.value=aiSuggestion.value;if(fMsg)fMsg.textContent="تم نقل الاقتراح إلى المحرر — لم يُحفظ بعد.";
  });
  document.querySelectorAll('.nav-item[data-view="workspace"]').forEach(b=>b.addEventListener("click",()=>{loadCookie();loadFiles();loadAiStatus();}));

  const roleState={ownerIds:[],developerIds:[],adminIds:[]},roleSnapshot={ownerIds:[],developerIds:[],adminIds:[]};
  const roleSession=document.getElementById("roleSessionSelect");
  function renderRoleList(key){
    const target={ownerIds:"roleOwners",developerIds:"roleDevelopers",adminIds:"roleAdmins"}[key];
    const el=document.getElementById(target);if(!el)return;
    el.replaceChildren();
    if(!roleState[key].length){const empty=document.createElement("span");empty.className="muted";empty.textContent="لا يوجد";el.appendChild(empty);return;}
    roleState[key].forEach((uid,index)=>{const tag=document.createElement("span");tag.className="volt-tag";tag.append(document.createTextNode(uid));const del=document.createElement("button");del.type="button";del.textContent="×";del.addEventListener("click",()=>{roleState[key].splice(index,1);renderRoleList(key);});tag.appendChild(del);el.appendChild(tag);});
  }
  async function loadRoles(){
    const msg=document.getElementById("rolesMsg");if(!roleSession)return;
    try{const data=await req("/api/sessions/"+roleSession.value+"/config");for(const key of Object.keys(roleState)){roleState[key]=Array.isArray(data[key])?data[key].map(String):[];roleSnapshot[key]=[...roleState[key]];renderRoleList(key);}if(msg)msg.textContent="";}
    catch(e){if(msg)msg.textContent=e.message;}
  }
  roleSession?.addEventListener("change",loadRoles);
  document.querySelectorAll("[data-role-add]").forEach(btn=>btn.addEventListener("click",()=>{
    const key=btn.dataset.roleAdd,field=document.getElementById({ownerIds:"roleOwnerUid",developerIds:"roleDeveloperUid",adminIds:"roleAdminUid"}[key]);
    const uid=(field?.value||"").trim(),msg=document.getElementById("rolesMsg");
    if(!/^[0-9]{5,25}$/.test(uid)){if(msg)msg.textContent="أدخل UID صحيحاً من 5 إلى 25 رقماً.";return;}
    if(!roleState[key].includes(uid))roleState[key].push(uid);
    field.value="";renderRoleList(key);if(msg)msg.textContent="";
  }));
  document.getElementById("rolesSaveBtn")?.addEventListener("click",async()=>{
    const msg=document.getElementById("rolesMsg");
    try{await req("/api/sessions/"+roleSession.value+"/config",{method:"POST",body:JSON.stringify(roleState)});for(const key of Object.keys(roleState))roleSnapshot[key]=[...roleState[key]];if(msg)msg.textContent="تم حفظ صلاحيات الجلسة ✓";}
    catch(e){if(msg)msg.textContent=e.message;}
  });
  document.getElementById("rolesCancelBtn")?.addEventListener("click",()=>{for(const key of Object.keys(roleState)){roleState[key]=[...roleSnapshot[key]];renderRoleList(key);}const msg=document.getElementById("rolesMsg");if(msg)msg.textContent="تم إلغاء التعديلات";});
  document.querySelectorAll('.nav-item[data-view="system"]').forEach(b=>b.addEventListener("click",loadRoles));

  const saSelect=document.getElementById("sessionAdminSelect"),saUid=document.getElementById("sessionAdminUid"),saList=document.getElementById("sessionAdminList"),saMsg=document.getElementById("sessionAdminMsg");
  let saAdmins=[],saSnapshot=[];
  function renderSessionAdmins(){
    if(!saList)return;
    saList.replaceChildren();
    if(!saAdmins.length){const empty=document.createElement("span");empty.className="muted";empty.textContent="لا يوجد أدمن لهذه الجلسة.";saList.appendChild(empty);return;}
    saAdmins.forEach((uid,index)=>{const tag=document.createElement("span");tag.className="volt-tag";tag.append(document.createTextNode(uid));const del=document.createElement("button");del.type="button";del.textContent="×";del.addEventListener("click",()=>{saAdmins.splice(index,1);renderSessionAdmins();});tag.appendChild(del);saList.appendChild(tag);});
  }
  async function loadSessionAdmins(){
    if(!saSelect)return;
    try{const d=await req("/api/sessions/"+saSelect.value+"/admins");saAdmins=Array.isArray(d.admins)?d.admins.map(String):[];saSnapshot=[...saAdmins];renderSessionAdmins();if(saMsg)saMsg.textContent="";}
    catch(e){if(saMsg)saMsg.textContent=e.message;}
  }
  saSelect?.addEventListener("change",loadSessionAdmins);
  document.getElementById("sessionAdminAdd")?.addEventListener("click",()=>{
    const uid=(saUid?.value||"").trim();if(!/^[0-9]{5,25}$/.test(uid)){if(saMsg)saMsg.textContent="أدخل UID صحيحاً من 5 إلى 25 رقماً.";return;}
    if(!saAdmins.includes(uid))saAdmins.push(uid);if(saUid)saUid.value="";renderSessionAdmins();if(saMsg)saMsg.textContent="";
  });
  document.getElementById("sessionAdminSave")?.addEventListener("click",async()=>{
    try{await req("/api/sessions/"+saSelect.value+"/admins",{method:"POST",body:JSON.stringify({admins:saAdmins})});saSnapshot=[...saAdmins];if(saMsg)saMsg.textContent="تم حفظ أدمن الجلسة ✓";}
    catch(e){if(saMsg)saMsg.textContent=e.message;}
  });
  document.getElementById("sessionAdminCancel")?.addEventListener("click",()=>{saAdmins=[...saSnapshot];renderSessionAdmins();if(saMsg)saMsg.textContent="تم التراجع.";});
  document.querySelectorAll(".nav-item[data-view=sessions]").forEach(b=>b.addEventListener("click",loadSessionAdmins));
})();
