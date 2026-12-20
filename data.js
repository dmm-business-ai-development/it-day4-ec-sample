/*
 * くらしマルシェ ECサイト 運営管理システム（研修教材用サンプル）
 * data.js : ダミーデータの生成。すべて架空。外部通信なし。
 * 日付は固定値を持たず、読み込み時の「今日」を基準に生成する。
 */
(function (global) {
  'use strict';

  var WEEKDAY_JA = ['日', '月', '火', '水', '木', '金', '土'];

  var CATEGORIES = ['野菜', '果物', '米・穀物', '調味料', '加工品', '飲料'];
  var ZONES = ['常温', '冷蔵', '冷凍'];                       /* 送料区分（社内では「温度帯」） */
  var SHIPPING_FEE = { '常温': 800, '冷蔵': 1000, '冷凍': 1200 }; /* 区分ごとに1回ずつかかる */
  var STATUSES = ['未入金', '入金済', '出荷準備中', '出荷済', 'キャンセル'];
  var PAYMENTS = ['クレジットカード', '銀行振込', 'コンビニ払い'];
  var PUBLISH = ['公開', '非公開', '販売終了'];
  var TIME_SLOTS = ['指定なし', '午前中', '14〜16時', '16〜18時', '18〜20時', '19〜21時'];
  var STOCK_REASONS = ['入荷', '棚卸し', '破損・廃棄', 'その他'];

  /* 写真を images フォルダーに置いたら true にする。
     false のあいだは写真を読みに行かず、線画の枠を出す（置いていない写真を読みに行くと、コンソールにエラーが出るため） */
  var PHOTOS = true;

  /* 入金済の注文は、お届け希望日の7日前になると自動で「出荷準備中」に進む */
  var PREP_DAYS = 7;

  var STAFF = [
    { id: 'm-201', name: '水野 あかり', role: '正社員' },
    { id: 'm-202', name: '北村 涼', role: '正社員' },
    { id: 'm-305', name: '小山 香織', role: 'パート' },
    { id: 'm-306', name: '西田 さとみ', role: 'パート' }
  ];

  /* 商品18点。2組は同じ商品名で内容量違い（朝どれミニトマト／特別栽培米）。
     avail は「いま売れる数」（実在庫 − 引き当て数）。実在庫は注文の引き当てから逆算する。 */
  var PRODUCTS = [
    { code: 'KM-0001', name: '朝どれミニトマト', category: '野菜', price: 980, zone: '冷蔵', origin: '南向きの段々畑', content: '500g', bestBy: '到着後5日', avail: 34, threshold: 10, publish: '公開',
      desc: '朝のうちに収穫し、その日のうちに箱詰めします。皮がうすく、甘みと酸味のバランスがよいミニトマトです。' },
    { code: 'KM-0002', name: '朝どれミニトマト', category: '野菜', price: 1780, zone: '冷蔵', origin: '南向きの段々畑', content: '1kg', bestBy: '到着後5日', avail: 6, threshold: 10, publish: '公開',
      desc: '朝のうちに収穫し、その日のうちに箱詰めします。ご家族で楽しめるたっぷりサイズです。' },
    { code: 'KM-0003', name: '高原の葉野菜セット', category: '野菜', price: 1620, zone: '冷蔵', origin: '北の高原', content: '5種（約1.2kg）', bestBy: '到着後4日', avail: 22, threshold: 10, publish: '公開',
      desc: '寒暖差の大きい高原で育てた葉野菜を、その時期いちばんおいしいものから5種詰め合わせます。' },
    { code: 'KM-0004', name: '土つきじゃがいも', category: '野菜', price: 1380, zone: '常温', origin: '北の高原', content: '3kg', bestBy: '到着後30日', avail: 48, threshold: 10, publish: '公開',
      desc: '収穫したまま土をつけてお届けします。煮くずれしにくく、肉じゃがやポトフに向いています。' },
    { code: 'KM-0005', name: '蜜入りりんご', category: '果物', price: 2800, zone: '冷蔵', origin: '山あいの果樹園', content: '2kg（6〜8玉）', bestBy: '到着後14日', avail: 0, threshold: 10, publish: '公開',
      desc: '霜が降りるまで木の上で熟させた、蜜の入りやすい晩生のりんごです。' },
    { code: 'KM-0006', name: '完熟みかん', category: '果物', price: 2400, zone: '常温', origin: '海を見下ろす段々畑', content: '3kg', bestBy: '到着後10日', avail: 40, threshold: 10, publish: '公開',
      desc: '日当たりのよい斜面で、樹上でじっくり色づかせたみかんです。' },
    { code: 'KM-0007', name: '冷凍ブルーベリー', category: '果物', price: 1350, zone: '冷凍', origin: '湖のほとりの農園', content: '500g', bestBy: '製造から1年', avail: 4, threshold: 10, publish: '公開',
      desc: '完熟したものだけを手摘みし、すぐに冷凍しました。ヨーグルトやスムージーにどうぞ。' },
    { code: 'KM-0008', name: '特別栽培米 白米', category: '米・穀物', price: 3200, zone: '常温', origin: '川沿いの棚田', content: '5kg', bestBy: '精米から1か月', avail: 55, threshold: 10, publish: '公開',
      desc: '山からの冷たい水で育てた、農薬と化学肥料を減らしたお米です。ご注文を受けてから精米します。' },
    { code: 'KM-0009', name: '特別栽培米 白米', category: '米・穀物', price: 6100, zone: '常温', origin: '川沿いの棚田', content: '10kg', bestBy: '精米から1か月', avail: 27, threshold: 10, publish: '公開',
      desc: '山からの冷たい水で育てた、農薬と化学肥料を減らしたお米です。ご注文を受けてから精米します。' },
    { code: 'KM-0010', name: '五穀ブレンド', category: '米・穀物', price: 780, zone: '常温', origin: '川沿いの棚田', content: '300g', bestBy: '製造から6か月', avail: 61, threshold: 10, publish: '公開',
      desc: 'もち麦、黒米、赤米、きび、あわを合わせました。白米に混ぜて炊くだけです。' },
    { code: 'KM-0011', name: '天然醸造しょうゆ', category: '調味料', price: 860, zone: '常温', origin: '蔵のある港町', content: '500ml', bestBy: '製造から1年', avail: 38, threshold: 10, publish: '公開',
      desc: '木桶で二夏かけて熟成させた、香りの深いこいくちしょうゆです。' },
    { code: 'KM-0012', name: '手づくり麦みそ', category: '調味料', price: 1180, zone: '常温', origin: '蔵のある港町', content: '1kg', bestBy: '製造から6か月', avail: 25, threshold: 10, publish: '公開',
      desc: '麦こうじをたっぷり使った、やさしい甘さのみそです。' },
    { code: 'KM-0013', name: '柚子こしょう', category: '調味料', price: 620, zone: '常温', origin: '霧の出る山里', content: '60g', bestBy: '製造から6か月', avail: 0, threshold: 10, publish: '公開',
      desc: '青柚子の皮と青唐辛子を、塩だけで仕込みました。鍋や焼き鳥のお供に。' },
    { code: 'KM-0014', name: 'いちごジャム', category: '加工品', price: 750, zone: '常温', origin: '南向きの段々畑', content: '200g', bestBy: '製造から1年', avail: 44, threshold: 10, publish: '公開',
      desc: '果肉を残して、砂糖を控えめに炊きました。' },
    { code: 'KM-0015', name: '炭火焼き鳥の冷凍セット', category: '加工品', price: 2180, zone: '冷凍', origin: '森の中の養鶏場', content: '4袋（もも・むね・つくね・皮）', bestBy: '製造から6か月', avail: 19, threshold: 10, publish: '公開',
      desc: '炭火で焼いてから急速冷凍しました。湯せんか電子レンジで温めるだけです。' },
    { code: 'KM-0016', name: '手づくり豆腐と厚揚げのセット', category: '加工品', price: 1240, zone: '冷蔵', origin: '湧き水の町', content: '木綿豆腐2丁・厚揚げ2枚', bestBy: '到着後3日', avail: 8, threshold: 10, publish: '公開',
      desc: '湧き水と国産大豆でつくる、昔ながらの豆腐と厚揚げです。' },
    { code: 'KM-0017', name: 'りんごストレートジュース', category: '飲料', price: 1680, zone: '常温', origin: '山あいの果樹園', content: '1L × 2本', bestBy: '製造から1年', avail: 30, threshold: 10, publish: '公開',
      desc: '水も砂糖も加えず、りんごをしぼったままびんに詰めました。' },
    { code: 'KM-0018', name: 'ほうじ茶ティーバッグ', category: '飲料', price: 680, zone: '常温', origin: '霧の出る山里', content: '3g × 20包', bestBy: '製造から1年', avail: 52, threshold: 10, publish: '非公開',
      desc: '一番茶の茎を浅く焙じました。香ばしく、すっきりした味わいです。' }
  ];

  /* 購入者14名。1組は同姓（桑田 直樹／桑田 奈穂）。顧客番号は C-10001 形式。住所はすべて架空 */
  var CUSTOMERS = [
    { id: 'C-10001', name: '桑田 直樹', kana: 'くわた なおき', mail: 'kuwata.n@example.invalid', tel: '090-0000-2001', zip: '000-0101', addr: 'みどり県 さくら市 若葉町1-2-3' },
    { id: 'C-10002', name: '松永 千里', kana: 'まつなが ちさと', mail: 'matsunaga@example.invalid', tel: '090-0000-2002', zip: '000-0102', addr: 'みどり県 さくら市 本町4-5-6 さくらハイツ201' },
    { id: 'C-10003', name: '杉浦 健', kana: 'すぎうら けん', mail: 'sugiura@example.invalid', tel: '090-0000-2003', zip: '000-0203', addr: 'あおば県 しらかば町 中央2-8' },
    { id: 'C-10004', name: '野村 美穂', kana: 'のむら みほ', mail: 'nomura@example.invalid', tel: '090-0000-2004', zip: '000-0304', addr: 'あおば県 みなと市 港通り7-1-12' },
    { id: 'C-10005', name: '西岡 拓海', kana: 'にしおか たくみ', mail: 'nishioka@example.invalid', tel: '090-0000-2005', zip: '000-0405', addr: 'ひかり県 つつじ市 東町3-3' },
    { id: 'C-10006', name: '小野寺 葵', kana: 'おのでら あおい', mail: 'onodera@example.invalid', tel: '090-0000-2006', zip: '000-0506', addr: 'ひかり県 つつじ市 西町11-4 コーポ西町102' },
    { id: 'C-10007', name: '平松 修', kana: 'ひらまつ おさむ', mail: 'hiramatsu@example.invalid', tel: '090-0000-2007', zip: '000-0607', addr: 'みどり県 かえで市 緑ケ丘5-20' },
    { id: 'C-10008', name: '柴田 さやか', kana: 'しばた さやか', mail: 'shibata@example.invalid', tel: '090-0000-2008', zip: '000-0708', addr: 'あおば県 しらかば町 北口1-9' },
    { id: 'C-10009', name: '安藤 圭介', kana: 'あんどう けいすけ', mail: 'ando@example.invalid', tel: '090-0000-2009', zip: '000-0809', addr: 'ひかり県 はなみ市 川端6-2-1' },
    { id: 'C-10010', name: '桑田 奈穂', kana: 'くわた なほ', mail: 'kuwata.naho@example.invalid', tel: '090-0000-2010', zip: '000-0910', addr: 'みどり県 かえで市 栄町2-14-5' },
    { id: 'C-10011', name: '早川 瑞希', kana: 'はやかわ みずき', mail: 'hayakawa@example.invalid', tel: '090-0000-2011', zip: '000-1011', addr: 'あおば県 みなと市 汐見台8-3' },
    { id: 'C-10012', name: '森本 大地', kana: 'もりもと だいち', mail: 'morimoto@example.invalid', tel: '090-0000-2012', zip: '000-1112', addr: 'ひかり県 はなみ市 桜木町4-7' },
    { id: 'C-10013', name: '古川 真由', kana: 'ふるかわ まゆ', mail: 'furukawa@example.invalid', tel: '090-0000-2013', zip: '000-1213', addr: 'みどり県 さくら市 旭町9-1-30' },
    { id: 'C-10014', name: '吉岡 隼人', kana: 'よしおか はやと', mail: 'yoshioka@example.invalid', tel: '090-0000-2014', zip: '000-1314', addr: 'あおば県 しらかば町 南台3-6-2' }
  ];

  /* 注文24件。
     [番号, 注文日（今日からの日数）, 時刻, 顧客, 商品[[コード,個数]], 支払方法, 状態, お届け希望日（注文日の何日後）, 時間帯, クーポン]
     内訳：未入金5／入金済4／出荷準備中5／出荷済8／キャンセル2。送料区分がまたがるのは 00005・00015・00020 の3件 */
  var ORDERS = [
    [1, -14, '08:41', 'C-10005', [['KM-0008', 1]], 'クレジットカード', '出荷済', 4, '午前中', ''],
    [2, -13, '21:07', 'C-10007', [['KM-0011', 2], ['KM-0012', 1]], '銀行振込', '出荷済', 5, '指定なし', ''],
    [3, -12, '13:25', 'C-10011', [['KM-0006', 1]], 'コンビニ払い', 'キャンセル', 6, '18〜20時', ''],
    [4, -11, '19:52', 'C-10002', [['KM-0003', 1], ['KM-0001', 1]], 'クレジットカード', '出荷済', 3, '19〜21時', 'WELCOME500'],
    [5, -10, '07:30', 'C-10012', [['KM-0009', 1], ['KM-0015', 1]], 'クレジットカード', '出荷済', 4, '指定なし', ''],
    [6, -9, '22:14', 'C-10013', [['KM-0014', 2], ['KM-0010', 1]], 'コンビニ払い', '出荷済', 5, '14〜16時', ''],
    [7, -8, '12:03', 'C-10001', [['KM-0004', 1]], 'クレジットカード', '出荷済', 3, '午前中', ''],
    [8, -7, '10:19', 'C-10006', [['KM-0005', 2]], 'クレジットカード', '入金済', 20, '指定なし', ''],
    [9, -6, '15:48', 'C-10009', [['KM-0017', 1], ['KM-0018', 2]], '銀行振込', '出荷済', 4, '16〜18時', ''],
    [10, -6, '20:36', 'C-10010', [['KM-0016', 1]], 'クレジットカード', '出荷済', 3, '18〜20時', ''],
    [11, -5, '09:57', 'C-10014', [['KM-0008', 2]], '銀行振込', 'キャンセル', 7, '指定なし', ''],
    [12, -5, '18:22', 'C-10003', [['KM-0009', 1]], '銀行振込', '出荷準備中', 9, '午前中', ''],
    [13, -4, '11:40', 'C-10008', [['KM-0006', 1], ['KM-0004', 1]], '銀行振込', '未入金', 8, '指定なし', ''],
    [14, -3, '08:15', 'C-10004', [['KM-0005', 1], ['KM-0017', 1]], 'クレジットカード', '入金済', 25, '14〜16時', ''],
    [15, -3, '16:33', 'C-10012', [['KM-0002', 1], ['KM-0011', 1]], 'コンビニ払い', '出荷準備中', 6, '18〜20時', ''],
    [16, -2, '10:02', 'C-10010', [['KM-0013', 2], ['KM-0012', 1]], '銀行振込', '未入金', 7, '指定なし', ''],
    [17, -2, '21:45', 'C-10005', [['KM-0007', 3]], 'クレジットカード', '出荷準備中', 5, '19〜21時', 'FRUIT300'],
    [18, -1, '13:11', 'C-10013', [['KM-0001', 2]], 'コンビニ払い', '未入金', 6, '午前中', ''],
    [19, -1, '19:28', 'C-10007', [['KM-0016', 2]], 'クレジットカード', '出荷準備中', 4, '16〜18時', ''],
    [20, 0, '07:12', 'C-10010', [['KM-0001', 1], ['KM-0015', 1]], 'クレジットカード', '入金済', 10, '指定なし', ''],
    [21, 0, '08:05', 'C-10002', [['KM-0008', 1]], '銀行振込', '未入金', 5, '午前中', ''],
    [22, 0, '08:48', 'C-10003', [['KM-0004', 1], ['KM-0017', 1]], 'クレジットカード', '入金済', 14, '指定なし', ''],
    [23, 0, '09:30', 'C-10001', [['KM-0002', 1]], 'コンビニ払い', '未入金', 4, '18〜20時', ''],
    [24, 0, '10:16', 'C-10004', [['KM-0011', 2], ['KM-0012', 1]], 'クレジットカード', '出荷準備中', 6, '指定なし', '']
  ];

  /* クーポン4件。AUTUMN10 は利用終了日を過ぎている */
  var COUPONS = [
    { code: 'WELCOME500', type: '定額', value: 500, start: -60, end: 90, min: 3000, issued: 500, used: 38, stopped: false },
    { code: 'FRUIT300', type: '定額', value: 300, start: -20, end: 40, min: 2000, issued: 200, used: 12, stopped: false },
    { code: 'NEWYEAR10', type: '定率', value: 10, start: -5, end: 25, min: 5000, issued: 100, used: 4, stopped: false },
    { code: 'AUTUMN10', type: '定率', value: 10, start: -80, end: -12, min: 4000, issued: 300, used: 97, stopped: false }
  ];

  /* 在庫の調整履歴8件。[何日前, 時刻, 商品コード, 調整前, 調整後, 理由, 担当者ID, メモ] */
  var STOCK_LOGS = [
    [12, '09:20', 'KM-0008', 40, 70, '入荷', 'm-202', '新米 30袋 入荷'],
    [10, '17:05', 'KM-0013', 6, 2, '破損・廃棄', 'm-305', 'びん割れ 4本'],
    [9, '10:40', 'KM-0006', 20, 45, '入荷', 'm-306', ''],
    [7, '18:30', 'KM-0003', 28, 26, '棚卸し', 'm-201', '月末の棚卸し'],
    [6, '09:12', 'KM-0007', 12, 7, '棚卸し', 'm-201', '冷凍庫の実数に合わせる'],
    [4, '14:55', 'KM-0017', 20, 32, '入荷', 'm-305', ''],
    [2, '11:08', 'KM-0016', 18, 10, 'その他', 'm-202', '試食用に取り分け'],
    [1, '16:42', 'KM-0001', 30, 37, '入荷', 'm-306', '']
  ];

  /* ---------- 小さな道具 ---------- */

  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function pad5(n) { return ('0000' + n).slice(-5); }

  function dateKey(d) {
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function parseKey(key) {
    var p = String(key).split('-');
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }
  function addDays(d, n) {
    var x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    x.setDate(x.getDate() + n);
    return x;
  }
  function diffDays(a, b) { /* b − a（日数） */
    return Math.round((parseKey(b) - parseKey(a)) / 86400000);
  }
  function formatDate(key) { /* 2027/01/05(火) */
    if (!key) { return '－'; }
    var d = parseKey(key);
    return d.getFullYear() + '/' + pad2(d.getMonth() + 1) + '/' + pad2(d.getDate()) + '(' + WEEKDAY_JA[d.getDay()] + ')';
  }
  function formatDateJa(key) {
    if (!key) { return '－'; }
    var d = parseKey(key);
    return (d.getMonth() + 1) + '月' + d.getDate() + '日(' + WEEKDAY_JA[d.getDay()] + ')';
  }
  function yen(n) { return Math.round(n).toLocaleString('ja-JP') + '円'; }

  /* ---------- 金額の計算（カートと注文で共通） ---------- */

  function calcTotals(lines, coupon, products) {
    /* lines: [{code, qty}] */
    var subtotal = 0;
    var zones = {};
    lines.forEach(function (l) {
      var p = findProduct(products, l.code);
      if (!p) { return; }
      subtotal += p.price * l.qty;
      zones[p.zone] = true;
    });
    var shipping = [];
    ZONES.forEach(function (z) { if (zones[z]) { shipping.push({ zone: z, fee: SHIPPING_FEE[z] }); } });
    var shippingTotal = shipping.reduce(function (s, x) { return s + x.fee; }, 0);
    var discount = 0;
    if (coupon) {
      discount = coupon.type === '定額' ? coupon.value : Math.floor(subtotal * coupon.value / 100);
      if (discount > subtotal) { discount = subtotal; }
    }
    return { subtotal: subtotal, shipping: shipping, shippingTotal: shippingTotal, discount: discount,
      total: subtotal + shippingTotal - discount };
  }

  function findProduct(list, code) {
    for (var i = 0; i < list.length; i++) { if (list[i].code === code) { return list[i]; } }
    return null;
  }

  /* ---------- データを組み立てる ---------- */

  function build() {
    var today = new Date();
    var todayKey = dateKey(today);
    function dayKey(offset) { return dateKey(addDays(today, offset)); }

    var products = PRODUCTS.map(function (p) {
      var x = {};
      for (var k in p) { if (Object.prototype.hasOwnProperty.call(p, k)) { x[k] = p[k]; } }
      return x;
    });

    var customers = CUSTOMERS.map(function (c) {
      return { id: c.id, name: c.name, kana: c.kana, mail: c.mail, tel: c.tel, zip: c.zip, addr: c.addr };
    });

    var coupons = COUPONS.map(function (c) {
      return { code: c.code, type: c.type, value: c.value, start: dayKey(c.start), end: dayKey(c.end),
        min: c.min, issued: c.issued, used: c.used, stopped: c.stopped };
    });

    var orders = ORDERS.map(function (o) {
      var orderDate = dayKey(o[1]);
      var cust = findById(customers, o[3]);
      var lines = o[4].map(function (l) { return { code: l[0], qty: l[1] }; });
      var coupon = o[9] ? findCoupon(coupons, o[9]) : null;
      var t = calcTotals(lines, coupon, products);
      var order = {
        id: 'OD-2027-' + pad5(o[0]),
        date: orderDate,
        time: o[2],
        customerId: o[3],
        lines: lines,
        payment: o[5],
        status: o[6],
        deliveryDate: dateKey(addDays(parseKey(orderDate), o[7])),
        timeSlot: o[8],
        couponCode: o[9] || '',
        subtotal: t.subtotal,
        shipping: t.shipping,
        shippingTotal: t.shippingTotal,
        discount: t.discount,
        total: t.total,
        ship: { name: cust.name, zip: cust.zip, addr: cust.addr, tel: cust.tel },
        tracking: '',
        history: []
      };
      makeHistory(order, o[1], dayKey);
      if (order.status === '出荷済') {
        order.tracking = '4000-' + pad2(o[0]) + '81-' + (3000 + o[0] * 37);
      }
      return order;
    });

    /* 実在庫 ＝ いま売れる数 ＋ 引き当て数（未入金・入金済・出荷準備中の注文の個数） */
    products.forEach(function (p) {
      var reserved = 0;
      orders.forEach(function (o) {
        if (o.status === '未入金' || o.status === '入金済' || o.status === '出荷準備中') {
          o.lines.forEach(function (l) { if (l.code === p.code) { reserved += l.qty; } });
        }
      });
      p.stock = p.avail + reserved;
      delete p.avail;
    });

    var staff = STAFF.map(function (s) { return { id: s.id, name: s.name, role: s.role }; });

    var stockLogs = STOCK_LOGS.map(function (s, i) {
      return { id: i + 1, date: dayKey(-s[0]), time: s[1], code: s[2], before: s[3], after: s[4],
        reason: s[5], staffId: s[6], note: s[7] };
    });

    return {
      todayKey: todayKey,
      products: products,
      customers: customers,
      orders: orders,
      coupons: coupons,
      staff: staff,
      stockLogs: stockLogs,
      nextOrderNo: ORDERS.length + 1,
      nextCustomerNo: 10001 + CUSTOMERS.length
    };
  }

  function findById(list, id) {
    for (var i = 0; i < list.length; i++) { if (list[i].id === id) { return list[i]; } }
    return null;
  }
  function findCoupon(list, code) {
    for (var i = 0; i < list.length; i++) { if (list[i].code === code) { return list[i]; } }
    return null;
  }

  /* 注文状態の履歴。状態から逆算して、それらしい日時を入れる */
  function makeHistory(order, offset, dayKey) {
    var h = order.history;
    var by = { a: '水野 あかり', b: '北村 涼', c: '小山 香織', d: '西田 さとみ' };
    var first = order.payment === 'クレジットカード' ? '入金済' : '未入金';
    h.push({ date: order.date, time: order.time, status: first,
      text: order.payment === 'クレジットカード' ? '注文を受け付けました（クレジットカードのため入金済）' : '注文を受け付けました（' + order.payment + '）',
      by: 'システム' });
    if (order.status === 'キャンセル') {
      h.push({ date: dayKey(offset + 1), time: '10:30', status: 'キャンセル', text: 'お客様からの連絡でキャンセルしました。引き当てていた在庫を戻しました', by: by.b });
      return;
    }
    if (order.status === '未入金') { return; }
    var paidOffset = offset;
    if (first === '未入金') {
      paidOffset = offset + 1;
      h.push({ date: dayKey(paidOffset), time: '11:05', status: '入金済', text: '入金を確認しました', by: by.a });
    }
    if (order.status === '入金済') { return; }
    var prepKey = dateKey(addDays(parseKey(order.deliveryDate), -PREP_DAYS));
    if (prepKey < dayKey(paidOffset)) { prepKey = dayKey(paidOffset); }
    h.push({ date: prepKey, time: '09:00', status: '出荷準備中', text: 'お届け希望日の7日前になったため、出荷準備中に進みました', by: 'システム' });
    if (order.status === '出荷準備中') { return; }
    var shipKey = dateKey(addDays(parseKey(order.deliveryDate), -2));
    if (shipKey < prepKey) { shipKey = prepKey; }
    h.push({ date: shipKey, time: '15:20', status: '出荷済', text: '送り状番号を入れて、出荷を確定しました', by: by.c });
  }

  global.KURASHI = {
    WEEKDAY_JA: WEEKDAY_JA,
    CATEGORIES: CATEGORIES,
    ZONES: ZONES,
    SHIPPING_FEE: SHIPPING_FEE,
    STATUSES: STATUSES,
    PAYMENTS: PAYMENTS,
    PUBLISH: PUBLISH,
    TIME_SLOTS: TIME_SLOTS,
    STOCK_REASONS: STOCK_REASONS,
    PREP_DAYS: PREP_DAYS,
    PHOTOS: PHOTOS,
    build: build,
    calcTotals: calcTotals,
    pad2: pad2,
    pad5: pad5,
    dateKey: dateKey,
    parseKey: parseKey,
    addDays: addDays,
    diffDays: diffDays,
    formatDate: formatDate,
    formatDateJa: formatDateJa,
    yen: yen
  };
})(window);
