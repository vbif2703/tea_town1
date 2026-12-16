(() => {
  "use strict";
  const T = window.TEA;
  if (!T) return;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const { DATA, items, recipes, adm, saveAdm, applyAdmin, schedule, toast, rub, stamp,
    receiptFor, refs, lock, sha256, stockOf, users, saveUsers, methodTitle } = T;
  let isAdmin = sessionStorage.getItem("tea-admin") === "1";
  let tab = "orders";

  const open = () => { refs.admin.classList.add("open"); refs.admin.setAttribute("aria-hidden","false"); refs.scrim.hidden = false; repaint(); lock(); };
  const close = () => { refs.admin.classList.remove("open"); refs.admin.setAttribute("aria-hidden","true"); refs.scrim.hidden = true; lock(); };
  const openLogin = () => { refs.login.hidden = false; $("#loginError").hidden = true; $("#loginPass").value = ""; lock(); $("#loginPass").focus({ preventScroll:true }); };
  const closeLogin = () => { refs.login.hidden = true; lock(); };

  function repaint() {
    if (!refs.admin.classList.contains("open")) return;
    $$("#adminTabs button").forEach(b => b.classList.toggle("on", b.dataset.tab === tab));
    const body = refs.adminBody;
    if (tab === "orders") {
      const all = adm.orders, shown = adm.extended ? all : all.slice(0, 5);
      body.innerHTML = `<p class="admin-note">Всего заказов: ${all.length}. Показано: ${shown.length}.</p>
        <button class="ghost" id="extToggle" type="button">${adm.extended ? "Показать только 5 последних" : "Показать все и чеки"}</button>` +
        (shown.length ? shown.map(o => `<article class="order"><header><span class="oid">${o.id}</span><b>${rub(o.total)}</b></header>
          <small>${o.time} · гость ${o.guest || "—"} · ${methodTitle(o.method)} · ${o.status}</small>
          <ul>${o.lines.map(l => `<li>${l.name} × ${l.qty} ${l.unit} — ${rub(l.price*l.qty)}</li>`).join("")}</ul>
          ${adm.extended ? `<pre>${receiptFor(o)}</pre>` : ""}</article>`).join("")
          : '<div class="empty">Заказов пока нет.</div>');
    } else if (tab === "guests") {
      body.innerHTML = `<p class="admin-note">Аккаунты гостей: баланс, заказы, сумма покупок.</p>` +
        users.map(u => { const orders = u.orders.map(id => adm.orders.find(o => o.id === id)).filter(Boolean);
          const spent = orders.reduce((s,o) => s + o.total, 0);
          return `<div class="arow"><div><b>${u.login}</b><small>заказов ${orders.length} · покупки ${rub(spent)} · с ${u.created}</small></div>
            <div style="display:flex;gap:8px;align-items:center"><input type="number" min="0" step="50" value="${u.balance}" data-balance="${u.login}">
            <span class="ok">баланс</span></div></div>`; }).join("") +
        `<button class="primary wide" id="saveGuests" type="button">Сохранить балансы</button>`;
    } else if (tab === "stock") {
      body.innerHTML = `<p class="admin-note">Остатки в граммах. Ниже минимума — подсвечено красным.</p>` +
        (DATA.stock || []).map(s => { const v = stockOf(s.name), low = v <= s.min;
          return `<div class="arow${low?" low":""}"><div><b>${s.name}</b><small>минимум ${s.min} г</small></div>
            <div><input type="number" min="0" step="10" value="${v}" data-stock="${s.name}">
            <span class="${low?"flag":"ok"}">${low?"закупить":"в норме"}</span></div></div>`; }).join("") +
        `<button class="primary wide" id="saveStock" type="button">Сохранить склад</button>`;
    } else if (tab === "buy") {
      const low = (DATA.stock || []).filter(s => stockOf(s.name) <= s.min);
      const blocked = items.filter(i => !i.available);
      body.innerHTML = `<p class="admin-note">Что закончилось и какие позиции скрыты от гостей.</p>` +
        (low.length ? low.map(s => `<div class="arow low"><div><b>${s.name}</b><small>осталось ${stockOf(s.name)} г при минимуме ${s.min} г</small></div>
          <span class="flag">докупить ${Math.max(0, s.min*4 - stockOf(s.name))} г</span></div>`).join("")
          : '<div class="empty">Все ингредиенты в норме.</div>') +
        `<p class="admin-note">Недоступные позиции: ${blocked.length}</p>` +
        blocked.map(i => `<div class="arow"><div><b>${i.name}</b><small>${adm.hidden[i.id] ? "скрыто вручную" : "не хватает: " + i.missing.join(", ")}</small></div>
          <button class="ghost" data-goto="${i.id}" type="button">Открыть</button></div>`).join("");
    } else if (tab === "menu") {
      body.innerHTML = `<p class="admin-note">Цена и видимость позиции для гостей.</p>` +
        items.map(i => `<div class="arow"><div><b>${i.name}</b><small>${i.section} · ${i.unit}</small></div>
          <div style="display:flex;gap:10px;align-items:center"><input type="number" min="0" step="10" value="${i.price}" data-price="${i.id}">
          <label><input type="checkbox" data-hide="${i.id}"${adm.hidden[i.id]?" checked":""}> скрыть</label></div></div>`).join("") +
        `<button class="primary wide" id="saveMenu" type="button">Сохранить меню</button>`;
    } else {
      const revenue = adm.orders.reduce((s,o) => s + o.total, 0);
      const byMethod = {};
      adm.orders.forEach(o => { byMethod[o.method] = (byMethod[o.method] || 0) + o.total; });
      const sold = {};
      adm.orders.forEach(o => o.lines.forEach(l => { sold[l.name] = (sold[l.name] || 0) + l.qty; }));
      const top = Object.entries(sold).sort((a,b) => b[1]-a[1]).slice(0,5);
      body.innerHTML = `<div class="admin-total"><span>Выручка</span><b>${rub(revenue)}</b></div>
        <div class="arow"><div><b>Заказов оплачено</b></div><span>${adm.orders.length}</span></div>
        <div class="arow"><div><b>Гостей зарегистрировано</b></div><span>${users.length}</span></div>
        <div class="arow"><div><b>Средний чек</b></div><span>${rub(adm.orders.length ? Math.round(revenue/adm.orders.length) : 0)}</span></div>
        <div class="arow"><div><b>Недоступно гостям</b></div><span>${items.filter(i=>!i.available).length}</span></div>
        <p class="admin-note">Оплаты по способам</p>` +
        (Object.keys(byMethod).length ? Object.entries(byMethod).map(([m,v]) =>
          `<div class="arow"><div><b>${methodTitle(m)}</b></div><span>${rub(v)}</span></div>`).join("")
          : '<div class="empty">Оплат пока нет.</div>') +
        `<p class="admin-note">Топ продаж</p>` +
        (top.length ? top.map(([n,q]) => `<div class="arow"><div><b>${n}</b></div><span>${q}</span></div>`).join("")
          : '<div class="empty">Продаж пока нет.</div>') +
        `<button class="ghost wide" id="resetAdmin" type="button">Сбросить склад, цены и заказы</button>`;
    }
  }

  $("#adminTabs").addEventListener("click", e => { const b = e.target.closest("[data-tab]"); if (b) { tab = b.dataset.tab; repaint(); } });
  refs.adminBody.addEventListener("click", e => {
    if (e.target.id === "extToggle") { adm.extended = !adm.extended; saveAdm(); repaint(); return; }
    if (e.target.id === "saveStock") {
      $$("[data-stock]", refs.adminBody).forEach(i => { adm.stock[i.dataset.stock] = Math.max(0, +i.value || 0); });
      saveAdm(); applyAdmin(); schedule(); repaint(); toast("Склад сохранён"); return; }
    if (e.target.id === "saveMenu") {
      $$("[data-price]", refs.adminBody).forEach(i => { adm.price[i.dataset.price] = Math.max(0, +i.value || 0); });
      $$("[data-hide]", refs.adminBody).forEach(i => { if (i.checked) adm.hidden[i.dataset.hide] = true; else delete adm.hidden[i.dataset.hide]; });
      saveAdm(); applyAdmin(); schedule(); repaint(); toast("Меню обновлено"); return; }
    if (e.target.id === "saveGuests") {
      $$("[data-balance]", refs.adminBody).forEach(i => {
        const u = users.find(x => x.login === i.dataset.balance); const v = Math.max(0, Math.round(+i.value || 0));
        if (u && v !== u.balance) { const diff = v - u.balance; u.balance = v;
          u.tx.unshift({ type:"gift", amount: diff, time: stamp(new Date()), method:"balance" }); } });
      saveUsers(); T.paintBalance(); T.paintAccount(); repaint(); toast("Балансы гостей обновлены"); return; }
    if (e.target.id === "resetAdmin") {
      adm.stock = {}; adm.price = {}; adm.hidden = {}; adm.orders = []; saveAdm();
      applyAdmin(); schedule(); repaint(); toast("Данные админки сброшены"); return; }
    const goto = e.target.closest("[data-goto]");
    if (goto) { tab = "menu"; repaint(); const inp = $(`[data-price="${goto.dataset.goto}"]`, refs.adminBody);
      if (inp) { inp.scrollIntoView({ block:"center", behavior:"smooth" }); inp.focus({ preventScroll:true }); } }
  });

  refs.adminBtn.addEventListener("click", () => isAdmin ? open() : openLogin());
  $("#adminClose").addEventListener("click", close);
  $("#adminLogout").addEventListener("click", () => { isAdmin = false; sessionStorage.removeItem("tea-admin");
    refs.adminBtn.textContent = "Админ"; refs.adminBtn.classList.remove("on"); close(); toast("Вы вышли из админки"); });
  $("#loginClose").addEventListener("click", closeLogin);
  $("#loginCancel").addEventListener("click", closeLogin);
  $("#loginSubmit").addEventListener("click", () => {
    const u = $("#loginUser").value.trim(), p = $("#loginPass").value;
    if (u.toLowerCase() !== String(DATA.admin.login).toLowerCase() || sha256(DATA.admin.salt + p) !== DATA.admin.hash) {
      const err = $("#loginError"); err.textContent = "Неверный логин или пароль."; err.hidden = false; return; }
    isAdmin = true; sessionStorage.setItem("tea-admin", "1");
    refs.adminBtn.textContent = "Админ ✓"; refs.adminBtn.classList.add("on");
    closeLogin(); open(); toast("Вход администратора выполнен");
  });
  $("#loginPass").addEventListener("keydown", e => { if (e.key === "Enter") $("#loginSubmit").click(); });
  refs.login.addEventListener("mousedown", e => { if (e.target === refs.login) closeLogin(); });

  if (isAdmin) { refs.adminBtn.textContent = "Админ ✓"; refs.adminBtn.classList.add("on"); }
  window.TEA_ADMIN = { open, close, repaint };
})();