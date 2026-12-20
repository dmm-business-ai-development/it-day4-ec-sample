/*
 * くらしマルシェ ECサイト 運営管理システム（研修教材用サンプル）
 * icons.js : 画面に出す絵（SVG）をまとめたファイル。
 *
 * 描き方の決まり（先に作ったサンプルと同じ）
 *   ・単色。色は currentColor（置いた場所の文字色を継ぐ）
 *   ・塗りはしない（fill="none"）。線だけで描く
 *   ・線の太さは 1.1（アイコン）／1.2（イラスト）
 *   ・角と端は丸める（stroke-linecap / stroke-linejoin = round）
 *   ・飾りなので、すべて aria-hidden="true"
 */
(function (global) {
  'use strict';

  function svg(viewBox, inner, cls, w) {
    return '<svg class="' + cls + '" viewBox="' + viewBox + '" aria-hidden="true" focusable="false" ' +
      'fill="none" stroke="currentColor" stroke-width="' + w + '" ' +
      'stroke-linecap="round" stroke-linejoin="round">' + inner + '</svg>';
  }

  /* ---------- ダッシュボードのカード（24 × 24） ---------- */

  var CARD = {
    /* 本日の注文：伝票 */
    today:
      '<path d="M6 3.5h12v17l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4-2 1.4Z"/>' +
      '<path d="M9 8h6M9 11.5h6M9 15h3.5" opacity=".6"/>',

    /* 入金待ちの注文：硬貨と時計 */
    payment:
      '<circle cx="9.5" cy="10" r="6"/>' +
      '<path d="M7.3 7.4 9.5 10l2.2-2.6M9.5 10v3.6M7.6 11h3.8" opacity=".7"/>' +
      '<circle cx="17" cy="17" r="4"/><path d="M17 15v2l1.4 1"/>',

    /* 出荷待ちの注文：箱と矢印 */
    shipping:
      '<path d="M3.5 8 11 4.5 18.5 8v8L11 19.5 3.5 16Z"/>' +
      '<path d="M3.5 8 11 11.5 18.5 8M11 11.5v8"/>' +
      '<path d="M7.2 6.2 14.8 9.8" opacity=".5"/>' +
      '<path d="M18 13.5h3.5M19.8 11.7l1.7 1.8-1.7 1.8"/>',

    /* 在庫が少ない商品：積んだ箱と下向きの矢印 */
    stock:
      '<rect x="3.5" y="12" width="8" height="8" rx="1.2"/>' +
      '<rect x="7.5" y="4" width="8" height="8" rx="1.2" opacity=".5"/>' +
      '<path d="M6 15h3" opacity=".6"/>' +
      '<path d="M18.5 9v10M16 16.5l2.5 2.5 2.5-2.5"/>'
  };

  /* ---------- 小さな線画アイコン（24 × 24） ---------- */

  var SMALL = {
    cart:
      '<path d="M3 4.5h2.3l2.2 10.2a1.5 1.5 0 0 0 1.5 1.2h8.3a1.5 1.5 0 0 0 1.5-1.1L20.5 8H6.3"/>' +
      '<circle cx="9.5" cy="19.3" r="1.3"/><circle cx="17" cy="19.3" r="1.3"/>',
    search:
      '<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>',
    leaf:
      '<path d="M5 19c0-8 5-13.5 14-14-0.4 9-6 14-14 14Z"/><path d="M5 19 13 11"/>',
    truck:
      '<path d="M2.5 6.5h11v9h-11Z"/><path d="M13.5 9.5h4l3 3.2v2.8h-7"/>' +
      '<circle cx="6.5" cy="17.5" r="1.6"/><circle cx="16.5" cy="17.5" r="1.6"/>',
    snow:
      '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/>' +
      '<path d="m9.8 4.8 2.2 2 2.2-2M9.8 19.2l2.2-2 2.2 2" opacity=".6"/>',
    box:
      '<path d="M4 8 12 4l8 4v8l-8 4-8-4Z"/><path d="M4 8l8 4 8-4M12 12v8"/>'
  };

  /* ---------- 「ありません」の所に添える絵（96 × 64） ---------- */

  var EMPTY = {
    /* 探したが見つからない：虫めがね */
    search:
      '<circle cx="43" cy="29" r="14"/><path d="M53.5 39.5 66 52"/>' +
      '<path d="M30 56h36" opacity=".35"/>',

    /* 注文なし：何も挟まっていない伝票さし */
    orders:
      '<path d="M30 12h36v42l-4.5-3-4.5 3-4.5-3-4.5 3-4.5-3-4.5 3-4.5-3-4.5 3Z"/>' +
      '<path d="M38 22h20M38 30h20M38 38h12" opacity=".35"/>',

    /* 在庫切れ：空の木箱 */
    soldout:
      '<path d="M20 30h56v20a3 3 0 0 1-3 3H23a3 3 0 0 1-3-3Z"/>' +
      '<path d="M20 30 28 20h40l8 10"/>' +
      '<path d="M20 41h56" opacity=".45"/>' +
      '<path d="M40 20v-5M56 20v-5" opacity=".3"/>',

    /* カートが空：空のかご */
    cart:
      '<path d="M22 26h52l-6 24a3 3 0 0 1-3 2.3H31A3 3 0 0 1 28 50Z"/>' +
      '<path d="M34 26 42 12M62 26 54 12"/>' +
      '<path d="M36 34v10M48 34v10M60 34v10" opacity=".35"/>'
  };

  /* ---------- ログイン画面などの大きめのイラスト（200 × 132） ---------- */

  var ART = {
    /* 運営用：受注の画面と、出荷を待つ箱 */
    admin:
      '<rect x="22" y="18" width="98" height="64" rx="5"/>' +
      '<path d="M22 31h98"/><circle cx="30" cy="24.5" r="1.6"/><circle cx="37" cy="24.5" r="1.6"/>' +
      '<path d="M32 42h38M32 51h52M32 60h30M32 69h44" opacity=".5"/>' +
      '<rect x="92" y="40" width="18" height="7" rx="3.5" opacity=".7"/>' +
      '<path d="M71 82v10M58 92h26"/>' +
      '<path d="M134 62 156 52 178 62v26l-22 10-22-10Z"/>' +
      '<path d="M134 62l22 10 22-10M156 72v26"/>' +
      '<path d="M145 57 167 67" opacity=".5"/>' +
      '<path d="M12 112h176" opacity=".35"/>',

    /* お客様用：野菜の入ったかごと、手元の画面 */
    shop:
      '<path d="M30 66h84l-8 36a4 4 0 0 1-4 3H42a4 4 0 0 1-4-3Z"/>' +
      '<path d="M48 66 60 42M96 66 84 42"/>' +
      '<path d="M44 78h56M42 90h60" opacity=".35"/>' +
      '<circle cx="62" cy="56" r="9"/><path d="M62 47c0-4 2-6 5-7" opacity=".7"/>' +
      '<path d="M78 64c-2-10 0-18 6-24 3 8 2 16-6 24Z"/>' +
      '<path d="M86 58c4-6 10-9 16-8-2 6-8 9-16 8Z" opacity=".7"/>' +
      '<rect x="136" y="26" width="44" height="76" rx="7"/>' +
      '<path d="M152 33h12"/>' +
      '<rect x="143" y="42" width="30" height="20" rx="3"/>' +
      '<path d="M143 70h22M143 77h14" opacity=".5"/>' +
      '<rect x="146" y="86" width="24" height="8" rx="4"/>' +
      '<path d="M12 112h176" opacity=".35"/>',

    /* 商品画像の代わりの枠：写真の枠と、山と日 */
    photo:
      '<rect x="40" y="20" width="120" height="92" rx="6" stroke-dasharray="4 5"/>' +
      '<circle cx="122" cy="46" r="8"/>' +
      '<path d="M52 98 84 64l20 22 12-12 32 24"/>'
  };

  global.ICONS = {
    card: function (name) { return CARD[name] ? svg('0 0 24 24', CARD[name], 'icon-card', 1.1) : ''; },
    small: function (name) { return SMALL[name] ? svg('0 0 24 24', SMALL[name], 'icon-small', 1.1) : ''; },
    empty: function (name) { return EMPTY[name] ? svg('0 0 96 64', EMPTY[name], 'icon-empty', 1.2) : ''; },
    art: function (name) { return ART[name] ? svg('0 0 200 132', ART[name], 'icon-art', 1.2) : ''; }
  };
})(window);
