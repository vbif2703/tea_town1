(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const rub = n => Number(n).toLocaleString("ru-RU") + " ₽";
  const menu = $("#menu");
  if (typeof DATA === "undefined" || !DATA.items) { menu.innerHTML = '<div class="empty">Данные меню не загрузились.</div>'; return; }

  const K = new Uint32Array([
    0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));
  function sha256(text) {
    const bytes = new TextEncoder().encode(text);
    const blocks = Math.ceil((bytes.length + 9) / 64);
    const buf = new Uint8Array(blocks * 64); buf.set(bytes); buf[bytes.length] = 0x80;
    const view = new DataView(buf.buffer), bits = bytes.length * 8;
    view.setUint32(blocks * 64 - 8, Math.floor(bits / 4294967296), false);
    view.setUint32(blocks * 64 - 4, bits >>> 0, false);
    const H = new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]);
    const w = new Uint32Array(64);
    for (let b = 0; b < blocks; b++) {
      for (let i = 0; i < 16; i++) w[i] = view.getUint32(b * 64 + i * 4, false);
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(w[i-15],7) ^ rotr(w[i-15],18) ^ (w[i-15] >>> 3);
        const s1 = rotr(w[i-2],17) ^ rotr(w[i-2],19) ^ (w[i-2] >>> 10);
        w[i] = (w[i-16] + s0 + w[i-7] + s1) >>> 0;
      }
      let a=H[0],b2=H[1],c=H[2],d=H[3],e=H[4],f=H[5],g=H[6],h=H[7];
      for (let i = 0; i < 64; i++) {
        const t1 = (h + (rotr(e,6)^rotr(e,11)^rotr(e,25)) + ((e&f)^(~e&g)) + K[i] + w[i]) >>> 0;
        const t2 = ((rotr(a,2)^rotr(a,13)^rotr(a,22)) + ((a&b2)^(a&c)^(b2&c))) >>> 0;
        h=g; g=f; f=e; e=(d+t1)>>>0; d=c; c=b2; b2=a; a=(t1+t2)>>>0;
      }
      H[0]=(H[0]+a)>>>0;H[1]=(H[1]+b2)>>>0;H[2]=(H[2]+c)>>>0;H[3]=(H[3]+d)>>>0;
      H[4]=(H[4]+e)>>>0;H[5]=(H[5]+f)>>>0;H[6]=(H[6]+g)>>>0;H[7]=(H[7]+h)>>>0;
    }
    return [...H].map(x => x.toString(16).padStart(8, "0")).join("");
  }

  const items = DATA.items, byId = Object.fromEntries(items.map(i => [i.id, i]));
  const basePrice = Object.fromEntries(items.map(i => [i.id, i.price]));
  const baseStock = Object.fromEntries((DATA.stock || []).map(s => [s.name, s.amount]));
  const recipes = DATA.recipes || {}, PAY = DATA.payments;
  const KEY = "tea-town-v8", AKEY = "tea-admin-v3", UKEY = "tea-users-v2", PAGE = 12;

  const refs = {
    chips: $("#chips"), nav: $("#navLinks"), tray: $("#tray"), scrim: $("#scrim"), toasts: $("#toasts"),
    modal: $("#receipt"), login: $("#login"), admin: $("#admin"), adminBody: $("#adminBody"),
    adminTabs: $("#adminTabs"), adminBtn: $("#adminBtn"), account: $("#account"), accountBody: $("#accountBody"),
    accountBtn: $("#accountBtn"), auth: $("#auth"), pay: $("#pay"), balanceChip: $("#balanceChip"),
    balanceValue: $("#balanceValue"), cartCount: $("#cartCount"), trayBody: $("#trayBody"),
    trayTotal: $("#trayTotal"), trayNote: $("#trayNote"), counter: $("#counter"), priceOut: $("#priceOut"),
    densityOut: $("#densityOut"), q: $("#q"), sort: $("#sort"), price: $("#price"), density: $("#density"),
    stock: $("#stock"), list: $("#listView"), theme: $("#themeBtn")
  };
  const maxPrice = +refs.price.max || 4500, minPrice = +refs.price.min || 140;
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const stamp = d => `${String(d.getDate()).padStart(2,"0")}.${String(d.getMonth()+1).padStart(2,"0")}.${d.getFullYear()} ${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`;
  const oid = d => "TEA-" + Math.floor(d.getTime()/1000) + "-" + Math.floor(100000 + Math.random()*899999);

  const state = Object.assign({ q:"", cat:"all", sort:"default", price:maxPrice, density:280, stock:false, list:false, theme:"night", cart:{}, page:1 }, read(KEY, {}));
  const adm = Object.assign({ stock:{}, price:{}, hidden:{}, orders:[], extended:false }, read(AKEY, {}));
  let users = read(UKEY, null);
  const mkOrder = (days, method, rows) => {
    const d = new Date(Date.now() - days * 864e5);
    const lines = rows.map(([name, qty]) => { const i = items.find(x => x.name === name) || items[0];
      return { id:i.id, name:i.name, section:i.section, qty, unit:i.unit, price:i.price }; });
    return { id: oid(d), time: stamp(d), ts: d.getTime(), method, status:"ОПЛАЧЕНО", guest:"", lines,
      total: lines.reduce((s,l) => s + l.price*l.qty, 0) };
  };
  if (!users) {
    users = DATA.users.map(u => ({ login:u.login, hash:u.hash, balance:u.balance, created:"01.12.2026", orders:[], tx:[] }));
    const kecha = users[0];
    const o1 = mkOrder(2, "balance", [["Чизкейк", 2], ["Да Хун Пао", 1]]); o1.guest = kecha.login;
    const o2 = mkOrder(1, "card", [["Гунфу ча на улунах", 2]]); o2.guest = kecha.login;
    kecha.orders = [o2.id, o1.id];
    kecha.tx = [{ type:"topup", amount:2500, time:o2.time, method:"card" },
                { type:"pay", amount:-o2.total, time:o2.time, method:"balance" },
                { type:"pay", amount:-o1.total, time:o1.time, method:"balance" }];
    if (!adm.orders.length) adm.orders = [o2, o1];
    try { localStorage.setItem(UKEY, JSON.stringify(users)); localStorage.setItem(AKEY, JSON.stringify(adm)); } catch (e) {}
  }
  let user = null;
  const sess = sessionStorage.getItem("tea-user");
  if (sess) user = users.find(u => u.login === sess) || null;

  if (!state.cart || typeof state.cart !== "object") state.cart = {};
  Object.keys(state.cart).forEach(id => { const r = state.cart[id];
    if (!byId[id] || !r || !(r.qty > 0)) delete state.cart[id]; else r.qty = Math.min(50, Math.floor(r.qty)); });
  if (state.cat !== "all" && !DATA.sections.includes(state.cat)) state.cat = "all";
  state.price = Math.min(maxPrice, Math.max(minPrice, +state.price || maxPrice));
  state.density = Math.min(420, Math.max(200, +state.density || 280));

  let saveT = 0, admT = 0, usrT = 0, cache = null, cacheKey = "", frame = 0, searchT = 0;
  const save = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }, 250); };
  const saveAdm = () => { clearTimeout(admT); admT = setTimeout(() => { try { localStorage.setItem(AKEY, JSON.stringify(adm)); } catch (e) {} }, 200); };
  const saveUsers = () => { clearTimeout(usrT); usrT = setTimeout(() => { try { localStorage.setItem(UKEY, JSON.stringify(users)); } catch (e) {} }, 200); };

  const stockOf = n => (n in adm.stock ? adm.stock[n] : baseStock[n] || 0);
  function applyAdmin() {
    items.forEach(i => {
      i.price = adm.price[i.id] != null ? adm.price[i.id] : basePrice[i.id];
      const r = recipes[i.id];
      i.missing = r ? Object.keys(r).filter(n => stockOf(n) < r[n]) : [];
      i.available = !adm.hidden[i.id] && i.missing.length === 0;
    });
    cacheKey = "";
  }
  const slug = s => "s-" + s.replace(/[^a-zа-я0-9]+/gi, "-").toLowerCase();
  const tagClass = t => t === "хит" ? "hit" : t === "веган" ? "veg" : t === "острое" ? "hot" : "";
  const plural = n => { const a=n%10,b=n%100; if(a===1&&b!==11) return "позиция"; if(a>=2&&a<=4&&(b<12||b>14)) return "позиции"; return "позиций"; };
  const methodTitle = id => (PAY.methods.find(m => m.id === id) || {}).title || id;

  function filtered() {
    const key = `${state.q}|${state.cat}|${state.sort}|${state.price}|${state.stock}`;
    if (cache && cacheKey === key) return cache;
    const q = state.q.trim().toLowerCase();
    let list = items.filter(i => (state.cat === "all" || i.section === state.cat) && i.price <= state.price &&
      (!state.stock || i.available) &&
      (!q || (i.name+" "+i.desc+" "+i.tags.join(" ")+" "+i.section).toLowerCase().includes(q)));
    const cmp = { "price-asc":(a,b)=>a.price-b.price, "price-desc":(a,b)=>b.price-a.price,
      "time":(a,b)=>a.minutes-b.minutes, "name":(a,b)=>a.name.localeCompare(b.name,"ru") }[state.sort];
    cache = cmp ? list.sort(cmp) : list; cacheKey = key; return cache;
  }
  function cardHTML(i) {
    const qty = state.cart[i.id] ? state.cart[i.id].qty : 1;
    const tags = i.tags.map(t => `<span class="tag ${tagClass(t)}">${t}</span>`).join("");
    const set = i.srcset ? ` srcset="${i.srcset}" sizes="(max-width:900px) 50vw, ${state.density}px"` : "";
    return `<article class="card${i.available?"":" out"}" data-id="${i.id}">
      <div class="ph"><img src="${i.img}"${set} alt="${i.name}" width="${i.w}" height="${i.h}" loading="lazy" decoding="async">
      <span class="time">${i.minutes} мин</span><span class="price">${rub(i.price)}</span></div>
      <div class="body"><h3>${i.name}</h3><div class="tags">${tags}<span class="tag">${i.unit}</span></div><p>${i.desc}</p>
      ${i.available?"":`<div class="out-note">${adm.hidden[i.id]?"Скрыто администратором":"Нет ингредиентов: <b>"+i.missing.join(", ")+"</b>"}</div>`}
      <div class="buy"><div class="step"><button type="button" data-step="-1">−</button><span data-qty>${qty}</span><button type="button" data-step="1">+</button></div>
      <button class="add" type="button"${i.available?"":" disabled"}>${i.available?(i.ceremony?"Забронировать":"В заказ"):"Недоступно"}</button></div></div></article>`;
  }
  function render() {
    const list = filtered(), pages = Math.max(1, Math.ceil(list.length / PAGE));
    const page = Math.min(state.page, pages), rows = list.slice((page-1)*PAGE, page*PAGE);
    refs.counter.textContent = `${list.length} ${plural(list.length)} · стр. ${page}/${pages}`;
    menu.classList.toggle("list", state.list);
    if (!rows.length) { menu.innerHTML = '<div class="empty">Ничего не нашлось.</div>'; return; }
    const groups = new Map();
    rows.forEach(i => { if (!groups.has(i.section)) groups.set(i.section, []); groups.get(i.section).push(i); });
    let html = "";
    for (const [section, group] of groups)
      html += `<section id="${slug(section)}"><header class="section-head"><h2>${section}</h2><span class="rule"></span><p>${group.length} ${plural(group.length)}</p></header><div class="grid">${group.map(cardHTML).join("")}</div></section>`;
    if (pages > 1) { html += '<div class="pagination">';
      for (let p = 1; p <= pages; p++) html += `<button class="page-btn${p===page?" active":""}" data-page="${p}">${p}</button>`;
      html += "</div>"; }
    menu.innerHTML = html;
    requestAnimationFrame(() => $$(".card", menu).forEach((c,k) => setTimeout(() => c.classList.add("in"), k*25)));
  }
  const schedule = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; render(); }); };

  function toast(text, label, action) {
    const el = document.createElement("div"); el.className = "toast";
    const s = document.createElement("span"); s.textContent = text; el.appendChild(s);
    if (label) { const b = document.createElement("button"); b.type="button"; b.textContent=label;
      b.addEventListener("click", () => { action(); el.remove(); }, { once:true }); el.appendChild(b); }
    refs.toasts.appendChild(el); setTimeout(() => el.remove(), label ? 6000 : 2600);
  }
  const total = () => Object.entries(state.cart).reduce((s,[id,r]) => s + byId[id].price*r.qty, 0);
  const count = () => Object.values(state.cart).reduce((s,r) => s + r.qty, 0);

  function paintBalance() {
    refs.balanceChip.hidden = !user;
    refs.accountBtn.textContent = user ? user.login : "Войти";
    refs.accountBtn.classList.toggle("on", !!user);
    if (user) refs.balanceValue.textContent = rub(user.balance);
    const sum = total();
    refs.trayNote.innerHTML = !user ? "Для оплаты нужен аккаунт — войдите или зарегистрируйтесь."
      : sum > user.balance ? `На балансе ${rub(user.balance)}. Не хватает <b>${rub(sum - user.balance)}</b> — пополните или оплатите картой.`
      : `После оплаты останется ${rub(user.balance - sum)}.`;
  }
  function paintCart() {
    refs.cartCount.textContent = count(); refs.trayTotal.textContent = rub(total());
    const rows = Object.entries(state.cart);
    refs.trayBody.innerHTML = rows.length ? rows.map(([id,r]) => { const i = byId[id];
      return `<div class="line" data-id="${id}"><img src="${i.img}" alt="" width="64" height="56" loading="lazy">
      <div><b>${i.name}</b><small>${rub(i.price)} / ${i.unit}</small>
      <div class="step"><button type="button" data-cart="-1">−</button><span>${r.qty}</span><button type="button" data-cart="1">+</button></div></div>
      <span class="sum">${rub(i.price*r.qty)}</span></div>`; }).join("") : '<div class="empty">Пока пусто.</div>';
    paintBalance();
  }
  function addToCart(id, qty) {
    const i = byId[id]; if (!i || !i.available) return;
    const row = state.cart[id] || { qty:0 }; row.qty = Math.min(50, row.qty + qty); state.cart[id] = row;
    save(); paintCart(); toast(`${i.name} × ${qty} — в заказе`, "Открыть", openTray);
  }
  function setQty(id, qty) {
    if (!state.cart[id]) return;
    if (qty <= 0) { const back = state.cart[id]; delete state.cart[id];
      toast(`${byId[id].name} убран`, "Вернуть", () => { state.cart[id] = back; save(); paintCart(); }); }
    else state.cart[id].qty = Math.min(50, qty);
    save(); paintCart();
  }

  const lock = () => document.body.classList.toggle("locked",
    refs.tray.classList.contains("open") || refs.admin.classList.contains("open") ||
    refs.account.classList.contains("open") || !refs.modal.hidden || !refs.login.hidden ||
    !refs.auth.hidden || !refs.pay.hidden);
  function openTray(){ refs.tray.classList.add("open"); refs.tray.setAttribute("aria-hidden","false"); refs.scrim.hidden=false; lock(); }
  function closeTray(){ refs.tray.classList.remove("open"); refs.tray.setAttribute("aria-hidden","true"); refs.scrim.hidden=true; lock(); }
  function openAccount(){ if (!user) return openAuth("login"); paintAccount(); refs.account.classList.add("open");
    refs.account.setAttribute("aria-hidden","false"); refs.scrim.hidden=false; lock(); }
  function closeAccount(){ refs.account.classList.remove("open"); refs.account.setAttribute("aria-hidden","true"); refs.scrim.hidden=true; lock(); }

  let authMode = "login", pendingCheckout = false;
  function openAuth(mode) {
    authMode = mode || "login";
    $("#authTitle").textContent = authMode === "login" ? "Вход гостя" : "Регистрация гостя";
    $("#authSubmit").textContent = authMode === "login" ? "Войти" : "Создать аккаунт";
    $("#authRepeatWrap").hidden = authMode === "login";
    $("#authPass").autocomplete = authMode === "login" ? "current-password" : "new-password";
    $("#authError").hidden = true; $("#authPass").value = ""; $("#authRepeat").value = "";
    $$("#authTabs button").forEach(b => b.classList.toggle("on", b.dataset.auth === authMode));
    refs.auth.hidden = false; lock(); $("#authUser").focus({ preventScroll:true });
  }
  function closeAuth(){ refs.auth.hidden = true; lock(); }
  function authError(text){ const e = $("#authError"); e.textContent = text; e.hidden = false; }
  function submitAuth() {
    const login = $("#authUser").value.trim(), pass = $("#authPass").value;
    if (!/^[A-Za-zА-Яа-я0-9_-]{3,20}$/.test(login)) return authError("Логин: 3–20 символов, буквы, цифры, _ или -.");
    if (pass.length < 4) return authError("Пароль должен быть не короче 4 символов.");
    const hash = sha256(DATA.admin.user_salt + pass);
    const found = users.find(u => u.login.toLowerCase() === login.toLowerCase());
    if (authMode === "register") {
      if (found) return authError("Такой логин уже занят.");
      if (pass !== $("#authRepeat").value) return authError("Пароли не совпадают.");
      const fresh = { login, hash, balance:0, created: stamp(new Date()).split(" ")[0], orders:[], tx:[] };
      users.push(fresh); user = fresh; saveUsers();
      sessionStorage.setItem("tea-user", user.login); closeAuth(); paintBalance();
      toast(`Аккаунт ${login} создан`, "Пополнить", () => openPay("topup", 1000));
      openAccount();
    } else {
      if (!found || found.hash !== hash) return authError("Неверный логин или пароль.");
      user = found; sessionStorage.setItem("tea-user", user.login); closeAuth(); paintBalance();
      toast(`Здравствуйте, ${user.login}`);
      if (pendingCheckout) { pendingCheckout = false; openPay("checkout", total()); } else openAccount();
    }
    if (window.TEA_ADMIN) window.TEA_ADMIN.repaint();
  }

  const pay = { mode:"topup", amount:0, method:"balance", busy:false };
  function qrSvg(seed) {
    let h = 0; for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const rnd = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; h >>>= 0; return h / 4294967296; };
    const n = 25, cell = 4, out = [];
    const finder = (x, y) => `<rect x="${x*cell}" y="${y*cell}" width="${7*cell}" height="${7*cell}" fill="#071c17"/><rect x="${(x+1)*cell}" y="${(y+1)*cell}" width="${5*cell}" height="${5*cell}" fill="#f3e9da"/><rect x="${(x+2)*cell}" y="${(y+2)*cell}" width="${3*cell}" height="${3*cell}" fill="#071c17"/>`;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const inFinder = (x < 8 && y < 8) || (x > n-9 && y < 8) || (x < 8 && y > n-9);
      if (!inFinder && rnd() > 0.52) out.push(`<rect x="${x*cell}" y="${y*cell}" width="${cell}" height="${cell}" fill="#071c17"/>`);
    }
    return `<svg viewBox="0 0 ${n*cell} ${n*cell}" xmlns="http://www.w3.org/2000/svg">${out.join("")}${finder(0,0)}${finder(n-7,0)}${finder(0,n-7)}</svg>`;
  }
  function paintPay() {
    $("#payTitle").textContent = pay.mode === "topup" ? "Пополнение баланса" : "Оплата заказа";
    $("#payLabel").textContent = pay.mode === "topup" ? "Пополняем на" : "К оплате";
    $("#paySum").textContent = rub(pay.amount);
    $("#paySubmit").textContent = pay.mode === "topup" ? `Пополнить ${rub(pay.amount)}` : `Оплатить ${rub(pay.amount)}`;
    $("#payMethods").innerHTML = PAY.methods.map(m =>
      `<button type="button" data-method="${m.id}" class="${pay.method===m.id?"on":""}"><b>${m.title}</b><small>${m.note}</small></button>`).join("");
    const body = $("#payBody");
    if (pay.method === "balance") {
      const left = user ? user.balance - (pay.mode === "checkout" ? pay.amount : 0) : 0;
      const short = pay.mode === "checkout" && user && user.balance < pay.amount;
      body.innerHTML = `<div class="pay-info${short?" warn":""}">Баланс: <b>${rub(user ? user.balance : 0)}</b><br>
        ${pay.mode === "checkout" ? (short ? `Не хватает <b>${rub(pay.amount - user.balance)}</b>. Пополните баланс или выберите карту.` : `После оплаты останется <b>${rub(left)}</b>.`)
        : `После пополнения будет <b>${rub((user?user.balance:0) + pay.amount)}</b>.`}</div>
        ${short ? `<button class="ghost wide" id="payToTopup" type="button" style="margin-top:10px">Пополнить на ${rub(pay.amount - user.balance)}</button>` : ""}`;
    } else if (pay.method === "card") {
      body.innerHTML = `<div class="card-form">
        <label class="wide"><span>Номер карты</span><input id="cardNum" inputmode="numeric" placeholder="4242 4242 4242 4242" maxlength="19"></label>
        <label><span>Срок MM/YY</span><input id="cardExp" inputmode="numeric" placeholder="12/29" maxlength="5"></label>
        <label><span>CVC</span><input id="cardCvc" inputmode="numeric" placeholder="123" maxlength="3"></label>
        <label class="wide"><span>Держатель (необязательно)</span><input id="cardName" placeholder="KECHA KECHA"></label>
        <button class="ghost wide" id="fillTest" type="button">Заполнить тестовой картой</button></div>`;
    } else {
      body.innerHTML = `<div class="qr-wrap">${qrSvg(pay.mode + pay.amount + (user?user.login:"guest"))}
        <p><b>Сканируйте код</b> в приложении банка. Сумма подставится автоматически: ${rub(pay.amount)}.<br>После перевода нажмите «Оплатить» — платёж подтвердится.</p></div>`;
    }
    $("#payError").hidden = true;
  }
  function openPay(mode, amount) {
    if (!user) { pendingCheckout = mode === "checkout"; openAuth("login"); return; }
    pay.mode = mode; pay.amount = Math.round(amount); pay.busy = false;
    pay.method = mode === "checkout" && user.balance >= amount ? "balance" : "card";
    $("#paySteps").hidden = true;
    $$("#paySteps span").forEach(s => s.className = "");
    refs.pay.hidden = false; paintPay(); lock();
  }
  function closePay(){ if (pay.busy) return; refs.pay.hidden = true; lock(); }
  function payError(t){ const e = $("#payError"); e.textContent = t; e.hidden = false; }
  const luhn = num => { let s = 0, alt = false;
    for (let i = num.length - 1; i >= 0; i--) { let d = +num[i]; if (alt) { d *= 2; if (d > 9) d -= 9; } s += d; alt = !alt; }
    return num.length >= 13 && s % 10 === 0; };
  function validate() {
    if (pay.method === "balance") {
      if (pay.mode === "checkout" && user.balance < pay.amount) { payError("Недостаточно средств на балансе."); return false; }
      return true;
    }
    if (pay.method === "card") {
      const num = ($("#cardNum").value || "").replace(/\s/g, "");
      const exp = ($("#cardExp").value || "").trim(), cvc = ($("#cardCvc").value || "").trim();
      let ok = true;
      const mark = (el, bad) => { el.classList.toggle("bad", bad); if (bad) ok = false; };
      mark($("#cardNum"), !luhn(num));
      const m = /^(\d{2})\/(\d{2})$/.exec(exp);
      const valid = m && +m[1] >= 1 && +m[1] <= 12 && (2000 + +m[2]) * 12 + +m[1] > new Date().getFullYear() * 12 + new Date().getMonth() + 1;
      mark($("#cardExp"), !valid);
      mark($("#cardCvc"), !/^\d{3}$/.test(cvc));
      if (!ok) payError("Проверьте номер карты, срок действия и CVC.");
      return ok;
    }
    return true;
  }
  function receiptFor(o) {
    const rule = "-".repeat(34);
    let t = `ЧЕК N ${o.id}\n${DATA.house.name.toUpperCase()}\nГОСТЬ: ${o.guest || "Гость"}\nВРЕМЯ: ${o.time}\n${rule}\n`;
    o.lines.forEach(l => { t += `РАЗДЕЛ: ${l.section}\nПОЗИЦИЯ: ${l.name}\nКОЛИЧЕСТВО: ${l.qty} ${l.unit}\nЦЕНА: ${l.price} руб.\nИТОГО: ${l.qty*l.price} руб.\n${rule}\n`; });
    t += `ВСЕГО: ${o.total} руб.\nСПОСОБ ОПЛАТЫ: ${methodTitle(o.method)}\nСТАТУС: ${o.status}\n`;
    if (o.method === "balance" && user) t += `ОСТАТОК НА БАЛАНСЕ: ${user.balance} руб.\n`;
    return t + "Спасибо! Заказ передан на кухню.\n";
  }
  let lastReceipt = "";
  function showReceipt(text){ lastReceipt = text; $("#receiptText").textContent = text; refs.modal.hidden = false; lock(); }
  function closeReceipt(){ if (refs.modal.hidden) return; refs.modal.hidden = true; lock(); }

  function finishPayment() {
    const amount = pay.amount, now = new Date();
    if (pay.mode === "topup") {
      user.balance += amount;
      user.tx.unshift({ type:"topup", amount, time: stamp(now), method: pay.method });
      saveUsers(); paintBalance(); paintAccount();
      toast(`Баланс пополнен на ${rub(amount)}`);
    } else {
      const order = { id: oid(now), time: stamp(now), ts: now.getTime(), method: pay.method,
        status:"ОПЛАЧЕНО", guest: user.login, lines: [], total: amount };
      Object.entries(state.cart).forEach(([id, r]) => { const i = byId[id];
        order.lines.push({ id, name:i.name, section:i.section, qty:r.qty, unit:i.unit, price:i.price });
        const rec = recipes[id];
        if (rec) Object.entries(rec).forEach(([n,g]) => { adm.stock[n] = Math.max(0, stockOf(n) - g*r.qty); }); });
      if (pay.method === "balance") { user.balance -= amount;
        user.tx.unshift({ type:"pay", amount:-amount, time: order.time, method:"balance" }); }
      user.orders.unshift(order.id); adm.orders.unshift(order);
      saveUsers(); saveAdm(); state.cart = {}; save();
      applyAdmin(); schedule(); paintCart(); paintAccount();
      showReceipt(receiptFor(order)); toast(`Заказ ${order.id} оплачен`);
    }
    pay.busy = false; refs.pay.hidden = true; lock();
    if (window.TEA_ADMIN) window.TEA_ADMIN.repaint();
  }
  function submitPay() {
    if (pay.busy || !user) return;
    if (!validate()) return;
    pay.busy = true; $("#payError").hidden = true;
    const steps = $$("#paySteps span"); $("#paySteps").hidden = false;
    $("#paySubmit").disabled = true; $("#payCancel").disabled = true;
    steps.forEach(s => s.className = "");
    steps[0].classList.add("on");
    setTimeout(() => { steps[0].className = "done"; steps[1].classList.add("on"); }, 600);
    setTimeout(() => { steps[1].className = "done"; steps[2].classList.add("on"); }, 1200);
    setTimeout(() => { steps[2].className = "done"; $("#paySubmit").disabled = false; $("#payCancel").disabled = false; finishPayment(); }, 1650);
  }

  function paintAccount() {
    if (!user) return;
    $("#accountTitle").textContent = `Гость ${user.login}`;
    const orders = user.orders.map(id => adm.orders.find(o => o.id === id)).filter(Boolean);
    refs.accountBody.innerHTML = `
      <div class="wallet"><span>Баланс тауна</span><b>${rub(user.balance)}</b><small>Аккаунт с ${user.created}</small></div>
      <p class="account-section">Пополнить баланс</p>
      <div class="presets">${PAY.presets.map(v => `<button type="button" data-topup="${v}">${rub(v)}</button>`).join("")}
        <button type="button" data-topup="custom">Своя сумма</button></div>
      <div class="arow"><div><b>Произвольная сумма</b><small>от ${rub(PAY.min_topup)} до ${rub(PAY.max_topup)}</small></div>
        <div style="display:flex;gap:8px"><input type="number" id="topupAmount" min="${PAY.min_topup}" max="${PAY.max_topup}" step="50" value="1000">
        <button class="primary" id="topupGo" type="button">Пополнить</button></div></div>
      <p class="account-section">Мои заказы (${orders.length})</p>
      ${orders.length ? orders.map(o => `<article class="order"><header><span class="oid">${o.id}</span><b>${rub(o.total)}</b></header>
        <small>${o.time} · ${methodTitle(o.method)} · ${o.status}</small>
        <ul>${o.lines.map(l => `<li>${l.name} × ${l.qty} ${l.unit}</li>`).join("")}</ul>
        <button class="ghost" data-receipt="${o.id}" type="button" style="margin-top:8px">Показать чек</button></article>`).join("")
        : '<div class="empty">Заказов пока нет — соберите корзину в меню.</div>'}
      <p class="account-section">Операции по кошельку</p>
      ${user.tx.length ? user.tx.map(t => `<div class="tx"><div><b>${t.type === "topup" ? "Пополнение" : t.type === "gift" ? "Начисление от администратора" : "Оплата заказа"}</b>
        <small>${t.time} · ${methodTitle(t.method)}</small></div>
        <span class="${t.amount >= 0 ? "plus" : "minus"}">${t.amount >= 0 ? "+" : "−"}${rub(Math.abs(t.amount))}</span></div>`).join("")
        : '<div class="empty">Операций пока нет.</div>'}`;
  }

  refs.accountBtn.addEventListener("click", () => user ? openAccount() : openAuth("login"));
  refs.balanceChip.addEventListener("click", () => openPay("topup", 1000));
  $("#accountClose").addEventListener("click", closeAccount);
  $("#accountLogout").addEventListener("click", () => { user = null; sessionStorage.removeItem("tea-user");
    closeAccount(); paintBalance(); toast("Вы вышли из аккаунта"); if (window.TEA_ADMIN) window.TEA_ADMIN.repaint(); });
  refs.accountBody.addEventListener("click", e => {
    const preset = e.target.closest("[data-topup]");
    if (preset) { const v = preset.dataset.topup;
      if (v === "custom") { const inp = $("#topupAmount"); inp.focus(); inp.select(); return; }
      openPay("topup", +v); return; }
    if (e.target.id === "topupGo") {
      const v = Math.round(+$("#topupAmount").value || 0);
      if (v < PAY.min_topup || v > PAY.max_topup) { toast(`Сумма от ${rub(PAY.min_topup)} до ${rub(PAY.max_topup)}`); return; }
      openPay("topup", v); return; }
    const rec = e.target.closest("[data-receipt]");
    if (rec) { const o = adm.orders.find(x => x.id === rec.dataset.receipt); if (o) showReceipt(receiptFor(o)); }
  });
  $("#authTabs").addEventListener("click", e => { const b = e.target.closest("[data-auth]"); if (b) openAuth(b.dataset.auth); });
  $("#authClose").addEventListener("click", closeAuth);
  $("#authCancel").addEventListener("click", closeAuth);
  $("#authSubmit").addEventListener("click", submitAuth);
  refs.auth.addEventListener("keydown", e => { if (e.key === "Enter") submitAuth(); });
  refs.auth.addEventListener("mousedown", e => { if (e.target === refs.auth) closeAuth(); });
  $("#payMethods").addEventListener("click", e => { const b = e.target.closest("[data-method]");
    if (b && !pay.busy) { pay.method = b.dataset.method; paintPay(); } });
  $("#payBody").addEventListener("input", e => {
    if (e.target.id === "cardNum") e.target.value = e.target.value.replace(/\D/g,"").slice(0,16).replace(/(.{4})/g,"$1 ").trim();
    if (e.target.id === "cardExp") { const d = e.target.value.replace(/\D/g,"").slice(0,4);
      e.target.value = d.length > 2 ? d.slice(0,2) + "/" + d.slice(2) : d; }
    if (e.target.id === "cardCvc") e.target.value = e.target.value.replace(/\D/g,"").slice(0,3);
  });
  $("#payBody").addEventListener("click", e => {
    if (e.target.id === "fillTest") { $("#cardNum").value = PAY.test_card; $("#cardExp").value = "12/29"; $("#cardCvc").value = "123"; $("#cardName").value = (user.login || "GUEST").toUpperCase(); }
    if (e.target.id === "payToTopup") { const need = pay.amount - user.balance; openPay("topup", Math.max(PAY.min_topup, need)); }
  });
  $("#payClose").addEventListener("click", closePay);
  $("#payCancel").addEventListener("click", closePay);
  $("#paySubmit").addEventListener("click", submitPay);
  refs.pay.addEventListener("mousedown", e => { if (e.target === refs.pay) closePay(); });

  menu.addEventListener("click", e => {
    const card = e.target.closest(".card");
    if (card) { const step = e.target.closest("[data-step]");
      if (step) { const out = $("[data-qty]", card); out.textContent = Math.max(1, Math.min(50, +out.textContent + +step.dataset.step)); return; }
      if (e.target.closest(".add")) addToCart(card.dataset.id, +$("[data-qty]", card).textContent); return; }
    const p = e.target.closest(".page-btn");
    if (p) { state.page = +p.dataset.page; save(); schedule(); menu.scrollIntoView({ behavior:"smooth", block:"start" }); }
  });
  refs.trayBody.addEventListener("click", e => { const b = e.target.closest("[data-cart]");
    if (b) { const id = b.closest(".line").dataset.id; setQty(id, state.cart[id].qty + +b.dataset.cart); } });
  refs.chips.addEventListener("click", e => { const b = e.target.closest("[data-cat]");
    if (b) { state.cat = b.dataset.cat; state.page = 1; save(); syncInputs(); schedule(); } });
  refs.q.addEventListener("input", e => { state.q = e.target.value; state.page = 1; save(); clearTimeout(searchT); searchT = setTimeout(schedule, 180); });
  refs.sort.addEventListener("change", e => { state.sort = e.target.value; state.page = 1; save(); schedule(); });
  refs.price.addEventListener("input", e => { state.price = +e.target.value; state.page = 1; refs.priceOut.textContent = rub(state.price);
    save(); clearTimeout(searchT); searchT = setTimeout(schedule, 120); });
  refs.density.addEventListener("input", e => { state.density = +e.target.value; refs.densityOut.textContent = state.density;
    document.documentElement.style.setProperty("--card-min", state.density + "px"); save(); });
  refs.stock.addEventListener("change", e => { state.stock = e.target.checked; state.page = 1; save(); schedule(); });
  refs.list.addEventListener("change", e => { state.list = e.target.checked; save(); schedule(); });
  refs.theme.addEventListener("click", () => { state.theme = state.theme === "night" ? "porcelain" : "night"; save(); applyTheme(); });
  $("#resetBtn").addEventListener("click", () => { Object.assign(state, { q:"", cat:"all", sort:"default", price:maxPrice, density:280, stock:false, list:false, page:1 });
    save(); syncInputs(); schedule(); toast("Фильтры сброшены"); });
  $("#surprise").addEventListener("click", () => { const pool = items.filter(i => i.available);
    if (!pool.length) { toast("Нет доступных позиций"); return; }
    for (let k = 0; k < 3 && pool.length; k++) { const i = pool.splice(Math.floor(Math.random()*pool.length),1)[0]; state.cart[i.id] = { qty: i.ceremony ? 2 : 1 }; }
    save(); paintCart(); openTray(); toast("Собрали сет из трёх позиций"); });
  $("#cartBtn").addEventListener("click", openTray);
  $("#trayClose").addEventListener("click", closeTray);
  refs.scrim.addEventListener("click", () => { closeTray(); closeAccount(); if (window.TEA_ADMIN) window.TEA_ADMIN.close(); });
  $("#checkout").addEventListener("click", () => { if (!count()) { toast("Сначала добавьте позицию"); return; } openPay("checkout", total()); });
  $("#clearCart").addEventListener("click", () => { if (!count()) return; const back = JSON.parse(JSON.stringify(state.cart));
    state.cart = {}; save(); paintCart(); toast("Заказ очищен", "Вернуть", () => { state.cart = back; save(); paintCart(); }); });
  $("#receiptClose").addEventListener("click", closeReceipt);
  refs.modal.addEventListener("mousedown", e => { if (e.target === refs.modal) closeReceipt(); });
  $("#downloadReceipt").addEventListener("click", () => { if (!lastReceipt) return;
    const url = URL.createObjectURL(new Blob([lastReceipt], { type:"text/plain;charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = "tea-receipt.txt";
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1500); toast("Чек сохранён"); });
  $("#printReceipt").addEventListener("click", () => window.print());
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") { if (!refs.modal.hidden) return closeReceipt(); if (!refs.pay.hidden) return closePay();
      if (!refs.auth.hidden) return closeAuth(); if (!refs.login.hidden) { refs.login.hidden = true; lock(); return; }
      if (refs.admin.classList.contains("open")) { if (window.TEA_ADMIN) window.TEA_ADMIN.close(); return; }
      if (refs.account.classList.contains("open")) return closeAccount();
      if (refs.tray.classList.contains("open")) closeTray(); }
    if (e.key === "/" && document.activeElement !== refs.q) { e.preventDefault(); refs.q.focus(); }
  });
  document.addEventListener("visibilitychange", () => document.body.classList.toggle("calm", document.hidden));
  document.addEventListener("error", e => { const img = e.target;
    if (img.tagName !== "IMG" || img.dataset.fallback) return;
    img.dataset.fallback = "1"; img.removeAttribute("srcset");
    img.src = "data:image/svg+xml," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 300'><rect width='400' height='300' fill='#103a31'/><text x='200' y='155' font-family='sans-serif' font-size='15' fill='#9fb3ac' text-anchor='middle'>${img.alt || "Чайный таун"}</text></svg>`);
  }, true);

  function applyTheme() {
    document.documentElement.dataset.theme = state.theme;
    refs.theme.textContent = state.theme === "night" ? "Фарфор" : "Ночь";
    refs.theme.setAttribute("aria-pressed", String(state.theme === "porcelain"));
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = state.theme === "night" ? "#071c17" : "#f6efe3";
  }
  function syncInputs() {
    refs.q.value = state.q; refs.sort.value = state.sort;
    refs.price.value = state.price; refs.priceOut.textContent = rub(state.price);
    refs.density.value = state.density; refs.densityOut.textContent = state.density;
    refs.stock.checked = state.stock; refs.list.checked = state.list;
    document.documentElement.style.setProperty("--card-min", state.density + "px");
    $$("#chips button").forEach(b => b.classList.toggle("on", b.dataset.cat === state.cat));
  }

  refs.chips.innerHTML = ["all", ...DATA.sections].map(c =>
    `<button type="button" data-cat="${c}" class="${state.cat===c?"on":""}">${c==="all"?"Всё меню":c}</button>`).join("");
  refs.nav.innerHTML = DATA.sections.map(s => `<a href="#${slug(s)}">${s}</a>`).join("");
  $("#hallGrid").innerHTML = DATA.halls.map(h =>
    `<article class="hall"><h3>${h.name}</h3><div class="seats">до ${h.seats} гостей</div><p class="note">${h.note}</p><span class="state ${h.state==="свободен"?"free":"busy"}">${h.state}</span></article>`).join("");
  $("#photoStat").textContent = DATA.build.photos;
  $("#buildInfo").textContent = `Сборка ${DATA.build.time} · фото ${DATA.build.photos} · WebP ${DATA.build.webp} · страница ${DATA.build.page_kb} КБ`;

  refs.modal.hidden = true; refs.login.hidden = true; refs.auth.hidden = true; refs.pay.hidden = true; refs.scrim.hidden = true;
  applyAdmin(); applyTheme(); syncInputs(); paintCart(); render(); lock();

  window.TEA = { DATA, items, byId, recipes, adm, saveAdm, applyAdmin, schedule, toast, rub, stamp,
    receiptFor, refs, lock, sha256, stockOf, users, saveUsers, methodTitle, openPay,
    currentUser: () => user, paintBalance, paintAccount, showReceipt };
})();