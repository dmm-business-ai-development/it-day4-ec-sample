/*
 * くらしマルシェ ECサイト 運営管理システム（研修教材用サンプル）
 * app.js : ハッシュルーティングのSPA。状態はメモリ内のみ（localStorage は使わない）。
 */
(function () {
  'use strict';

  var K = window.KURASHI;
  var DB = K.build();

  var ADMIN_NAV = [
    { hash: '#/admin/dashboard', label: 'ダッシュボード', match: ['#/admin/dashboard'] },
    { hash: '#/admin/orders', label: '受注一覧', match: ['#/admin/orders', '#/admin/order/'] },
    { hash: '#/admin/products', label: '商品一覧', match: ['#/admin/products', '#/admin/product/'] },
    { hash: '#/admin/stock', label: '在庫の調整', match: ['#/admin/stock'] },
    { hash: '#/admin/customers', label: '顧客一覧', match: ['#/admin/customers', '#/admin/customer/'] },
    { hash: '#/admin/coupons', label: 'クーポンの設定', match: ['#/admin/coupons'] }
  ];

  /* 商品写真とトップの写真。置いていなければ線画の枠に差しかえる（images/README を参照） */
  var IMG = {
    product: function (code) { return 'images/products/' + code + '.jpg'; },
    hero: ['images/top/hero-01.jpg', 'images/top/hero-02.jpg', 'images/top/hero-03.jpg'],
    category: {
      '野菜': 'images/top/cat-vegetables.jpg', '果物': 'images/top/cat-fruits.jpg',
      '米・穀物': 'images/top/cat-grains.jpg', '調味料': 'images/top/cat-seasonings.jpg',
      '加工品': 'images/top/cat-processed.jpg', '飲料': 'images/top/cat-drinks.jpg'
    },
    story: ['images/top/story-hands.jpg', 'images/top/scene-unbox.jpg', 'images/top/scene-table.jpg']
  };

  function emptyOrderFilter() { return { from: '', to: '', status: '', payment: '', orderNo: '', name: '' }; }
  function emptyProductFilter() { return { name: '', code: '', category: '', publish: '' }; }
  function emptyCustomerFilter() { return { name: '', mail: '', id: '' }; }

  var state = {
    staff: null,
    flash: null,
    highlight: null,
    modal: null,            /* {type:'ship'|'cancel', id} */
    orderFilter: emptyOrderFilter(),
    orderFilterDraft: emptyOrderFilter(),
    orderFilterError: '',
    productFilter: emptyProductFilter(),
    productFilterDraft: emptyProductFilter(),
    customerFilter: emptyCustomerFilter(),
    customerFilterDraft: emptyCustomerFilter(),
    tracking: {},           /* 注文ごとの送り状番号の入力途中の値 */
    productForm: null,
    stockForm: null,
    couponForm: null,
    cart: [],               /* [{code, qty}] */
    couponInput: '',
    couponApplied: null,
    couponMessage: null,
    shopFilter: { keyword: '', category: '' },
    shopFilterDraft: { keyword: '', category: '' },
    detailQty: {},
    detailError: null,
    checkout: null
  };

  /* ========== 小さな道具 ========== */

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function yen(n) { return K.yen(n); }
  function num(n) { return Number(n).toLocaleString('ja-JP'); }

  function getProduct(code) {
    for (var i = 0; i < DB.products.length; i++) { if (DB.products[i].code === code) { return DB.products[i]; } }
    return null;
  }
  function getOrder(id) {
    for (var i = 0; i < DB.orders.length; i++) { if (DB.orders[i].id === id) { return DB.orders[i]; } }
    return null;
  }
  function getCustomer(id) {
    for (var i = 0; i < DB.customers.length; i++) { if (DB.customers[i].id === id) { return DB.customers[i]; } }
    return null;
  }
  function getCoupon(code) {
    var c = String(code || '').trim().toUpperCase();
    for (var i = 0; i < DB.coupons.length; i++) { if (DB.coupons[i].code === c) { return DB.coupons[i]; } }
    return null;
  }
  function staffName(id) {
    for (var i = 0; i < DB.staff.length; i++) { if (DB.staff[i].id === id) { return DB.staff[i].name; } }
    return id;
  }

  function isActive(o) { return o.status === '未入金' || o.status === '入金済' || o.status === '出荷準備中'; }

  /* 引き当て数：出荷前（未入金・入金済・出荷準備中）の注文に入っている個数 */
  function reservedOf(code) {
    var n = 0;
    DB.orders.forEach(function (o) {
      if (!isActive(o)) { return; }
      o.lines.forEach(function (l) { if (l.code === code) { n += l.qty; } });
    });
    return n;
  }
  /* 商品一覧に出す在庫数（＝いま売れる数）。実在庫から引き当て数を引いた数 */
  function availOf(p) { var a = p.stock - reservedOf(p.code); return a < 0 ? 0 : a; }
  function isLow(p) { var a = availOf(p); return a > 0 && a < p.threshold; }

  function itemCount(o) { return o.lines.reduce(function (s, l) { return s + l.qty; }, 0); }
  function productLabel(p) { return p ? p.name + '（' + p.content + '）' : '－'; }

  function badge(status) {
    var cls = { '未入金': 'unpaid', '入金済': 'paid', '出荷準備中': 'prep', '出荷済': 'shipped', 'キャンセル': 'cancel' }[status] || 'plain';
    return '<span class="badge badge--' + cls + '">' + esc(status) + '</span>';
  }
  function zoneBadge(zone) {
    var cls = { '常温': 'normal', '冷蔵': 'chilled', '冷凍': 'frozen' }[zone] || 'normal';
    return '<span class="zone zone--' + cls + '">' + esc(zone) + '</span>';
  }
  function publishBadge(p) {
    var cls = { '公開': 'open', '非公開': 'hidden', '販売終了': 'ended' }[p] || 'plain';
    return '<span class="badge badge--' + cls + '">' + esc(p) + '</span>';
  }
  function stockCell(p) {
    var a = availOf(p);
    var tag = '';
    if (a === 0) { tag = ' <span class="badge badge--soldout">在庫切れ</span>'; }
    else if (a < p.threshold) { tag = ' <span class="badge badge--low">在庫わずか</span>'; }
    return '<span class="num-strong">' + num(a) + '</span>' + tag;
  }

  /* 2027/1/5 や 2027-01-05 を 2027-01-05 に。読めなければ null */
  function parseInputDate(v) {
    var s = String(v || '').trim();
    if (!s) { return ''; }
    var m = s.match(/^(\d{4})[\/\-.年](\d{1,2})[\/\-.月](\d{1,2})日?$/);
    if (!m) { return null; }
    var d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    if (d.getMonth() !== Number(m[2]) - 1) { return null; }
    return K.dateKey(d);
  }

  function couponState(c) {
    if (c.stopped) { return '停止中'; }
    if (c.end < DB.todayKey) { return '期限切れ'; }
    if (c.start > DB.todayKey) { return '開始前'; }
    return '利用中';
  }
  function couponText(c) {
    return c.type === '定額' ? num(c.value) + '円引き' : c.value + '%引き';
  }

  /* 入金済の注文は、お届け希望日の7日前になると自動で「出荷準備中」に進む */
  function prepDateOf(o) { return K.dateKey(K.addDays(K.parseKey(o.deliveryDate), -K.PREP_DAYS)); }
  function advanceIfDue(o) {
    if (o.status === '入金済' && prepDateOf(o) <= DB.todayKey) {
      o.status = '出荷準備中';
      o.history.push({ date: DB.todayKey, time: nowTime(), status: '出荷準備中',
        text: 'お届け希望日の7日前を過ぎているため、出荷準備中に進みました', by: 'システム' });
    }
  }
  function nowTime() { var d = new Date(); return K.pad2(d.getHours()) + ':' + K.pad2(d.getMinutes()); }

  function ensureStaff() {
    if (!state.staff) { state.staff = { id: 'm-201', name: '水野 あかり' }; }
    return state.staff;
  }

  function photo(src, alt, cls) {
    /* 写真が無ければ（読み込みに失敗したら）、線画の枠に差しかわる */
    if (!K.PHOTOS) {
      return '<div class="photo is-missing ' + (cls || '') + '"><div class="photo__fallback">' + ICONS.art('photo') + '</div></div>';
    }
    return '<div class="photo ' + (cls || '') + '">' +
      '<div class="photo__fallback">' + ICONS.art('photo') + '</div>' +
      '<img src="' + esc(src) + '" alt="' + esc(alt || '') + '" loading="lazy">' +
      '</div>';
  }

  function termNote() {
    return '<p class="term-note">画面の言葉と社内の言葉：' +
      '「注文」＝受注／「購入者」＝お客様／「出荷を確定する」＝出荷を上げる／「送料区分」＝温度帯</p>';
  }

  /* ========== 画面の枠 ========== */

  function currentHash() { return window.location.hash || '#/'; }

  function headerHtml(side) {
    var right, title, sub;
    if (side === 'admin') {
      var s = ensureStaff();
      title = 'くらしマルシェ ECサイト 運営管理システム';
      sub = '運営担当者用（管理画面）';
      right = '<div class="app-header__right">' +
        '<span class="app-header__user">ログイン中：' + esc(s.name) + '（担当者ID：' + esc(s.id) + '）</span>' +
        '<button type="button" class="app-header__logout" data-action="logout">ログアウト</button></div>';
    } else if (side === 'shop') {
      var h = currentHash();
      var n = state.cart.reduce(function (a, l) { return a + l.qty; }, 0);
      title = 'くらしマルシェ';
      sub = 'お客様用';
      right = '<div class="app-header__right"><nav class="shop-nav">' +
        '<a href="#/shop/"' + (h.indexOf('#/shop/product') !== 0 && h.indexOf('#/shop/cart') !== 0 && h.indexOf('#/shop/checkout') !== 0 ? ' class="is-active" aria-current="page"' : '') + '>' +
        ICONS.small('search') + '商品を探す</a>' +
        '<a href="#/shop/cart"' + (h.indexOf('#/shop/cart') === 0 ? ' class="is-active" aria-current="page"' : '') + '>' +
        ICONS.small('cart') + 'カート<span class="cart-count">' + n + '</span></a>' +
        '</nav><a class="app-header__back" href="#/">入口へ戻る</a></div>';
    } else {
      title = 'くらしマルシェ ECサイト 運営管理システム';
      sub = '';
      right = '<div class="app-header__right"><span class="app-header__user">研修教材用サンプル</span></div>';
    }
    return '<header class="app-header"><div class="app-header__title">' +
      (side === 'shop' ? '<span class="shop-logo">' + ICONS.small('leaf') + '</span>' : '') + esc(title) +
      (sub ? '<span class="sub">' + esc(sub) + '</span>' : '') + '</div>' + right + '</header>';
  }

  function navHtml() {
    var h = currentHash();
    var items = ADMIN_NAV.map(function (n) {
      var on = n.match.some(function (m) { return h.indexOf(m) === 0; });
      return '<a href="' + n.hash + '"' + (on ? ' class="is-active" aria-current="page"' : '') + '>' + esc(n.label) + '</a>';
    }).join('');
    return '<nav class="app-nav"><div class="app-nav__label">メニュー</div>' + items + '</nav>';
  }

  function flashHtml() {
    if (!state.flash) { return ''; }
    var f = state.flash;
    state.flash = null;
    return '<div class="notice notice--' + esc(f.type) + '" role="status">' +
      (f.title ? '<p class="notice__title">' + esc(f.title) + '</p>' : '') +
      (f.text ? '<p>' + esc(f.text) + '</p>' : '') + '</div>';
  }

  function page(opts) {
    /* opts: {side, title, desc, breadcrumb, body, pre, wide} */
    var side = opts.side || 'none';
    document.body.className = 'side-' + side;
    var hasNav = side === 'admin';
    var head = opts.title ? '<div class="page-head">' +
      (opts.breadcrumb ? '<div class="breadcrumb">' + opts.breadcrumb + '</div>' : '') +
      '<h1 class="page-title">' + esc(opts.title) + '</h1>' +
      (opts.desc ? '<p class="page-desc">' + esc(opts.desc) + '</p>' : '') + '</div>' : '';
    var mainCls = 'app-main' + (hasNav ? ' has-nav' : '') +
      (side === 'shop' ? ' app-main--shop' : (side === 'none' ? ' app-main--center' : ''));
    return headerHtml(side) + (hasNav ? navHtml() : '') +
      '<main class="' + mainCls + '">' + (opts.pre || '') +
      '<div class="app-main__inner">' + head + flashHtml() + opts.body + '</div></main>' +
      (side === 'shop' ? shopFooter() : '') + modalHtml();
  }

  function shopFooter() {
    return '<footer class="shop-footer"><div class="shop-footer__inner">' +
      '<div class="shop-footer__brand">' + ICONS.small('leaf') + 'くらしマルシェ</div>' +
      '<p class="shop-footer__copy">産地から、食卓まで まっすぐに。</p>' +
      '<p class="shop-footer__note">このサイトは研修教材用のサンプルです。架空のお店・商品・生産地で、実際の注文やお支払いはできません。</p>' +
      '</div></footer>';
  }

  /* ========== 入口 ========== */

  function viewPortal() {
    return page({
      side: 'none',
      title: 'どちらの画面に入りますか',
      desc: '産地直送の食品を扱う「くらしマルシェ」のECサイトと、その運営管理システムのサンプルです。',
      body:
        '<div class="portal"><div class="portal__cards">' +
        '<a class="portal-card" href="#/admin/login">' + ICONS.art('admin') +
        '<span class="portal-card__title">運営担当者用（管理画面）</span>' +
        '<span class="portal-card__desc">注文の確認、入金の確認、出荷の確定、商品と在庫の登録、クーポンの設定をする画面です。マニュアルの対象はこちらです。</span>' +
        '<span class="portal-card__enter">管理画面のログインへ</span></a>' +
        '<a class="portal-card portal-card--shop" href="#/shop/">' + ICONS.art('shop') +
        '<span class="portal-card__title">お客様用（購入者）</span>' +
        '<span class="portal-card__desc">商品を探して、カートに入れ、注文するまでの画面です。注文がどこから入ってくるかを見るためのものです。</span>' +
        '<span class="portal-card__enter">お店を見る</span></a>' +
        '</div></div>'
    });
  }

  /* ========== 運営担当者用 ========== */

  function viewLogin() {
    return page({
      side: 'none',
      title: 'ログイン',
      body:
        '<div class="login-wrap"><div class="card"><div class="card__body">' +
        '<div class="login-art">' + ICONS.art('admin') + '</div>' +
        '<h2 class="login-title">運営ログイン</h2>' +
        '<form data-form="login" novalidate>' +
        '<div class="login-field"><label for="login-id">担当者ID</label>' +
        '<input type="text" id="login-id" name="id" autocomplete="off"></div>' +
        '<div class="login-field"><label for="login-pw">パスワード</label>' +
        '<input type="password" id="login-pw" name="pw" autocomplete="off"></div>' +
        '<button type="submit" class="btn btn--primary">ログイン</button>' +
        '<p class="form-help">研修用のサンプルです。どんな値を入れても（空のままでも）ログインできます。</p>' +
        '</form></div></div>' +
        '<p class="login-back"><a href="#/">入口へ戻る</a></p></div>'
    });
  }

  function statCard(icon, label, value, sub, href) {
    return '<a class="stat" href="' + href + '">' +
      '<span class="stat__head">' + ICONS.card(icon) + esc(label) + '</span>' +
      '<span class="stat__value">' + value + '</span>' +
      '<span class="stat__sub">' + sub + '</span></a>';
  }

  function viewDashboard() {
    ensureStaff();
    var today = DB.orders.filter(function (o) { return o.date === DB.todayKey; });
    var todayAmount = today.filter(function (o) { return o.status !== 'キャンセル'; })
      .reduce(function (s, o) { return s + o.total; }, 0);
    var unpaid = DB.orders.filter(function (o) { return o.status === '未入金'; });
    var waiting = DB.orders.filter(function (o) { return o.status === '入金済' || o.status === '出荷準備中'; });
    var low = DB.products.filter(function (p) { return p.publish !== '販売終了' && availOf(p) < p.threshold; });

    function orderRows(list, withStatus) {
      if (!list.length) {
        return '<div class="empty empty--art">' + ICONS.empty('orders') + '<p>該当する注文はありません。</p></div>';
      }
      return '<table class="data"><thead><tr><th>注文番号</th><th>注文日</th><th>購入者名</th><th>支払方法</th>' +
        (withStatus ? '<th>注文状態</th>' : '') + '<th class="num">金額</th><th>お届け希望日</th><th class="col-action"></th></tr></thead><tbody>' +
        sortOrders(list, true).map(function (o) {
          var c = getCustomer(o.customerId);
          return '<tr><td class="nowrap">' + esc(o.id) + '</td><td class="nowrap">' + esc(K.formatDate(o.date)) + '</td>' +
            '<td>' + esc(c ? c.name : o.ship.name) + '</td><td class="nowrap">' + esc(o.payment) + '</td>' +
            (withStatus ? '<td>' + badge(o.status) + '</td>' : '') +
            '<td class="num">' + yen(o.total) + '</td><td class="nowrap">' + esc(K.formatDate(o.deliveryDate)) + '</td>' +
            '<td class="col-action"><a class="btn btn--sm" href="#/admin/order/' + esc(o.id) + '">注文の詳細</a></td></tr>';
        }).join('') + '</tbody></table>';
    }

    var lowRows = low.length ? '<table class="data"><thead><tr><th>商品コード</th><th>商品名</th><th>内容量</th>' +
      '<th class="num">在庫数</th><th class="num">在庫わずかの基準</th><th class="col-action"></th></tr></thead><tbody>' +
      low.map(function (p) {
        return '<tr><td class="nowrap">' + esc(p.code) + '</td><td>' + esc(p.name) + '</td><td>' + esc(p.content) + '</td>' +
          '<td class="num">' + stockCell(p) + '</td><td class="num">' + num(p.threshold) + '</td>' +
          '<td class="col-action"><a class="btn btn--sm" href="#/admin/stock?code=' + esc(p.code) + '">在庫の調整</a></td></tr>';
      }).join('') + '</tbody></table>' :
      '<div class="empty empty--art">' + ICONS.empty('soldout') + '<p>在庫が少ない商品はありません。</p></div>';

    return page({
      side: 'admin',
      title: 'ダッシュボード',
      desc: K.formatDate(DB.todayKey) + ' の状況です。入金待ちと出荷待ちの注文から順に対応してください。',
      body:
        '<div class="stats">' +
        statCard('today', '本日の注文', num(today.length) + '<small>件</small>', '合計 ' + yen(todayAmount), '#/admin/orders?today=1') +
        statCard('payment', '入金待ちの注文', num(unpaid.length) + '<small>件</small>', '銀行振込・コンビニ払い', '#/admin/orders?status=' + encodeURIComponent('未入金')) +
        statCard('shipping', '出荷待ちの注文', num(waiting.length) + '<small>件</small>', 'うち出荷準備中 ' +
          waiting.filter(function (o) { return o.status === '出荷準備中'; }).length + '件', '#/admin/orders?status=' + encodeURIComponent('出荷準備中')) +
        statCard('stock', '在庫が少ない商品', num(low.length) + '<small>点</small>', 'うち在庫切れ ' +
          low.filter(function (p) { return availOf(p) === 0; }).length + '点', '#/admin/products') +
        '</div>' +
        '<div class="card"><div class="card__head"><h2 class="card__title">' + ICONS.card('payment') + '入金待ちの注文</h2>' +
        '<span class="card__count">「入金を確認する」を押すまで、出荷の準備に進みません</span></div>' +
        '<div class="card__body card__body--flush">' + orderRows(unpaid, false) + '</div></div>' +
        '<div class="card"><div class="card__head"><h2 class="card__title">' + ICONS.card('shipping') + '出荷待ちの注文</h2>' +
        '<span class="card__count">「出荷を確定する」が出るのは「出荷準備中」の注文だけです</span></div>' +
        '<div class="card__body card__body--flush">' + orderRows(waiting, true) + '</div></div>' +
        '<div class="card"><div class="card__head"><h2 class="card__title">' + ICONS.card('stock') + '在庫が少ない商品</h2>' +
        '<span class="card__count">在庫数（注文で引き当てた分を引いた数）が、在庫わずかの基準を下回った商品</span></div>' +
        '<div class="card__body card__body--flush">' + lowRows + '</div></div>'
    });
  }

  function sortOrders(list, asc) {
    return list.slice().sort(function (a, b) {
      var ka = a.date + a.time + a.id, kb = b.date + b.time + b.id;
      return asc ? (ka < kb ? -1 : 1) : (ka < kb ? 1 : -1);
    });
  }

  function selectHtml(name, options, value, cls, id, blank) {
    return '<select name="' + name + '"' + (id ? ' id="' + id + '"' : '') + ' class="' + (cls || '') + '">' +
      (blank !== undefined ? '<option value="">' + esc(blank) + '</option>' : '') +
      options.map(function (o) {
        var v = typeof o === 'string' ? o : o.value;
        var l = typeof o === 'string' ? o : o.label;
        return '<option value="' + esc(v) + '"' + (String(v) === String(value) ? ' selected' : '') + '>' + esc(l) + '</option>';
      }).join('') + '</select>';
  }

  function viewOrders(query) {
    ensureStaff();
    /* ダッシュボードのカードから来たときは、その条件で絞り込んだ状態にする */
    if (query.status || query.today) {
      state.orderFilter = emptyOrderFilter();
      if (query.status && K.STATUSES.indexOf(query.status) >= 0) { state.orderFilter.status = query.status; }
      if (query.today) {
        state.orderFilter.from = K.formatDate(DB.todayKey).slice(0, 10);
        state.orderFilter.to = state.orderFilter.from;
      }
      state.orderFilterDraft = JSON.parse(JSON.stringify(state.orderFilter));
      history.replaceState(null, '', '#/admin/orders');
    }
    var f = state.orderFilter, d = state.orderFilterDraft;
    var from = parseInputDate(f.from), to = parseInputDate(f.to);
    var list = DB.orders.filter(function (o) {
      var c = getCustomer(o.customerId);
      if (from && o.date < from) { return false; }
      if (to && o.date > to) { return false; }
      if (f.status && o.status !== f.status) { return false; }
      if (f.payment && o.payment !== f.payment) { return false; }
      if (f.orderNo && o.id.toUpperCase().indexOf(f.orderNo.trim().toUpperCase()) < 0) { return false; }
      if (f.name) {
        var q = f.name.replace(/\s/g, '');
        var nm = (c ? c.name + c.kana : o.ship.name).replace(/\s/g, '');
        if (nm.indexOf(q) < 0) { return false; }
      }
      return true;
    });
    list = sortOrders(list, false);
    var filtered = JSON.stringify(f) !== JSON.stringify(emptyOrderFilter());

    var rows = list.length ? list.map(function (o) {
      var c = getCustomer(o.customerId);
      var hl = state.highlight === o.id ? ' class="is-new"' : '';
      return '<tr' + hl + '><td class="nowrap">' + esc(o.id) + '</td>' +
        '<td class="nowrap">' + esc(K.formatDate(o.date)) + ' <span class="muted">' + esc(o.time) + '</span></td>' +
        '<td>' + esc(c ? c.name : o.ship.name) + '<br><span class="card__count">' + esc(o.customerId) + '</span></td>' +
        '<td class="num">' + itemCount(o) + '</td><td class="num">' + yen(o.total) + '</td>' +
        '<td class="nowrap">' + esc(o.payment) + '</td><td>' + badge(o.status) + '</td>' +
        '<td class="nowrap">' + esc(K.formatDate(o.deliveryDate)) + '</td>' +
        '<td class="col-action"><a class="btn btn--sm" href="#/admin/order/' + esc(o.id) + '">注文の詳細</a></td></tr>';
    }).join('') : '';
    state.highlight = null;

    return page({
      side: 'admin',
      title: '受注一覧',
      desc: '入っている注文（受注）を探します。注文の詳細で、入金の確認と出荷の確定をします。',
      body: termNote() +
        '<div class="card">' +
        '<form class="filter-bar" data-form="order-filter" novalidate>' +
        '<label class="filter-field"><span>期間（開始）</span><input type="text" name="from" class="w-sm" value="' + esc(d.from) + '" inputmode="numeric"><span class="filter-field__hint">年/月/日（例 ' + esc(K.formatDate(DB.todayKey).slice(0, 10)) + '）</span></label>' +
        '<label class="filter-field"><span>期間（終了）</span><input type="text" name="to" class="w-sm" value="' + esc(d.to) + '" inputmode="numeric"><span class="filter-field__hint">年/月/日</span></label>' +
        '<label class="filter-field"><span>注文状態</span>' + selectHtml('status', K.STATUSES, d.status, 'w-sm', '', 'すべて') + '<span class="filter-field__hint">&nbsp;</span></label>' +
        '<label class="filter-field"><span>支払方法</span>' + selectHtml('payment', K.PAYMENTS, d.payment, 'w-sm', '', 'すべて') + '<span class="filter-field__hint">&nbsp;</span></label>' +
        '<label class="filter-field"><span>注文番号</span><input type="text" name="orderNo" class="w-sm" value="' + esc(d.orderNo) + '"><span class="filter-field__hint">一部だけでも探せます</span></label>' +
        '<label class="filter-field"><span>購入者名</span><input type="text" name="name" class="w-sm" value="' + esc(d.name) + '"><span class="filter-field__hint">かなでも探せます</span></label>' +
        '<div class="filter-actions"><button type="submit" class="btn btn--primary">絞り込む</button>' +
        '<button type="button" class="btn" data-action="order-filter-clear">条件を消す</button></div>' +
        '</form>' +
        (state.orderFilterError ? '<div class="filter-error">' + esc(state.orderFilterError) + '</div>' : '') +
        '<div class="card__head card__head--sub"><span class="card__count">' + (filtered ? '絞り込み結果 ' : '全 ') + list.length + '件' +
        '（新しい注文が上）</span><span class="legend">' + K.STATUSES.map(badge).join('') + '</span></div>' +
        '<div class="card__body card__body--flush">' +
        (list.length ? '<table class="data data--dense"><thead><tr><th>注文番号</th><th>注文日</th><th>購入者名</th><th class="num">点数</th><th class="num">金額</th>' +
          '<th>支払方法</th><th>注文状態</th><th>お届け希望日</th><th class="col-action"></th></tr></thead><tbody>' + rows + '</tbody></table>'
          : '<div class="empty empty--art">' + ICONS.empty('search') + '<p>条件に合う注文はありません。「条件を消す」で、すべての注文を出せます。</p></div>') +
        '</div></div>'
    });
  }

  function nextStepNote(o) {
    if (o.status === '未入金') {
      return '<div class="notice notice--warn"><p class="notice__title">次にすること：入金を確かめて「入金を確認する」を押す</p>' +
        '<p>' + esc(o.payment) + 'の注文は「未入金」で入ります。入金を確かめて「入金を確認する」を押すまで、出荷の準備に進まず、「出荷を確定する」も出ません。</p></div>';
    }
    if (o.status === '入金済') {
      return '<div class="notice notice--info"><p class="notice__title">入金済です。出荷準備中になるのを待っています</p>' +
        '<p>入金済の注文は、お届け希望日の7日前（' + esc(K.formatDateJa(prepDateOf(o))) + '）になると自動で「出荷準備中」に進みます。それまでは「出荷を確定する」は出ません。</p></div>';
    }
    if (o.status === '出荷準備中') {
      return '<div class="notice notice--info"><p class="notice__title">次にすること：送り状番号を入れて「出荷を確定する」を押す</p>' +
        '<p>社内でいう「出荷を上げる」操作です。確定すると「出荷済」になり、取り消せません。</p></div>';
    }
    if (o.status === '出荷済') {
      return '<div class="notice notice--ok"><p class="notice__title">出荷済です</p><p>この注文は出荷を確定しています。取り消すことはできません。</p></div>';
    }
    return '<div class="notice notice--muted"><p class="notice__title">キャンセルした注文です</p><p>引き当てていた在庫は戻しています。</p></div>';
  }

  function viewOrder(id) {
    ensureStaff();
    var o = getOrder(id);
    if (!o) { return notFound('注文が見つかりません', '注文番号「' + id + '」の注文はありません。', '#/admin/orders', '受注一覧へ戻る', 'admin'); }
    var c = getCustomer(o.customerId);
    var tracking = state.tracking[o.id] !== undefined ? state.tracking[o.id] : o.tracking;
    var sameName = c ? DB.customers.filter(function (x) { return x.id !== c.id && x.name.split(' ')[0] === c.name.split(' ')[0]; }) : [];

    var lines = o.lines.map(function (l) {
      var p = getProduct(l.code);
      return '<tr><td class="nowrap">' + esc(l.code) + '</td><td>' + esc(p ? p.name : '－') + '</td><td>' + esc(p ? p.content : '') + '</td>' +
        '<td>' + zoneBadge(p ? p.zone : '') + '</td><td class="num">' + yen(p ? p.price : 0) + '</td><td class="num">' + l.qty + '</td>' +
        '<td class="num">' + yen((p ? p.price : 0) * l.qty) + '</td></tr>';
    }).join('');
    var shipBreak = o.shipping.map(function (s) { return s.zone + ' ' + yen(s.fee); }).join('／');

    var trackingField;
    if (o.status === '出荷済') {
      trackingField = '<p class="tracking-fixed">' + (o.tracking ? esc(o.tracking) : '（空のまま出荷を確定しました）') + '</p>';
    } else if (o.status === '出荷準備中') {
      trackingField = '<label class="form-label-top" for="tracking">送り状番号</label>' +
        '<input type="text" id="tracking" class="w-md" data-tracking="' + esc(o.id) + '" value="' + esc(tracking) + '" inputmode="numeric">' +
        '<p class="form-help">配送業者の送り状に書かれた番号を、手で入れます（配送業者のシステムとはつながっていません）。</p>';
    } else {
      trackingField = '<label class="form-label-top" for="tracking">送り状番号</label>' +
        '<input type="text" id="tracking" class="w-md" value="" disabled>' +
        '<p class="form-help">「出荷準備中」になると入れられます。</p>';
    }

    var buttons = '';
    if (o.status === '未入金') { buttons += '<button type="button" class="btn btn--primary" data-action="pay" data-id="' + esc(o.id) + '">入金を確認する</button>'; }
    if (o.status === '出荷準備中') { buttons += '<button type="button" class="btn btn--primary" data-action="ship-ask" data-id="' + esc(o.id) + '">出荷を確定する</button>'; }
    var canCancel = o.status !== '出荷済' && o.status !== 'キャンセル';
    buttons += '<button type="button" class="btn btn--danger" data-action="cancel-ask" data-id="' + esc(o.id) + '"' + (canCancel ? '' : ' disabled') + '>この注文をキャンセルする</button>';
    buttons += '<a class="btn" href="#/admin/orders">戻る</a>';

    var hist = o.history.map(function (h) {
      return '<tr><td class="nowrap">' + esc(K.formatDate(h.date)) + ' ' + esc(h.time) + '</td><td>' + badge(h.status) + '</td>' +
        '<td>' + esc(h.text) + '</td><td class="nowrap">' + esc(h.by) + '</td></tr>';
    }).join('');

    return page({
      side: 'admin',
      title: '注文の詳細',
      breadcrumb: '<a href="#/admin/orders">受注一覧</a> ／ ' + esc(o.id),
      body: termNote() +
        '<div class="status-bar"><span class="status-bar__id">' + esc(o.id) + '</span>' + badge(o.status) +
        '<span class="status-bar__meta">' + esc(o.payment) + '／お届け希望日 ' + esc(K.formatDate(o.deliveryDate)) + '</span></div>' +
        nextStepNote(o) +
        '<div class="grid-2">' +
        '<div class="card"><div class="card__head"><h2 class="card__title">注文（受注）の内容</h2></div>' +
        '<dl class="detail">' +
        '<dt>注文番号</dt><dd>' + esc(o.id) + '</dd>' +
        '<dt>注文日</dt><dd>' + esc(K.formatDate(o.date)) + ' ' + esc(o.time) + '</dd>' +
        '<dt>購入者（お客様）</dt><dd>' + (c ? '<a href="#/admin/customer/' + esc(c.id) + '">' + esc(c.name) + '</a> <span class="card__count">顧客番号 ' + esc(c.id) + '</span>' : esc(o.ship.name)) +
        (sameName.length ? '<br><span class="form-help--warn">同じ名字の購入者がいます（' + sameName.map(function (x) { return esc(x.name) + '／' + esc(x.id); }).join('、') + '）。顧客番号で確かめてください</span>' : '') + '</dd>' +
        '<dt>点数</dt><dd>' + itemCount(o) + '点</dd>' +
        '<dt>金額</dt><dd><strong>' + yen(o.total) + '</strong></dd>' +
        '<dt>支払方法</dt><dd>' + esc(o.payment) + '</dd>' +
        '<dt>注文状態</dt><dd>' + badge(o.status) + '</dd>' +
        '</dl></div>' +
        '<div class="card"><div class="card__head"><h2 class="card__title">お届け先</h2></div>' +
        '<dl class="detail">' +
        '<dt>氏名</dt><dd>' + esc(o.ship.name) + '</dd>' +
        '<dt>郵便番号</dt><dd>' + esc(o.ship.zip) + '</dd>' +
        '<dt>住所</dt><dd>' + esc(o.ship.addr) + '</dd>' +
        '<dt>電話番号</dt><dd>' + esc(o.ship.tel) + '</dd>' +
        '<dt>お届け希望日</dt><dd>' + esc(K.formatDate(o.deliveryDate)) + '</dd>' +
        '<dt>時間帯</dt><dd>' + esc(o.timeSlot) + '</dd>' +
        '</dl></div></div>' +
        '<div class="card"><div class="card__head"><h2 class="card__title">商品</h2>' +
        (o.shipping.length > 1 ? '<span class="card__count card__count--warn">送料区分（温度帯）が' + o.shipping.length + 'つにまたがるため、箱が分かれます</span>' : '') + '</div>' +
        '<div class="card__body card__body--flush"><table class="data"><thead><tr><th>商品コード</th><th>商品名</th><th>内容量</th><th>送料区分（温度帯）</th>' +
        '<th class="num">単価</th><th class="num">個数</th><th class="num">小計</th></tr></thead><tbody>' + lines + '</tbody>' +
        '<tfoot><tr><td colspan="6" class="num">小計</td><td class="num">' + yen(o.subtotal) + '</td></tr>' +
        '<tr><td colspan="6" class="num">送料（' + esc(shipBreak) + '）</td><td class="num">' + yen(o.shippingTotal) + '</td></tr>' +
        (o.discount ? '<tr><td colspan="6" class="num">クーポンの割引額（' + esc(o.couponCode) + '）</td><td class="num">−' + yen(o.discount) + '</td></tr>' : '') +
        '<tr class="is-total"><td colspan="6" class="num">合計</td><td class="num">' + yen(o.total) + '</td></tr></tfoot></table></div></div>' +
        '<div class="card"><div class="card__head"><h2 class="card__title">送り状番号と操作</h2></div><div class="card__body">' +
        '<div class="tracking">' + trackingField + '</div>' +
        '<div class="btn-row">' + buttons + '</div></div></div>' +
        '<div class="card"><div class="card__head"><h2 class="card__title">注文状態の履歴</h2></div>' +
        '<div class="card__body card__body--flush"><table class="data"><thead><tr><th>日時</th><th>注文状態</th><th>内容</th><th>操作した人</th></tr></thead>' +
        '<tbody>' + hist + '</tbody></table></div></div>'
    });
  }

  function modalHtml() {
    var m = state.modal;
    if (!m) { return ''; }
    var o = getOrder(m.id);
    if (!o) { return ''; }
    var body, buttons, title;
    if (m.type === 'ship') {
      var t = (state.tracking[o.id] !== undefined ? state.tracking[o.id] : o.tracking).trim();
      title = '出荷を確定しますか';
      body = '<p>確定すると、注文状態が「出荷済」になります。<strong>あとから取り消すことはできません。</strong></p>' +
        '<dl class="detail detail--modal"><dt>注文番号</dt><dd>' + esc(o.id) + '</dd>' +
        '<dt>お届け先</dt><dd>' + esc(o.ship.name) + '　' + esc(o.ship.addr) + '</dd>' +
        '<dt>送り状番号</dt><dd>' + (t ? esc(t) : '<span class="text-warn">（入っていません）</span>') + '</dd></dl>' +
        (t ? '' : '<div class="notice notice--warn"><p class="notice__title">送り状番号が空のままです</p>' +
          '<p>空のまま出荷を確定してよいですか。あとから送り状番号を入れることはできません。入れる場合は「戻る」を押してください。</p></div>');
      buttons = '<button type="button" class="btn btn--primary" data-action="ship-do" data-id="' + esc(o.id) + '">' +
        (t ? '出荷を確定する' : '空のまま出荷を確定する') + '</button>' +
        '<button type="button" class="btn" data-action="modal-close">戻る</button>';
    } else {
      var n = isActive(o) ? itemCount(o) : 0;
      title = 'この注文をキャンセルしますか';
      body = '<p>注文番号 ' + esc(o.id) + '（' + esc(o.ship.name) + '）をキャンセルします。キャンセルすると元に戻せません。</p>' +
        (n ? '<p>引き当てていた在庫 ' + n + '点 は、商品の在庫数に戻ります。</p>' : '');
      buttons = '<button type="button" class="btn btn--danger-solid" data-action="cancel-do" data-id="' + esc(o.id) + '">この注文をキャンセルする</button>' +
        '<button type="button" class="btn" data-action="modal-close">戻る</button>';
    }
    return '<div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">' +
      '<div class="modal__backdrop" data-action="modal-close"></div>' +
      '<div class="modal__panel"><h2 class="modal__title" id="modal-title">' + esc(title) + '</h2>' + body +
      '<div class="btn-row btn-row--right">' + buttons + '</div></div></div>';
  }

  function viewProducts() {
    ensureStaff();
    var f = state.productFilter, d = state.productFilterDraft;
    var list = DB.products.filter(function (p) {
      if (f.name && p.name.indexOf(f.name.trim()) < 0) { return false; }
      if (f.code && p.code.toUpperCase().indexOf(f.code.trim().toUpperCase()) < 0) { return false; }
      if (f.category && p.category !== f.category) { return false; }
      if (f.publish && p.publish !== f.publish) { return false; }
      return true;
    });
    /* 同じ商品名の商品（内容量違い） */
    var nameCount = {};
    DB.products.forEach(function (p) { nameCount[p.name] = (nameCount[p.name] || 0) + 1; });
    var rows = list.map(function (p) {
      var hl = state.highlight === p.code ? ' class="is-new"' : '';
      return '<tr' + hl + '><td class="nowrap"><strong>' + esc(p.code) + '</strong></td>' +
        '<td>' + esc(p.name) + (nameCount[p.name] > 1 ? ' <span class="badge badge--same">同名あり</span>' : '') + '</td>' +
        '<td>' + esc(p.content) + '</td><td class="nowrap">' + esc(p.category) + '</td><td>' + zoneBadge(p.zone) + '</td>' +
        '<td class="num">' + yen(p.price) + '</td><td class="num">' + stockCell(p) + '</td><td>' + publishBadge(p.publish) + '</td>' +
        '<td class="col-action"><a class="btn btn--sm" href="#/admin/product/' + esc(p.code) + '">商品の編集</a></td></tr>';
    }).join('');
    state.highlight = null;
    return page({
      side: 'admin',
      title: '商品一覧',
      desc: '登録されている商品を探します。新しい商品の登録もここから行います。',
      body:
        '<div class="notice notice--muted"><p>「在庫数」は、注文で引き当てた分を引いた数（いま売れる数）です。倉庫にある実際の数は、出荷を確定するまで減りません。実際の数と引き当て数は「<a href="#/admin/stock">在庫の調整</a>」で確かめられます。</p></div>' +
        '<div class="card">' +
        '<form class="filter-bar" data-form="product-filter" novalidate>' +
        '<label class="filter-field"><span>商品名</span><input type="text" name="name" class="w-md" value="' + esc(d.name) + '"></label>' +
        '<label class="filter-field"><span>商品コード</span><input type="text" name="code" class="w-sm" value="' + esc(d.code) + '"></label>' +
        '<label class="filter-field"><span>カテゴリ</span>' + selectHtml('category', K.CATEGORIES, d.category, 'w-sm', '', 'すべて') + '</label>' +
        '<label class="filter-field"><span>公開状態</span>' + selectHtml('publish', K.PUBLISH, d.publish, 'w-sm', '', 'すべて') + '</label>' +
        '<div class="filter-actions"><button type="submit" class="btn btn--primary">検索する</button>' +
        '<button type="button" class="btn" data-action="product-filter-clear">条件を消す</button></div>' +
        '<div class="filter-actions filter-actions--end"><a class="btn btn--secondary" href="#/admin/product/new">新しい商品を登録する</a></div>' +
        '</form>' +
        '<div class="card__head card__head--sub"><span class="card__count">' + list.length + '件</span>' +
        '<span class="card__count">同じ商品名で内容量の違う商品があります。商品コードで見分けてください</span></div>' +
        '<div class="card__body card__body--flush">' +
        (list.length ? '<table class="data"><thead><tr><th>商品コード</th><th>商品名</th><th>内容量</th><th>カテゴリ</th><th>送料区分（温度帯）</th>' +
          '<th class="num">販売価格</th><th class="num">在庫数</th><th>公開状態</th><th class="col-action"></th></tr></thead><tbody>' + rows + '</tbody></table>'
          : '<div class="empty empty--art">' + ICONS.empty('search') + '<p>条件に合う商品はありません。</p></div>') +
        '</div></div>'
    });
  }

  function productFormFrom(p) {
    if (!p) {
      return { isNew: true, name: '', code: '', category: '', price: '', zone: '', origin: '', content: '', bestBy: '', desc: '', publish: '', errors: {} };
    }
    return { isNew: false, name: p.name, code: p.code, category: p.category, price: String(p.price), zone: p.zone, origin: p.origin,
      content: p.content, bestBy: p.bestBy, desc: p.desc, publish: p.publish, errors: {} };
  }

  function formRow(label, req, control, err, help, forId) {
    return '<div class="form-row' + (err ? ' has-error' : '') + '">' +
      '<label class="form-label"' + (forId ? ' for="' + forId + '"' : '') + '>' + esc(label) + (req ? '<span class="req">必須</span>' : '') + '</label>' +
      '<div>' + control + (help ? '<p class="form-help">' + help + '</p>' : '') +
      (err ? '<p class="form-error">' + esc(err) + '</p>' : '') + '</div></div>';
  }

  function radioList(name, options, value) {
    return '<div class="radio-list">' + options.map(function (o) {
      var on = o === value;
      return '<label class="radio-item' + (on ? ' is-checked' : '') + '"><input type="radio" name="' + name + '" value="' + esc(o) + '"' +
        (on ? ' checked' : '') + '>' + esc(o) + '</label>';
    }).join('') + '</div>';
  }

  function viewProductForm(code) {
    ensureStaff();
    var p = code ? getProduct(code) : null;
    if (code && !p) { return notFound('商品が見つかりません', '商品コード「' + code + '」の商品はありません。', '#/admin/products', '商品一覧へ戻る', 'admin'); }
    var key = code || '__new__';
    if (!state.productForm || state.productForm.key !== key) {
      state.productForm = productFormFrom(p);
      state.productForm.key = key;
    }
    var f = state.productForm, e = f.errors;
    var hasErr = Object.keys(e).length > 0;
    var imgBlock = p ? photo(IMG.product(p.code), '', 'photo--admin') : '<div class="photo photo--admin is-missing"><div class="photo__fallback">' + ICONS.art('photo') + '</div></div>';
    return page({
      side: 'admin',
      title: code ? '商品の編集' : '商品の登録',
      breadcrumb: '<a href="#/admin/products">商品一覧</a> ／ ' + (code ? esc(code) : '新しい商品'),
      desc: code ? '登録済みの商品を直します。商品コードは変えられません。' : '新しい商品を1件登録します。',
      body:
        (hasErr ? '<div class="notice notice--error"><p class="notice__title">入力に足りないところがあります</p><p>赤く出ている項目を直してから、もう一度「保存する」を押してください。</p></div>' : '') +
        '<form class="card" data-form="product" novalidate><div class="card__body">' +
        formRow('商品名', true, '<input type="text" id="pf-name" name="name" class="w-full" value="' + esc(f.name) + '">', e.name,
          '同じ商品名で内容量が違う商品を作るときは、内容量の欄で見分けがつくようにします。', 'pf-name') +
        formRow('商品コード', true, f.isNew
          ? '<input type="text" id="pf-code" name="code" class="w-sm" value="' + esc(f.code) + '">'
          : '<input type="text" id="pf-code" name="code" class="w-sm is-readonly" value="' + esc(f.code) + '" readonly>',
          e.code, f.isNew ? 'KM-0001 の形式。登録したあとは変えられません。' : '登録したあとは変えられません（読み取り専用）。', 'pf-code') +
        formRow('カテゴリ', true, selectHtml('category', K.CATEGORIES, f.category, 'w-sm', 'pf-cat', '選んでください'), e.category, '', 'pf-cat') +
        formRow('販売価格', true, '<span class="input-unit"><input type="text" id="pf-price" name="price" class="w-sm" value="' + esc(f.price) + '" inputmode="numeric"><span>円（税込）</span></span>', e.price, '', 'pf-price') +
        formRow('送料区分（温度帯）', true, radioList('zone', K.ZONES, f.zone), e.zone,
          '送料：' + K.ZONES.map(function (z) { return z + ' ' + yen(K.SHIPPING_FEE[z]); }).join('／') + '。区分の違う商品を一緒に買うと、区分ごとに1回ずつかかります。') +
        formRow('産地', false, '<input type="text" id="pf-origin" name="origin" class="w-md" value="' + esc(f.origin) + '">', '', '', 'pf-origin') +
        formRow('内容量', false, '<input type="text" id="pf-content" name="content" class="w-md" value="' + esc(f.content) + '">', '', '例：500g、1kg、1L × 2本', 'pf-content') +
        formRow('賞味期限の目安', false, '<input type="text" id="pf-best" name="bestBy" class="w-md" value="' + esc(f.bestBy) + '">', '', '例：到着後5日、製造から1年', 'pf-best') +
        formRow('商品説明', false, '<textarea id="pf-desc" name="desc" class="w-full" rows="3">' + esc(f.desc) + '</textarea>', '', '', 'pf-desc') +
        formRow('商品画像', false, '<div class="image-field">' + imgBlock +
          '<div><p class="image-field__none">' + (p && K.PHOTOS ? '登録済みの画像（' + esc(IMG.product(p.code)) + '）' : '画像は登録されていません') + '</p><input type="file" disabled aria-label="商品画像のファイル">' +
          '<p class="form-help">このサンプルでは画像を登録できません。お客様画面の写真は images フォルダーに置いたものを出しています。</p></div></div>') +
        formRow('公開状態', true, radioList('publish', K.PUBLISH, f.publish), e.publish,
          '「非公開」にするとお客様画面に出なくなります。すでに入っている注文はそのまま残ります。') +
        '<div class="btn-row"><button type="submit" class="btn btn--primary">保存する</button>' +
        '<a class="btn" href="#/admin/products" data-action="product-back">戻る</a></div>' +
        '</div></form>'
    });
  }

  function viewStock(query) {
    ensureStaff();
    if (!state.stockForm || (query.code && state.stockForm.code !== query.code)) {
      var p0 = query.code ? getProduct(query.code) : null;
      state.stockForm = { code: p0 ? p0.code : '', after: '', threshold: p0 ? String(p0.threshold) : '', reason: '', errors: {} };
      if (query.code) { history.replaceState(null, '', '#/admin/stock'); }
    }
    var f = state.stockForm, e = f.errors;
    var p = getProduct(f.code);
    var opts = DB.products.map(function (x) { return { value: x.code, label: x.code + '　' + x.name + '（' + x.content + '）' }; });
    var nowBox = p ?
      '<div class="stock-now">' +
      '<div class="stock-now__item"><span>現在の在庫数</span><strong>' + num(p.stock) + '</strong><em>倉庫にある実際の数</em></div>' +
      '<div class="stock-now__op">−</div>' +
      '<div class="stock-now__item"><span>引き当て数</span><strong>' + num(reservedOf(p.code)) + '</strong><em>出荷前の注文に入っている数</em></div>' +
      '<div class="stock-now__op">＝</div>' +
      '<div class="stock-now__item is-main"><span>商品一覧の在庫数</span><strong>' + num(availOf(p)) + '</strong><em>いま売れる数</em></div>' +
      '<div class="stock-now__item is-sub"><span>在庫わずかの基準</span><strong>' + num(p.threshold) + '</strong><em>これを下回ると「在庫わずか」</em></div>' +
      '</div>' : '<p class="form-help">商品コードを選ぶと、現在の在庫数と引き当て数が出ます。</p>';

    var logs = DB.stockLogs.slice().sort(function (a, b) {
      var ka = a.date + a.time + K.pad5(a.id), kb = b.date + b.time + K.pad5(b.id);
      return ka < kb ? 1 : -1;
    });
    var logRows = logs.map(function (l) {
      var lp = getProduct(l.code);
      var hl = state.highlight === 'log-' + l.id ? ' class="is-new"' : '';
      return '<tr' + hl + '><td class="nowrap">' + esc(K.formatDate(l.date)) + ' ' + esc(l.time) + '</td><td class="nowrap">' + esc(l.code) + '</td>' +
        '<td>' + esc(productLabel(lp)) + '</td><td class="num">' + num(l.before) + '</td><td class="num">' + num(l.after) + '</td>' +
        '<td class="num">' + (l.after - l.before >= 0 ? '+' : '−') + num(Math.abs(l.after - l.before)) + '</td>' +
        '<td class="nowrap">' + esc(l.reason) + '</td><td>' + esc(l.note || '') + '</td><td class="nowrap">' + esc(staffName(l.staffId)) + '</td></tr>';
    }).join('');
    state.highlight = null;

    return page({
      side: 'admin',
      title: '在庫の調整',
      desc: '入荷や棚卸しのときに、商品の在庫数を直します。',
      body:
        '<div class="grid-2 grid-2--stock">' +
        '<form class="card" data-form="stock" novalidate><div class="card__head"><h2 class="card__title">在庫を直す</h2></div><div class="card__body">' +
        formRow('商品コード', true, selectHtml('code', opts, f.code, 'w-full', 'st-code', '選んでください'), e.code, '', 'st-code') +
        formRow('調整後の在庫数', true, '<span class="input-unit"><input type="text" id="st-after" name="after" class="w-sm" value="' + esc(f.after) + '" inputmode="numeric"><span>個</span></span>', e.after,
          '倉庫にある実際の数を入れます。出荷前の注文の分（引き当て数）も含めた数です。', 'st-after') +
        formRow('在庫わずかの基準', false, '<span class="input-unit"><input type="text" id="st-th" name="threshold" class="w-sm" value="' + esc(f.threshold) + '" inputmode="numeric"><span>個</span></span>', e.threshold,
          '既定は10です。', 'st-th') +
        formRow('理由', true, selectHtml('reason', K.STOCK_REASONS, f.reason, 'w-md', 'st-reason', '選んでください'), e.reason, '', 'st-reason') +
        '<div class="btn-row"><button type="submit" class="btn btn--primary">在庫を更新する</button></div>' +
        '</div></form>' +
        '<div class="card"><div class="card__head"><h2 class="card__title">' + (p ? esc(p.code) + '　' + esc(productLabel(p)) : '現在の在庫') + '</h2></div>' +
        '<div class="card__body">' + nowBox + '</div></div>' +
        '</div>' +
        '<div class="card"><div class="card__head"><h2 class="card__title">直近の調整の履歴</h2><span class="card__count">' + logs.length + '件</span></div>' +
        '<div class="card__body card__body--flush"><table class="data"><thead><tr><th>日時</th><th>商品コード</th><th>商品名</th>' +
        '<th class="num">調整前</th><th class="num">調整後</th><th class="num">増減</th><th>理由</th><th>メモ</th><th>担当者</th></tr></thead>' +
        '<tbody>' + logRows + '</tbody></table></div></div>'
    });
  }

  function viewCustomers() {
    ensureStaff();
    var f = state.customerFilter, d = state.customerFilterDraft;
    var list = DB.customers.filter(function (c) {
      if (f.name) {
        var q = f.name.replace(/\s/g, '');
        if ((c.name + c.kana).replace(/\s/g, '').indexOf(q) < 0) { return false; }
      }
      if (f.mail && c.mail.toLowerCase().indexOf(f.mail.trim().toLowerCase()) < 0) { return false; }
      if (f.id && c.id.toUpperCase().indexOf(f.id.trim().toUpperCase()) < 0) { return false; }
      return true;
    });
    var surname = {};
    list.forEach(function (c) { var s = c.name.split(' ')[0]; surname[s] = (surname[s] || 0) + 1; });
    var dupes = Object.keys(surname).filter(function (s) { return surname[s] > 1; });
    var rows = list.map(function (c) {
      var os = DB.orders.filter(function (o) { return o.customerId === c.id; });
      var last = os.reduce(function (m, o) { return o.date > m ? o.date : m; }, '');
      var dup = dupes.indexOf(c.name.split(' ')[0]) >= 0;
      return '<tr><td class="nowrap"><strong>' + esc(c.id) + '</strong></td><td>' + esc(c.name) + (dup ? ' <span class="badge badge--same">同姓あり</span>' : '') + '</td>' +
        '<td>' + esc(c.kana) + '</td><td>' + esc(c.mail) + '</td><td class="num">' + os.length + '回</td>' +
        '<td class="nowrap">' + (last ? esc(K.formatDate(last)) : '－') + '</td>' +
        '<td class="col-action"><a class="btn btn--sm" href="#/admin/customer/' + esc(c.id) + '">顧客の詳細</a></td></tr>';
    }).join('');
    return page({
      side: 'admin',
      title: '顧客一覧',
      desc: '購入者（お客様）を探します。',
      body:
        (dupes.length ? '<div class="notice notice--warn"><p class="notice__title">同じ名字の購入者がいます（' + dupes.map(esc).join('、') + '）</p>' +
          '<p>氏名だけでは絞りきれません。顧客番号で確かめてください。</p></div>' : '') +
        '<div class="card"><form class="filter-bar" data-form="customer-filter" novalidate>' +
        '<label class="filter-field"><span>購入者名</span><input type="text" name="name" class="w-md" value="' + esc(d.name) + '"><span class="filter-field__hint">かなでも探せます</span></label>' +
        '<label class="filter-field"><span>メールアドレス</span><input type="text" name="mail" class="w-md" value="' + esc(d.mail) + '"><span class="filter-field__hint">&nbsp;</span></label>' +
        '<label class="filter-field"><span>顧客番号</span><input type="text" name="id" class="w-sm" value="' + esc(d.id) + '"><span class="filter-field__hint">C-10001 の形式</span></label>' +
        '<div class="filter-actions"><button type="submit" class="btn btn--primary">検索する</button>' +
        '<button type="button" class="btn" data-action="customer-filter-clear">条件を消す</button></div></form>' +
        '<div class="card__head card__head--sub"><span class="card__count">' + list.length + '名</span></div>' +
        '<div class="card__body card__body--flush">' +
        (list.length ? '<table class="data"><thead><tr><th>顧客番号</th><th>氏名</th><th>かな</th><th>メールアドレス</th><th class="num">注文回数</th><th>最終注文日</th><th class="col-action"></th></tr></thead><tbody>' +
          rows + '</tbody></table>' : '<div class="empty empty--art">' + ICONS.empty('search') + '<p>条件に合う購入者はいません。</p></div>') +
        '</div></div>'
    });
  }

  function viewCustomer(id) {
    ensureStaff();
    var c = getCustomer(id);
    if (!c) { return notFound('購入者が見つかりません', '顧客番号「' + id + '」の購入者はいません。', '#/admin/customers', '顧客一覧へ戻る', 'admin'); }
    var same = DB.customers.filter(function (x) { return x.id !== c.id && x.name.split(' ')[0] === c.name.split(' ')[0]; });
    var os = sortOrders(DB.orders.filter(function (o) { return o.customerId === c.id; }), false);
    var rows = os.map(function (o) {
      return '<tr><td class="nowrap">' + esc(o.id) + '</td><td class="nowrap">' + esc(K.formatDate(o.date)) + '</td>' +
        '<td class="num">' + itemCount(o) + '</td><td class="num">' + yen(o.total) + '</td><td>' + badge(o.status) + '</td>' +
        '<td class="col-action"><a class="btn btn--sm" href="#/admin/order/' + esc(o.id) + '">注文の詳細</a></td></tr>';
    }).join('');
    return page({
      side: 'admin',
      title: '顧客の詳細',
      breadcrumb: '<a href="#/admin/customers">顧客一覧</a> ／ ' + esc(c.id),
      body:
        (same.length ? '<div class="notice notice--warn"><p class="notice__title">同じ名字の購入者がいます</p><p>' +
          same.map(function (x) { return '<a href="#/admin/customer/' + esc(x.id) + '">' + esc(x.name) + '（' + esc(x.id) + '）</a>'; }).join('、') +
          '。氏名だけで決めず、顧客番号で確かめてください。</p></div>' : '') +
        '<div class="grid-2">' +
        '<div class="card"><div class="card__head"><h2 class="card__title">基本情報</h2></div><dl class="detail">' +
        '<dt>顧客番号</dt><dd><strong>' + esc(c.id) + '</strong></dd><dt>氏名</dt><dd>' + esc(c.name) + '</dd>' +
        '<dt>かな</dt><dd>' + esc(c.kana) + '</dd><dt>メールアドレス</dt><dd>' + esc(c.mail) + '</dd>' +
        '<dt>電話番号</dt><dd>' + esc(c.tel) + '</dd></dl></div>' +
        '<div class="card"><div class="card__head"><h2 class="card__title">お届け先</h2></div><dl class="detail">' +
        '<dt>氏名</dt><dd>' + esc(c.name) + '</dd><dt>郵便番号</dt><dd>' + esc(c.zip) + '</dd><dt>住所</dt><dd>' + esc(c.addr) + '</dd>' +
        '</dl></div></div>' +
        '<div class="card"><div class="card__head"><h2 class="card__title">注文履歴</h2><span class="card__count">' + os.length + '件</span></div>' +
        '<div class="card__body card__body--flush">' + (os.length ?
          '<table class="data"><thead><tr><th>注文番号</th><th>注文日</th><th class="num">点数</th><th class="num">金額</th><th>注文状態</th><th class="col-action"></th></tr></thead><tbody>' + rows + '</tbody></table>'
          : '<div class="empty empty--art">' + ICONS.empty('orders') + '<p>まだ注文はありません。</p></div>') + '</div></div>' +
        '<div class="btn-row btn-row--plain"><a class="btn" href="#/admin/customers">戻る</a></div>'
    });
  }

  function viewCoupons() {
    ensureStaff();
    if (!state.couponForm) {
      state.couponForm = { code: '', type: '', value: '', start: '', end: '', min: '', issued: '', errors: {} };
    }
    var f = state.couponForm, e = f.errors;
    var rows = DB.coupons.map(function (c) {
      var st = couponState(c);
      var cls = { '利用中': 'open', '期限切れ': 'ended', '開始前': 'plain', '停止中': 'hidden' }[st];
      var canStop = st === '利用中' || st === '開始前';
      var hl = state.highlight === c.code ? ' class="is-new"' : '';
      return '<tr' + hl + '><td class="nowrap"><strong>' + esc(c.code) + '</strong></td><td>' + esc(couponText(c)) + '</td>' +
        '<td class="nowrap">' + esc(K.formatDate(c.start)) + ' 〜 ' + esc(K.formatDate(c.end)) + '</td>' +
        '<td class="num">' + (c.min ? yen(c.min) + '以上' : 'なし') + '</td>' +
        '<td class="num">' + num(c.used) + ' ／ ' + (c.issued ? num(c.issued) : '上限なし') + '</td>' +
        '<td><span class="badge badge--' + cls + '">' + esc(st) + '</span></td>' +
        '<td class="col-action"><button type="button" class="btn btn--sm btn--danger" data-action="coupon-stop" data-code="' + esc(c.code) + '"' + (canStop ? '' : ' disabled') + '>停止する</button></td></tr>';
    }).join('');
    state.highlight = null;
    return page({
      side: 'admin',
      title: 'クーポンの設定',
      desc: '割引クーポンを登録します。クーポンは1回の注文に1枚だけ使えます。利用終了日を過ぎたクーポンは使えません。',
      body:
        '<form class="card" data-form="coupon" novalidate><div class="card__head"><h2 class="card__title">クーポンを登録する</h2></div><div class="card__body">' +
        formRow('クーポンコード', true, '<input type="text" id="cp-code" name="code" class="w-md" value="' + esc(f.code) + '">', e.code, '半角英数字。お客様がカートで入れる文字です。', 'cp-code') +
        formRow('割引の種類', true, radioList('type', ['定額', '定率'], f.type), e.type, '定額は「◯円引き」、定率は「◯%引き」です。') +
        formRow('割引額または割引率', true, '<span class="input-unit"><input type="text" id="cp-value" name="value" class="w-sm" value="' + esc(f.value) + '" inputmode="numeric"><span>' +
          (f.type === '定率' ? '%' : (f.type === '定額' ? '円' : '円 または %')) + '</span></span>', e.value, '', 'cp-value') +
        formRow('利用開始日', true, '<input type="date" id="cp-start" name="start" class="w-sm" value="' + esc(f.start) + '">', e.start, '', 'cp-start') +
        formRow('利用終了日', true, '<input type="date" id="cp-end" name="end" class="w-sm" value="' + esc(f.end) + '">', e.end, '', 'cp-end') +
        formRow('最低購入金額', false, '<span class="input-unit"><input type="text" id="cp-min" name="min" class="w-sm" value="' + esc(f.min) + '" inputmode="numeric"><span>円以上</span></span>', e.min, '空のときは条件なし。', 'cp-min') +
        formRow('発行枚数', false, '<span class="input-unit"><input type="text" id="cp-issued" name="issued" class="w-sm" value="' + esc(f.issued) + '" inputmode="numeric"><span>枚</span></span>', e.issued, '空のときは上限なし。', 'cp-issued') +
        '<div class="btn-row"><button type="submit" class="btn btn--primary">クーポンを登録する</button></div>' +
        '</div></form>' +
        '<div class="card"><div class="card__head"><h2 class="card__title">登録済みのクーポン</h2><span class="card__count">' + DB.coupons.length + '件</span></div>' +
        '<div class="card__body card__body--flush"><table class="data"><thead><tr><th>クーポンコード</th><th>割引の内容</th><th>期間</th>' +
        '<th class="num">最低購入金額</th><th class="num">使われた回数 ／ 発行枚数</th><th>状態</th><th class="col-action"></th></tr></thead><tbody>' + rows + '</tbody></table></div></div>'
    });
  }

  function notFound(title, text, back, backLabel, side) {
    return page({
      side: side || 'none',
      title: title,
      body: '<div class="card"><div class="card__body"><div class="empty empty--art">' + ICONS.empty('search') +
        '<p>' + esc(text) + '</p></div><div class="btn-row btn-row--plain"><a class="btn" href="' + back + '">' + esc(backLabel) + '</a></div></div></div>'
    });
  }

  /* ========== お客様用 ========== */

  function shopProducts() {
    return DB.products.filter(function (p) { return p.publish === '公開'; });
  }

  function productCard(p) {
    var a = availOf(p);
    return '<a class="pcard' + (a === 0 ? ' is-soldout' : '') + '" href="#/shop/product/' + esc(p.code) + '">' +
      photo(IMG.product(p.code), p.name, 'photo--square') +
      (a === 0 ? '<span class="pcard__soldout">在庫切れ</span>' : '') +
      '<span class="pcard__body"><span class="pcard__cat">' + esc(p.category) + '</span>' +
      '<span class="pcard__name">' + esc(p.name) + '</span>' +
      '<span class="pcard__content">' + esc(p.content) + '</span>' +
      '<span class="pcard__foot"><span class="pcard__price">' + yen(p.price) + '<small>（税込）</small></span>' + zoneBadge(p.zone) + '</span>' +
      '<span class="pcard__more">商品を見る</span></span></a>';
  }

  function viewShop() {
    var f = state.shopFilter, d = state.shopFilterDraft;
    var list = shopProducts().filter(function (p) {
      if (f.category && p.category !== f.category) { return false; }
      if (f.keyword) {
        var q = f.keyword.trim();
        if ((p.name + p.content + p.desc + p.origin + p.category).indexOf(q) < 0) { return false; }
      }
      return true;
    });
    var hero = '<section class="hero" aria-label="くらしマルシェ">' +
      '<div class="hero__slides">' + IMG.hero.map(function (src, i) {
        return '<div class="hero__slide hero__slide--' + (i + 1) + '">' + photo(src, '', 'photo--hero') + '</div>';
      }).join('') + '</div>' +
      '<div class="hero__copy"><p class="hero__en">FROM THE FIELD TO YOUR TABLE</p>' +
      '<p class="hero__title">産地から、食卓まで<br>まっすぐに。</p>' +
      '<p class="hero__lead">生産者のもとから、とれたての食材を直接お届けします。</p></div></section>' +
      '<section class="concept"><p class="section-en">CONCEPT</p>' +
      '<p class="concept__title">つくる人の顔が見える、毎日の食卓を。</p>' +
      '<p class="concept__text">くらしマルシェは、小さな畑や蔵から届く食品を扱うお店です。<br>収穫や仕込みの時期にあわせて、いちばんおいしいときにお送りします。</p></section>' +
      '<section class="cats"><p class="section-en">CATEGORY</p><div class="cats__grid">' +
      K.CATEGORIES.map(function (c) {
        return '<button type="button" class="cat' + (f.category === c ? ' is-active' : '') + '" data-action="shop-cat" data-cat="' + esc(c) + '">' +
          photo(IMG.category[c], '', 'photo--cat') + '<span class="cat__label">' + esc(c) + '</span></button>';
      }).join('') + '</div></section>';

    var after = '<section class="story"><p class="section-en">OUR STORY</p>' +
      '<div class="story__grid">' +
      '<div class="story__item">' + photo(IMG.story[0], '', 'photo--story') + '<p class="story__title">畑から、その日のうちに</p><p>朝に収穫したものを、生産者がそのまま箱詰めします。</p></div>' +
      '<div class="story__item">' + photo(IMG.story[1], '', 'photo--story') + '<p class="story__title">温度帯ごとに、ていねいに</p><p>常温・冷蔵・冷凍の3つに分けて、それぞれに合った便でお送りします。</p></div>' +
      '<div class="story__item">' + photo(IMG.story[2], '', 'photo--story') + '<p class="story__title">食卓で、もう一度おいしく</p><p>届いた食材をいちばんおいしく食べられる時期を、商品ごとにお知らせします。</p></div>' +
      '</div></section>' +
      '<section class="ship-guide"><p class="section-en">SHIPPING</p><p class="ship-guide__title">送料について</p>' +
      '<div class="ship-guide__grid">' + K.ZONES.map(function (z) {
        return '<div class="ship-guide__item">' + ICONS.small(z === '冷凍' ? 'snow' : (z === '冷蔵' ? 'box' : 'truck')) +
          '<span class="ship-guide__zone">' + esc(z) + '</span><span class="ship-guide__fee">' + yen(K.SHIPPING_FEE[z]) + '</span></div>';
      }).join('') + '</div>' +
      '<p class="ship-guide__note">送料区分の違う商品を一緒にご注文いただくと、箱が分かれるため、送料は区分ごとに1回ずつかかります。</p></section>';

    return page({
      side: 'shop',
      pre: hero,
      title: '商品を探す',
      body:
        '<form class="shop-search" data-form="shop-search" novalidate>' +
        '<label class="shop-search__field"><span>キーワード</span><input type="text" name="keyword" value="' + esc(d.keyword) + '"></label>' +
        '<label class="shop-search__field"><span>カテゴリ</span>' + selectHtml('category', K.CATEGORIES, d.category, '', '', 'すべて') + '</label>' +
        '<button type="submit" class="btn btn--primary">' + ICONS.small('search') + '探す</button></form>' +
        '<p class="shop-count">' + (f.keyword || f.category ? '「' + esc([f.keyword, f.category].filter(Boolean).join('・')) + '」の商品 ' : 'すべての商品 ') + list.length + '点' +
        (f.keyword || f.category ? '　<button type="button" class="linkish" data-action="shop-clear">すべての商品を見る</button>' : '') + '</p>' +
        (list.length ? '<div class="pgrid">' + list.map(productCard).join('') + '</div>'
          : '<div class="empty empty--art">' + ICONS.empty('search') + '<p>条件に合う商品が見つかりませんでした。</p></div>') + after
    });
  }

  function viewShopProduct(code) {
    var p = getProduct(code);
    if (!p || p.publish !== '公開') {
      return notFound('商品が見つかりません', 'この商品は、いまはお取り扱いしていません。', '#/shop/', '商品を探すへ戻る', 'shop');
    }
    var a = availOf(p);
    var qty = state.detailQty[p.code] || '1';
    var siblings = shopProducts().filter(function (x) { return x.name === p.name && x.code !== p.code; });
    var err = state.detailError && state.detailError.code === p.code ? state.detailError.text : '';
    state.detailError = null;
    return page({
      side: 'shop',
      title: '商品の詳細',
      breadcrumb: '<a href="#/shop/">商品を探す</a> ／ ' + esc(p.category) + ' ／ ' + esc(p.name),
      body:
        '<div class="pdetail">' +
        '<div class="pdetail__photo">' + photo(IMG.product(p.code), p.name, 'photo--square photo--large') + '</div>' +
        '<div class="pdetail__info">' +
        '<p class="pdetail__cat">' + esc(p.category) + '</p>' +
        '<h2 class="pdetail__name">' + esc(p.name) + '</h2>' +
        '<p class="pdetail__content">' + esc(p.content) + '</p>' +
        '<p class="pdetail__price">' + yen(p.price) + '<small>（税込）</small></p>' +
        (siblings.length ? '<p class="pdetail__sib">ほかの内容量：' + siblings.map(function (s) {
          return '<a href="#/shop/product/' + esc(s.code) + '">' + esc(s.content) + '（' + yen(s.price) + '）</a>';
        }).join('、') + '</p>' : '') +
        '<dl class="pdetail__spec"><dt>産地</dt><dd>' + esc(p.origin || '－') + '</dd>' +
        '<dt>内容量</dt><dd>' + esc(p.content || '－') + '</dd>' +
        '<dt>送料区分</dt><dd>' + zoneBadge(p.zone) + ' 送料 ' + yen(K.SHIPPING_FEE[p.zone]) + '（区分ごとに1回）</dd></dl>' +
        '<p class="pdetail__desc">' + esc(p.desc) + '</p>' +
        (a === 0 ?
          '<div class="soldout-box">' + ICONS.empty('soldout') + '<p><strong>在庫切れ</strong><br>入荷までお待ちください。カートには入れられません。</p></div>' :
          '<form class="pdetail__buy" data-form="add-cart" data-code="' + esc(p.code) + '" novalidate>' +
          '<label class="qty"><span>個数</span><input type="number" name="qty" min="1" max="' + Math.min(a, 20) + '" value="' + esc(qty) + '" data-qty="' + esc(p.code) + '"></label>' +
          '<button type="submit" class="btn btn--primary btn--lg">' + ICONS.small('cart') + 'カートに入れる</button>' +
          (a < p.threshold ? '<p class="pdetail__low">残りわずかです（あと' + a + '点）</p>' : '') +
          (err ? '<p class="form-error">' + esc(err) + '</p>' : '') + '</form>') +
        '</div></div>' +
        '<p class="back-link"><a href="#/shop/">商品を探すへ戻る</a></p>'
    });
  }

  function cartTotals() {
    var c = state.couponApplied ? getCoupon(state.couponApplied) : null;
    return K.calcTotals(state.cart, c, DB.products);
  }

  /* クーポンが使えるか。使えなければ理由を返す */
  function couponProblem(c, subtotal) {
    if (!c) { return 'このクーポンコードは見つかりません。'; }
    var st = couponState(c);
    if (st === '期限切れ') { return 'このクーポンは利用終了日（' + K.formatDate(c.end) + '）を過ぎているため使えません。'; }
    if (st === '開始前') { return 'このクーポンは ' + K.formatDate(c.start) + ' から使えます。'; }
    if (st === '停止中') { return 'このクーポンはいま使えません。'; }
    if (c.issued && c.used >= c.issued) { return 'このクーポンは発行枚数に達したため使えません。'; }
    if (c.min && subtotal < c.min) { return 'このクーポンは小計 ' + yen(c.min) + ' 以上で使えます（いまの小計 ' + yen(subtotal) + '）。'; }
    return '';
  }

  function recheckCoupon() {
    if (!state.couponApplied) { return; }
    var t = K.calcTotals(state.cart, null, DB.products);
    var prob = couponProblem(getCoupon(state.couponApplied), t.subtotal);
    if (prob) {
      state.couponApplied = null;
      state.couponMessage = { type: 'error', text: prob };
    }
  }

  function viewCart() {
    var t = cartTotals();
    var rows = state.cart.map(function (l) {
      var p = getProduct(l.code);
      var a = availOf(p);
      return '<tr><td class="cart-photo">' + photo(IMG.product(p.code), '', 'photo--thumb') + '</td>' +
        '<td><a href="#/shop/product/' + esc(p.code) + '" class="cart-name">' + esc(p.name) + '</a><br><span class="card__count">' + esc(p.content) + '／' + esc(p.code) + '</span></td>' +
        '<td>' + zoneBadge(p.zone) + '</td><td class="num">' + yen(p.price) + '</td>' +
        '<td class="num"><label class="sr-only" for="q-' + esc(p.code) + '">個数</label><input type="number" id="q-' + esc(p.code) + '" class="qty-input" min="1" max="' + Math.max(1, Math.min(a, 20)) + '" value="' + l.qty + '" data-cart-qty="' + esc(p.code) + '"></td>' +
        '<td class="num">' + yen(p.price * l.qty) + '</td>' +
        '<td class="col-action"><button type="button" class="btn btn--sm" data-action="cart-remove" data-code="' + esc(p.code) + '">削除する</button></td></tr>';
    }).join('');
    var msg = state.couponMessage;
    state.couponMessage = null;
    var body;
    if (!state.cart.length) {
      body = '<div class="card"><div class="card__body"><div class="empty empty--art">' + ICONS.empty('cart') +
        '<p>カートに商品は入っていません。</p></div><div class="btn-row btn-row--plain btn-row--center"><a class="btn btn--secondary" href="#/shop/">商品を探す</a></div></div></div>';
    } else {
      body = '<div class="cart-layout"><div class="card"><div class="card__body card__body--flush"><table class="data data--cart"><thead><tr><th></th><th>商品名</th><th>送料区分</th>' +
        '<th class="num">価格</th><th class="num">個数</th><th class="num">小計</th><th class="col-action"></th></tr></thead><tbody>' + rows + '</tbody></table></div></div>' +
        '<aside class="card summary"><div class="card__body">' +
        '<div class="coupon"><label for="coupon-code">クーポンコード</label>' +
        '<input type="text" id="coupon-code" value="' + esc(state.couponApplied || state.couponInput) + '" data-coupon-input>' +
        '<p class="form-help">入れてから欄の外を押すか、Enter キーで使えるか確かめます。1回の注文に1枚だけ使えます。</p>' +
        (msg ? '<p class="coupon__msg coupon__msg--' + esc(msg.type) + '">' + esc(msg.text) + '</p>' : '') + '</div>' +
        '<dl class="totals"><dt>小計</dt><dd>' + yen(t.subtotal) + '</dd>' +
        '<dt>送料<span class="totals__sub">送料区分ごとに1回ずつ</span></dt><dd>' + yen(t.shippingTotal) + '</dd>' +
        t.shipping.map(function (s) { return '<dt class="totals__break">' + zoneBadge(s.zone) + '</dt><dd class="totals__break">' + yen(s.fee) + '</dd>'; }).join('') +
        '<dt>クーポンの割引額</dt><dd>' + (t.discount ? '−' + yen(t.discount) : '0円') + '</dd>' +
        '<dt class="totals__total">合計</dt><dd class="totals__total">' + yen(t.total) + '</dd></dl>' +
        (t.shipping.length > 1 ? '<p class="summary__note">送料区分（' + t.shipping.map(function (s) { return s.zone; }).join('・') + '）が分かれるため、' + t.shipping.length + '箱に分けてお届けします。</p>' : '') +
        '<a class="btn btn--primary btn--block" href="#/shop/checkout">レジに進む</a></div></aside></div>';
    }
    return page({ side: 'shop', title: 'カート', body: body });
  }

  function deliveryOptions() {
    var list = [];
    for (var i = 3; i <= 30; i++) {
      var k = K.dateKey(K.addDays(K.parseKey(DB.todayKey), i));
      list.push({ value: k, label: K.formatDate(k) });
    }
    return list;
  }

  function viewCheckout() {
    if (!state.cart.length) {
      return page({ side: 'shop', title: '注文手続き', body: '<div class="card"><div class="card__body"><div class="empty empty--art">' + ICONS.empty('cart') +
        '<p>カートに商品が入っていません。</p></div><div class="btn-row btn-row--plain btn-row--center"><a class="btn btn--secondary" href="#/shop/">商品を探す</a></div></div></div>' });
    }
    if (!state.checkout) {
      state.checkout = { name: '', zip: '', addr: '', tel: '', date: '', slot: '指定なし', payment: '', errors: {} };
    }
    var f = state.checkout, e = f.errors;
    var t = cartTotals();
    var items = state.cart.map(function (l) {
      var p = getProduct(l.code);
      return '<li><span>' + esc(p.name) + '（' + esc(p.content) + '）× ' + l.qty + '</span><span>' + yen(p.price * l.qty) + '</span></li>';
    }).join('');
    var payNote = {
      'クレジットカード': 'カード番号の入力はありません（研修用のサンプルのため、選ぶだけです）。',
      '銀行振込': 'ご注文のあと、振込先をお知らせします。入金を確認してから発送の準備に入ります。',
      'コンビニ払い': 'ご注文のあと、お支払い番号をお知らせします。入金を確認してから発送の準備に入ります。'
    };
    return page({
      side: 'shop',
      title: '注文手続き',
      desc: 'お届け先と支払方法を入れて、「注文を確定する」を押してください。',
      body:
        (Object.keys(e).length ? '<div class="notice notice--error"><p class="notice__title">入力に足りないところがあります</p><p>赤く出ている項目を直してください。</p></div>' : '') +
        '<div class="cart-layout"><form class="card" data-form="checkout" novalidate><div class="card__head"><h2 class="card__title">お届け先</h2></div><div class="card__body">' +
        formRow('氏名', true, '<input type="text" id="co-name" name="name" class="w-md" value="' + esc(f.name) + '" autocomplete="off">', e.name, '', 'co-name') +
        formRow('郵便番号', true, '<input type="text" id="co-zip" name="zip" class="w-sm" value="' + esc(f.zip) + '" inputmode="numeric" autocomplete="off">', e.zip, '例：000-0101', 'co-zip') +
        formRow('住所', true, '<input type="text" id="co-addr" name="addr" class="w-full" value="' + esc(f.addr) + '" autocomplete="off">', e.addr, '', 'co-addr') +
        formRow('電話番号', true, '<input type="text" id="co-tel" name="tel" class="w-sm" value="' + esc(f.tel) + '" inputmode="tel" autocomplete="off">', e.tel, '', 'co-tel') +
        formRow('お届け希望日', true, selectHtml('date', deliveryOptions(), f.date, 'w-md', 'co-date', '選んでください'), e.date, 'ご注文日の3日後から30日後まで選べます。', 'co-date') +
        formRow('時間帯', false, selectHtml('slot', K.TIME_SLOTS, f.slot, 'w-sm', 'co-slot'), '', '', 'co-slot') +
        formRow('支払方法', true, '<div class="radio-list radio-list--stack">' + K.PAYMENTS.map(function (pm) {
          var on = f.payment === pm;
          return '<label class="radio-item' + (on ? ' is-checked' : '') + '"><input type="radio" name="payment" value="' + esc(pm) + '"' + (on ? ' checked' : '') + '>' +
            '<span><strong>' + esc(pm) + '</strong><span class="radio-item__note">' + esc(payNote[pm]) + '</span></span></label>';
        }).join('') + '</div>', e.payment) +
        '<div class="btn-row"><button type="submit" class="btn btn--primary btn--lg">注文を確定する</button>' +
        '<a class="btn" href="#/shop/cart">戻る</a></div>' +
        '</div></form>' +
        '<aside class="card summary"><div class="card__head"><h2 class="card__title">ご注文の内容</h2></div><div class="card__body">' +
        '<ul class="summary__items">' + items + '</ul>' +
        '<dl class="totals"><dt>小計</dt><dd>' + yen(t.subtotal) + '</dd>' +
        '<dt>送料<span class="totals__sub">' + t.shipping.map(function (s) { return s.zone; }).join('・') + '</span></dt><dd>' + yen(t.shippingTotal) + '</dd>' +
        '<dt>クーポンの割引額</dt><dd>' + (t.discount ? '−' + yen(t.discount) : '0円') + '</dd>' +
        '<dt class="totals__total">合計</dt><dd class="totals__total">' + yen(t.total) + '</dd></dl>' +
        '</div></aside></div>'
    });
  }

  /* ========== ルーティング ========== */

  function parseHash() {
    var raw = (window.location.hash || '#/').slice(1);
    var q = {};
    var qi = raw.indexOf('?');
    var path = qi >= 0 ? raw.slice(0, qi) : raw;
    if (qi >= 0) {
      raw.slice(qi + 1).split('&').forEach(function (kv) {
        if (!kv) { return; }
        var p = kv.split('=');
        var k = p[0], v = p.slice(1).join('=');
        try { k = decodeURIComponent(k); } catch (err) { /* 壊れた値はそのまま */ }
        try { v = decodeURIComponent(v.replace(/\+/g, ' ')); } catch (err2) { /* そのまま */ }
        q[k] = v;
      });
    }
    var parts = path.split('/').filter(function (s) { return s !== ''; }).map(function (s) {
      try { return decodeURIComponent(s); } catch (err) { return s; }
    });
    return { parts: parts, query: q };
  }

  function route() {
    var h = parseHash(), p = h.parts, q = h.query;
    if (p.length === 0) { return viewPortal(); }
    if (p[0] === 'admin') {
      if (p[1] === 'login' && p.length === 2) { return viewLogin(); }
      if (p[1] === 'dashboard' && p.length === 2) { return viewDashboard(); }
      if (p[1] === 'orders' && p.length === 2) { return viewOrders(q); }
      if (p[1] === 'order' && p.length === 3) { return viewOrder(p[2]); }
      if (p[1] === 'products' && p.length === 2) { return viewProducts(); }
      if (p[1] === 'product' && p[2] === 'new' && p.length === 3) { return viewProductForm(null); }
      if (p[1] === 'product' && p.length === 3) { return viewProductForm(p[2]); }
      if (p[1] === 'stock' && p.length === 2) { return viewStock(q); }
      if (p[1] === 'customers' && p.length === 2) { return viewCustomers(); }
      if (p[1] === 'customer' && p.length === 3) { return viewCustomer(p[2]); }
      if (p[1] === 'coupons' && p.length === 2) { return viewCoupons(); }
      if (p.length === 1) { return viewLogin(); }
      return notFound('画面が見つかりません', 'このアドレスの画面はありません。', '#/admin/dashboard', 'ダッシュボードへ', 'admin');
    }
    if (p[0] === 'shop') {
      if (p.length === 1) { return viewShop(); }
      if (p[1] === 'product' && p.length === 3) { return viewShopProduct(p[2]); }
      if (p[1] === 'cart' && p.length === 2) { return viewCart(); }
      if (p[1] === 'checkout' && p.length === 2) { return viewCheckout(); }
      return notFound('ページが見つかりません', 'このアドレスのページはありません。', '#/shop/', '商品を探すへ', 'shop');
    }
    return notFound('画面が見つかりません', 'このアドレスの画面はありません。', '#/', '入口へ戻る', 'none');
  }

  var lastPath = null;
  function render() {
    var app = document.getElementById('app');
    var html;
    try {
      html = route();
    } catch (err) {
      if (window.console) { console.warn(err); }
      html = notFound('表示できませんでした', 'この画面を表示できませんでした。入口からやり直してください。', '#/', '入口へ戻る', 'none');
    }
    app.innerHTML = html;
    var path = (window.location.hash || '#/').split('?')[0];
    if (path !== lastPath) { window.scrollTo(0, 0); lastPath = path; }
    var focus = app.querySelector('.modal [data-action="modal-close"].btn, .modal .btn');
    if (focus) { focus.focus(); }
  }

  function go(hash) {
    if (window.location.hash === hash) { render(); } else { window.location.hash = hash; }
  }

  /* ========== 操作 ========== */

  function formData(form) {
    var data = {};
    Array.prototype.forEach.call(form.elements, function (el) {
      if (!el.name || el.disabled) { return; }
      if ((el.type === 'radio' || el.type === 'checkbox') && !el.checked) { return; }
      data[el.name] = el.value;
    });
    return data;
  }

  function onSubmit(ev) {
    var form = ev.target;
    var kind = form.getAttribute('data-form');
    if (!kind) { return; }
    ev.preventDefault();
    var d = formData(form);

    if (kind === 'login') {
      state.staff = { id: 'm-201', name: '水野 あかり' };
      go('#/admin/dashboard');
      return;
    }

    if (kind === 'order-filter') {
      var nf = { from: d.from || '', to: d.to || '', status: d.status || '', payment: d.payment || '', orderNo: d.orderNo || '', name: d.name || '' };
      state.orderFilterDraft = nf;
      var fr = parseInputDate(nf.from), to = parseInputDate(nf.to);
      if (fr === null || to === null) {
        state.orderFilterError = '期間は「年/月/日」の形で入れてください（例 ' + K.formatDate(DB.todayKey).slice(0, 10) + '）。';
      } else if (fr && to && fr > to) {
        state.orderFilterError = '期間の開始が終了より後になっています。';
      } else {
        state.orderFilterError = '';
        state.orderFilter = JSON.parse(JSON.stringify(nf));
      }
      render();
      return;
    }

    if (kind === 'product-filter') {
      state.productFilterDraft = { name: d.name || '', code: d.code || '', category: d.category || '', publish: d.publish || '' };
      state.productFilter = JSON.parse(JSON.stringify(state.productFilterDraft));
      render();
      return;
    }

    if (kind === 'customer-filter') {
      state.customerFilterDraft = { name: d.name || '', mail: d.mail || '', id: d.id || '' };
      state.customerFilter = JSON.parse(JSON.stringify(state.customerFilterDraft));
      render();
      return;
    }

    if (kind === 'product') { saveProduct(d); return; }
    if (kind === 'stock') { saveStock(d); return; }
    if (kind === 'coupon') { saveCoupon(d); return; }

    if (kind === 'shop-search') {
      state.shopFilterDraft = { keyword: d.keyword || '', category: d.category || '' };
      state.shopFilter = { keyword: d.keyword || '', category: d.category || '' };
      render();
      scrollToProducts();
      return;
    }

    if (kind === 'add-cart') {
      var code = form.getAttribute('data-code');
      var p = getProduct(code);
      var qty = parseInt(d.qty, 10);
      var inCart = 0;
      state.cart.forEach(function (l) { if (l.code === code) { inCart = l.qty; } });
      if (!p || availOf(p) === 0) { state.detailError = { code: code, text: '在庫切れのため、カートに入れられません。' }; render(); return; }
      if (!(qty >= 1)) { state.detailError = { code: code, text: '個数は1以上の数字で入れてください。' }; render(); return; }
      if (qty + inCart > availOf(p)) {
        state.detailError = { code: code, text: '在庫が足りません。あと' + (availOf(p) - inCart) + '点までカートに入れられます。' };
        render();
        return;
      }
      if (inCart) {
        state.cart.forEach(function (l) { if (l.code === code) { l.qty += qty; } });
      } else {
        state.cart.push({ code: code, qty: qty });
      }
      delete state.detailQty[code];
      recheckCoupon();
      state.flash = { type: 'ok', title: 'カートに入れました', text: p.name + '（' + p.content + '）を ' + qty + '点 カートに入れました。' };
      go('#/shop/cart');
      return;
    }

    if (kind === 'checkout') { placeOrder(d); return; }
  }

  function scrollToProducts() {
    var el = document.querySelector('.app-main__inner');
    if (el) { window.scrollTo(0, el.getBoundingClientRect().top + window.pageYOffset - 110); }
  }

  function saveProduct(d) {
    var f = state.productForm;
    ['name', 'code', 'category', 'price', 'zone', 'origin', 'content', 'bestBy', 'desc', 'publish'].forEach(function (k) {
      if (k === 'code' && !f.isNew) { return; }
      f[k] = d[k] !== undefined ? d[k] : '';
    });
    var e = {};
    if (!f.name.trim()) { e.name = '商品名を入れてください。'; }
    if (f.isNew) {
      f.code = f.code.trim().toUpperCase();
      if (!f.code) { e.code = '商品コードを入れてください。'; }
      else if (!/^KM-\d{4}$/.test(f.code)) { e.code = '商品コードは KM-0001 の形で入れてください。'; }
      else if (getProduct(f.code)) { e.code = 'この商品コードはすでに使われています。'; }
    }
    if (!f.category) { e.category = 'カテゴリを選んでください。'; }
    var price = String(f.price).replace(/[,，円\s]/g, '');
    if (!price) { e.price = '販売価格を入れてください。'; }
    else if (!/^\d+$/.test(price) || Number(price) <= 0) { e.price = '販売価格は1以上の数字で入れてください。'; }
    if (!f.zone) { e.zone = '送料区分を選んでください。'; }
    if (!f.publish) { e.publish = '公開状態を選んでください。'; }
    f.errors = e;
    if (Object.keys(e).length) { render(); return; }
    var p = f.isNew ? { code: f.code, stock: 0, threshold: 10 } : getProduct(f.code);
    p.name = f.name.trim(); p.category = f.category; p.price = Number(price); p.zone = f.zone;
    p.origin = f.origin.trim(); p.content = f.content.trim(); p.bestBy = f.bestBy.trim(); p.desc = f.desc.trim(); p.publish = f.publish;
    if (f.isNew) { DB.products.push(p); }
    state.flash = { type: 'ok', title: f.isNew ? '商品を登録しました' : '商品を保存しました',
      text: p.code + '　' + p.name + (f.isNew ? '。在庫数は0です。「在庫の調整」で在庫を入れてください。' : '') };
    state.highlight = p.code;
    state.productForm = null;
    go('#/admin/products');
  }

  function saveStock(d) {
    var f = state.stockForm;
    f.code = d.code || ''; f.after = d.after || ''; f.threshold = d.threshold || ''; f.reason = d.reason || '';
    var e = {};
    var p = getProduct(f.code);
    if (!p) { e.code = '商品コードを選んでください。'; }
    var after = String(f.after).replace(/[,\s]/g, '');
    if (!after) { e.after = '調整後の在庫数を入れてください。'; }
    else if (!/^\d+$/.test(after)) { e.after = '在庫数は0以上の数字で入れてください。'; }
    else if (p && Number(after) < reservedOf(p.code)) {
      e.after = '引き当て数（' + reservedOf(p.code) + '）より少なくはできません。出荷前の注文の分が足りなくなります。';
    }
    var th = String(f.threshold).replace(/[,\s]/g, '');
    if (th && !/^\d+$/.test(th)) { e.threshold = '在庫わずかの基準は0以上の数字で入れてください。'; }
    if (!f.reason) { e.reason = '理由を選んでください。'; }
    f.errors = e;
    if (Object.keys(e).length) { render(); return; }
    var before = p.stock;
    p.stock = Number(after);
    if (th) { p.threshold = Number(th); }
    var log = { id: DB.stockLogs.length + 1, date: DB.todayKey, time: nowTime(), code: p.code, before: before, after: p.stock,
      reason: f.reason, staffId: ensureStaff().id, note: '' };
    DB.stockLogs.push(log);
    state.highlight = 'log-' + log.id;
    state.flash = { type: 'ok', title: '在庫を更新しました', text: p.code + '　' + productLabel(p) + '：現在の在庫数 ' + before + ' → ' + p.stock +
      '（商品一覧の在庫数は ' + availOf(p) + '）' };
    state.stockForm = { code: p.code, after: '', threshold: String(p.threshold), reason: '', errors: {} };
    render();
  }

  function saveCoupon(d) {
    var f = state.couponForm;
    ['code', 'type', 'value', 'start', 'end', 'min', 'issued'].forEach(function (k) { f[k] = d[k] !== undefined ? d[k] : ''; });
    var e = {};
    f.code = f.code.trim().toUpperCase();
    if (!f.code) { e.code = 'クーポンコードを入れてください。'; }
    else if (!/^[A-Z0-9]{4,16}$/.test(f.code)) { e.code = 'クーポンコードは半角英数字4〜16文字で入れてください。'; }
    else if (getCoupon(f.code)) { e.code = 'このクーポンコードはすでに登録されています。'; }
    if (!f.type) { e.type = '割引の種類を選んでください。'; }
    var v = String(f.value).replace(/[,\s%円]/g, '');
    if (!v) { e.value = '割引額または割引率を入れてください。'; }
    else if (!/^\d+$/.test(v) || Number(v) <= 0) { e.value = '1以上の数字で入れてください。'; }
    else if (f.type === '定率' && Number(v) > 50) { e.value = '割引率は50%までにしてください。'; }
    if (!f.start) { e.start = '利用開始日を入れてください。'; }
    if (!f.end) { e.end = '利用終了日を入れてください。'; }
    else if (f.start && f.end < f.start) { e.end = '利用終了日は利用開始日より後にしてください。'; }
    var min = String(f.min).replace(/[,\s円]/g, ''), iss = String(f.issued).replace(/[,\s枚]/g, '');
    if (min && !/^\d+$/.test(min)) { e.min = '数字で入れてください。'; }
    if (iss && !/^\d+$/.test(iss)) { e.issued = '数字で入れてください。'; }
    f.errors = e;
    if (Object.keys(e).length) { render(); return; }
    DB.coupons.push({ code: f.code, type: f.type, value: Number(v), start: f.start, end: f.end,
      min: min ? Number(min) : 0, issued: iss ? Number(iss) : 0, used: 0, stopped: false });
    state.flash = { type: 'ok', title: 'クーポンを登録しました', text: f.code + '（' + (f.type === '定額' ? num(v) + '円引き' : v + '%引き') + '）' };
    state.highlight = f.code;
    state.couponForm = null;
    render();
  }

  function placeOrder(d) {
    var f = state.checkout;
    ['name', 'zip', 'addr', 'tel', 'date', 'slot', 'payment'].forEach(function (k) { f[k] = d[k] !== undefined ? d[k] : ''; });
    var e = {};
    if (!f.name.trim()) { e.name = '氏名を入れてください。'; }
    if (!f.zip.trim()) { e.zip = '郵便番号を入れてください。'; }
    if (!f.addr.trim()) { e.addr = '住所を入れてください。'; }
    if (!f.tel.trim()) { e.tel = '電話番号を入れてください。'; }
    if (!f.date) { e.date = 'お届け希望日を選んでください。'; }
    if (!f.payment) { e.payment = '支払方法を選んでください。'; }
    /* 在庫がほかの注文で減っていないか */
    state.cart.forEach(function (l) {
      var p = getProduct(l.code);
      if (p && l.qty > availOf(p)) { e.stock = p.name + '（' + p.content + '）の在庫が足りなくなりました。カートに戻って個数を直してください。'; }
    });
    f.errors = e;
    if (e.stock) {
      state.flash = { type: 'error', title: '注文できませんでした', text: e.stock };
      delete e.stock;
    }
    if (Object.keys(f.errors).length || state.flash) { render(); return; }

    var name = f.name.trim().replace(/\u3000/g, ' ');
    var cust = null;
    DB.customers.forEach(function (c) {
      if (c.name.replace(/\s/g, '') === name.replace(/\s/g, '') && c.tel === f.tel.trim()) { cust = c; }
    });
    if (!cust) {
      cust = { id: 'C-' + DB.nextCustomerNo, name: name, kana: '', mail: '（未登録）', tel: f.tel.trim(), zip: f.zip.trim(), addr: f.addr.trim() };
      DB.nextCustomerNo += 1;
      DB.customers.push(cust);
    }
    var coupon = state.couponApplied ? getCoupon(state.couponApplied) : null;
    var t = K.calcTotals(state.cart, coupon, DB.products);
    var card = f.payment === 'クレジットカード';
    var o = {
      id: 'OD-2027-' + K.pad5(DB.nextOrderNo),
      date: DB.todayKey, time: nowTime(), customerId: cust.id,
      lines: state.cart.map(function (l) { return { code: l.code, qty: l.qty }; }),
      payment: f.payment, status: card ? '入金済' : '未入金',
      deliveryDate: f.date, timeSlot: f.slot || '指定なし',
      couponCode: coupon ? coupon.code : '',
      subtotal: t.subtotal, shipping: t.shipping, shippingTotal: t.shippingTotal, discount: t.discount, total: t.total,
      ship: { name: name, zip: f.zip.trim(), addr: f.addr.trim(), tel: f.tel.trim() },
      tracking: '',
      history: [{ date: DB.todayKey, time: nowTime(), status: card ? '入金済' : '未入金',
        text: card ? '注文を受け付けました（クレジットカードのため入金済）' : '注文を受け付けました（' + f.payment + '）', by: 'システム' }]
    };
    DB.nextOrderNo += 1;
    if (coupon) { coupon.used += 1; }
    advanceIfDue(o);
    DB.orders.push(o);
    state.cart = [];
    state.couponApplied = null;
    state.couponInput = '';
    state.checkout = null;
    state.flash = {
      type: 'ok', title: 'ご注文ありがとうございました',
      text: '注文番号 ' + o.id + '。' + (card ? 'お支払いは完了しています。発送の準備ができしだいお送りします。'
        : f.payment + 'のお支払いを確認してから、発送の準備に入ります。') +
        '（研修用：この注文は管理画面の受注一覧に「' + o.status + '」で入っています）'
    };
    go('#/shop/');
  }

  function onClick(ev) {
    var t = ev.target.closest ? ev.target.closest('[data-action]') : null;
    if (!t || t.disabled) { return; }
    var action = t.getAttribute('data-action');

    if (action === 'logout') {
      state.staff = null;
      state.flash = { type: 'info', title: 'ログアウトしました', text: '' };
      go('#/admin/login');
      return;
    }
    if (action === 'order-filter-clear') {
      state.orderFilter = emptyOrderFilter(); state.orderFilterDraft = emptyOrderFilter(); state.orderFilterError = '';
      render(); return;
    }
    if (action === 'product-filter-clear') {
      state.productFilter = emptyProductFilter(); state.productFilterDraft = emptyProductFilter(); render(); return;
    }
    if (action === 'customer-filter-clear') {
      state.customerFilter = emptyCustomerFilter(); state.customerFilterDraft = emptyCustomerFilter(); render(); return;
    }
    if (action === 'product-back') { state.productForm = null; return; }

    if (action === 'pay') {
      var op = getOrder(t.getAttribute('data-id'));
      if (op && op.status === '未入金') {
        op.status = '入金済';
        op.history.push({ date: DB.todayKey, time: nowTime(), status: '入金済', text: '入金を確認しました', by: ensureStaff().name });
        advanceIfDue(op);
        state.flash = op.status === '出荷準備中'
          ? { type: 'ok', title: '入金を確認しました', text: '注文状態が「入金済」になり、お届け希望日が近いため「出荷準備中」に進みました。送り状番号を入れて「出荷を確定する」を押せます。' }
          : { type: 'ok', title: '入金を確認しました', text: '注文状態が「入金済」になりました。お届け希望日の7日前（' + K.formatDateJa(prepDateOf(op)) + '）に「出荷準備中」に進みます。' };
      }
      render();
      return;
    }
    if (action === 'ship-ask') {
      var inp = document.querySelector('[data-tracking]');
      if (inp) { state.tracking[inp.getAttribute('data-tracking')] = inp.value; }
      state.modal = { type: 'ship', id: t.getAttribute('data-id') };
      render();
      return;
    }
    if (action === 'ship-do') {
      var os = getOrder(t.getAttribute('data-id'));
      if (os && os.status === '出荷準備中') {
        var tr = (state.tracking[os.id] !== undefined ? state.tracking[os.id] : os.tracking).trim();
        os.tracking = tr;
        os.status = '出荷済';
        os.lines.forEach(function (l) { var p = getProduct(l.code); if (p) { p.stock = Math.max(0, p.stock - l.qty); } });
        os.history.push({ date: DB.todayKey, time: nowTime(), status: '出荷済',
          text: tr ? '送り状番号 ' + tr + ' を入れて、出荷を確定しました' : '送り状番号を入れずに、出荷を確定しました', by: ensureStaff().name });
        delete state.tracking[os.id];
        state.flash = { type: 'ok', title: '出荷を確定しました', text: '注文番号 ' + os.id + ' の注文状態が「出荷済」になりました。受注一覧でも確かめられます。' };
        state.highlight = os.id;
      }
      state.modal = null;
      render();
      return;
    }
    if (action === 'cancel-ask') { state.modal = { type: 'cancel', id: t.getAttribute('data-id') }; render(); return; }
    if (action === 'cancel-do') {
      var oc = getOrder(t.getAttribute('data-id'));
      if (oc && oc.status !== '出荷済' && oc.status !== 'キャンセル') {
        oc.status = 'キャンセル';
        oc.history.push({ date: DB.todayKey, time: nowTime(), status: 'キャンセル', text: 'キャンセルしました。引き当てていた在庫を戻しました', by: ensureStaff().name });
        state.flash = { type: 'info', title: 'キャンセルしました', text: '注文番号 ' + oc.id + ' の注文状態が「キャンセル」になり、引き当てていた在庫が戻りました。' };
      }
      state.modal = null;
      render();
      return;
    }
    if (action === 'modal-close') { state.modal = null; render(); return; }

    if (action === 'coupon-stop') {
      var c = getCoupon(t.getAttribute('data-code'));
      if (c) {
        c.stopped = true;
        state.flash = { type: 'info', title: 'クーポンを停止しました', text: c.code + ' は、これからの注文では使えません。' };
        state.highlight = c.code;
      }
      render();
      return;
    }

    if (action === 'shop-cat') {
      var cat = t.getAttribute('data-cat');
      var same = state.shopFilter.category === cat;
      state.shopFilter = { keyword: '', category: same ? '' : cat };
      state.shopFilterDraft = { keyword: '', category: same ? '' : cat };
      render();
      scrollToProducts();
      return;
    }
    if (action === 'shop-clear') {
      state.shopFilter = { keyword: '', category: '' }; state.shopFilterDraft = { keyword: '', category: '' };
      render(); return;
    }
    if (action === 'cart-remove') {
      var code = t.getAttribute('data-code');
      var rp = getProduct(code);
      state.cart = state.cart.filter(function (l) { return l.code !== code; });
      recheckCoupon();
      if (rp) { state.flash = { type: 'info', title: 'カートから削除しました', text: rp.name + '（' + rp.content + '）' }; }
      render();
      return;
    }
  }

  function onChange(ev) {
    var el = ev.target;
    /* ラジオの見た目（選ばれた札） */
    if (el.type === 'radio') {
      var group = el.closest('.radio-list');
      if (group) {
        Array.prototype.forEach.call(group.querySelectorAll('.radio-item'), function (it) {
          var r = it.querySelector('input');
          it.classList.toggle('is-checked', !!(r && r.checked));
        });
      }
      /* クーポンの割引の種類で、単位を切りかえる */
      if (el.name === 'type' && state.couponForm) {
        var unit = document.querySelector('#cp-value + span');
        if (unit) { unit.textContent = el.value === '定率' ? '%' : '円'; }
        state.couponForm.type = el.value;
      }
    }
    if (el.hasAttribute('data-cart-qty')) {
      var code = el.getAttribute('data-cart-qty');
      var p = getProduct(code);
      var q = parseInt(el.value, 10);
      if (!(q >= 1)) { q = 1; }
      if (p && q > availOf(p)) {
        q = Math.max(1, availOf(p));
        state.couponMessage = { type: 'error', text: p.name + '（' + p.content + '）は、あと' + availOf(p) + '点までです。個数を直しました。' };
      }
      state.cart.forEach(function (l) { if (l.code === code) { l.qty = q; } });
      recheckCoupon();
      render();
      return;
    }
    if (el.hasAttribute('data-coupon-input')) { applyCoupon(el.value); return; }
    if (el.form && el.form.getAttribute('data-form') === 'stock' && el.name === 'code') {
      var sp = getProduct(el.value);
      state.stockForm = { code: el.value, after: '', threshold: sp ? String(sp.threshold) : '', reason: state.stockForm ? state.stockForm.reason : '', errors: {} };
      render();
      return;
    }
  }

  function applyCoupon(value) {
    var v = String(value || '').trim();
    state.couponInput = v;
    if (!v) {
      if (state.couponApplied) { state.couponMessage = { type: 'info', text: 'クーポンを外しました。' }; }
      state.couponApplied = null;
      render();
      return;
    }
    var c = getCoupon(v);
    var sub = K.calcTotals(state.cart, null, DB.products).subtotal;
    var prob = couponProblem(c, sub);
    if (prob) {
      state.couponApplied = null;
      state.couponMessage = { type: 'error', text: prob };
    } else {
      state.couponApplied = c.code;
      state.couponMessage = { type: 'ok', text: c.code + '（' + couponText(c) + '）を使います。' };
    }
    render();
  }

  function onInput(ev) {
    var el = ev.target;
    if (el.hasAttribute('data-tracking')) { state.tracking[el.getAttribute('data-tracking')] = el.value; }
    if (el.hasAttribute('data-qty')) { state.detailQty[el.getAttribute('data-qty')] = el.value; }
    if (el.hasAttribute('data-coupon-input')) { state.couponInput = el.value; }
  }

  function onKeydown(ev) {
    if (ev.key === 'Escape' && state.modal) { state.modal = null; render(); return; }
    var el = ev.target;
    if (ev.key === 'Enter' && el && el.hasAttribute && el.hasAttribute('data-coupon-input')) {
      ev.preventDefault();
      applyCoupon(el.value);
    }
  }

  /* 写真が無いとき（読み込みに失敗したとき）は、線画の枠を見せる */
  function onImgError(ev) {
    var el = ev.target;
    if (el && el.tagName === 'IMG' && el.parentNode && el.parentNode.classList.contains('photo')) {
      el.parentNode.classList.add('is-missing');
      el.parentNode.removeChild(el);
    }
  }
  function onImgLoad(ev) {
    var el = ev.target;
    if (el && el.tagName === 'IMG' && el.parentNode && el.parentNode.classList.contains('photo')) {
      el.parentNode.classList.add('is-loaded');
    }
  }

  /* ========== 起動 ========== */

  function boot() {
    var app = document.getElementById('app');
    app.addEventListener('click', onClick);
    app.addEventListener('submit', onSubmit);
    app.addEventListener('change', onChange);
    app.addEventListener('input', onInput);
    document.addEventListener('keydown', onKeydown);
    app.addEventListener('error', onImgError, true);
    app.addEventListener('load', onImgLoad, true);
    window.addEventListener('hashchange', function () {
      state.modal = null;
      render();
    });
    if (!window.location.hash) { window.location.hash = '#/'; }
    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
