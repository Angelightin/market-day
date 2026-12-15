import { products, levels, newGame, purchase, sell, withdraw, setRule, resetDemand, totals, readiness, expand, simulate } from './model.js';
import { drawShop } from './scene.js';

const $ = selector => document.querySelector(selector);
const money = new Intl.NumberFormat('ru-RU', { style: 'currency', currency: 'RUB', maximumFractionDigits: 0 });
const rub = value => money.format(value);
const number = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 });
const fmt = value => number.format(value);
const signed = value => value > 0 ? '+' + rub(value) : rub(value);
const change = value => value > 0 ? '+' + value : String(value);
const names = { purchase: 'Поставка', sale: 'Продажа', withdrawal: 'Вывод', expansion: 'Расширение', capital: 'Стартовый капитал', transfer: 'Перевод', skipped: 'Заказ пропущен' };
const origins = { auto: 'Автозаказ', customer: 'Покупатель', opening: 'Открытие', manual: 'Вручную' };
const catalog = Object.fromEntries(products.map(p => [p.id, p]));
const saveKey = 'market-day:v1';
let game = newGame();
let shopId = game.stores[0].id;
let page = 0;
let action;
let storageAvailable = true;
const filters = { stock: { search: '', category: '' }, ledger: { search: '', type: '', period: 'all', origin: '' } };

try {
  const saved = JSON.parse(localStorage.getItem(saveKey));
  if (saved?.version === 1 && saved.stores?.length && Array.isArray(saved.ledger)) {
    game = saved;
    shopId = game.stores[0].id;
  }
} catch {
  storageAvailable = false;
}

function shop() {
  return game.stores.find(item => item.id === shopId) ?? game.stores[0];
}
function options(list, selected) {
  return list.map(([value, name]) => '<option value="' + value + '"' + (value === selected ? ' selected' : '') + '>' + name + '</option>').join('');
}
function tell(message, error = false) {
  const el = $('#notice');
  el.textContent = message;
  el.hidden = !message;
  el.classList.toggle('error', error);
}
function save() {
  try {
    localStorage.setItem(saveKey, JSON.stringify(game));
    storageAvailable = true;
  } catch {
    storageAvailable = false;
  }
}
function metric(label, value, note = '') {
  return '<article class="metric"><span>' + label + '</span><strong>' + value + '</strong><small>' + note + '</small></article>';
}
function table(headers, rows, label) {
  return '<div class="table-wrap" tabindex="0" role="region" aria-label="' + label + '"><table><thead><tr>'
    + headers.map(h => '<th scope="col">' + h + '</th>').join('') + '</tr></thead><tbody>'
    + rows.map(row => '<tr>' + row.map(cell => '<td>' + cell + '</td>').join('') + '</tr>').join('')
    + '</tbody></table></div>';
}
function navigation() {
  const active = ['stock', 'ledger', 'rules'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'overview';
  for (const link of $('#nav').querySelectorAll('a')) {
    if (link.hash === '#' + active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  return active;
}
function render() {
  $('#day').textContent = 'День ' + game.day;
  $('#save').textContent = storageAvailable ? '●  Прогресс хранится на этом устройстве' : '⚠  Хранилище недоступно';
  $('#shop').innerHTML = options(game.stores.map(s => [s.id, s.name]), shopId);
  const views = { overview, stock, ledger, rules };
  views[navigation()]();
}
function overview() {
  const current = shop();
  const summary = totals(game.ledger.filter(row => row.shop === current.id));
  const stockCount = Object.values(current.stock).reduce((a, b) => a + b, 0);
  const { level, revenue, ready } = readiness(game);
  const next = level.next ? '<h2>' + level.next + '</h2><p>' + level.benefit + '</p>'
    + progress('Дни работы', game.day - 1, level.days)
    + progress('Выручка сети', revenue, level.sales, rub)
    + progress('Касса первой точки', game.stores[0].cash, level.fee + (game.level === 1 ? 2500 : 0), rub)
    + '<button data-action="expand"' + (ready ? '' : ' disabled') + '>Открыть · ' + rub(level.fee + (game.level === 1 ? 2500 : 0)) + '</button>'
    : '<h2>Сеть открыта</h2><p>Две точки работают каждый день. Переключайте их сверху, чтобы управлять кассой, товарами и правилами.</p>';
  const last = game.lastDay;
  $('#view').innerHTML = '<div class="metrics">' +
    metric('В кассе', rub(current.cash), 'Доступно для закупок') + metric('Выручка', rub(summary.revenue), 'Все продажи точки') +
    metric('Расходы', rub(summary.expense), 'Поставки и расширение') + metric('На полках', fmt(stockCount) + ' шт.', 'Все товары точки') + '</div>' +
    '<div class="overview-grid"><section class="world"><canvas width="640" height="320" aria-label="Иллюстрация торговой точки" role="img"></canvas>' +
    '<div class="world-meta"><div><span class="eyebrow">' + level.name + '</span><h2>' + current.name + '</h2></div><div class="world-status"><i></i> Открыто</div></div></section>' +
    '<section class="panel stage"><span class="eyebrow">РАЗВИТИЕ БИЗНЕСА</span>' + next + '</section></div>' +
    '<div class="overview-grid bottom"><section class="panel"><h2>Управление</h2><p>Проведите операцию вручную или запустите поток покупателей во всех точках.</p>' +
    '<div class="actions"><button data-action="purchase">Принять поставку</button><button class="secondary" data-action="sale">Продать товар</button><button class="secondary" data-action="withdrawal">Вывести деньги</button></div>' +
    '<div class="sim"><button data-days="1">Следующий день →</button><button class="secondary" data-days="7">+7 дней</button><button class="secondary" data-days="30">+30 дней</button></div></section>' +
    '<section class="panel activity"><span class="eyebrow">ПОСЛЕДНИЙ ПРОГОН</span><h2>' + (last ? last.operations + ' операций' : 'Первый день') + '</h2><p>' +
    (last ? 'Продано ' + last.sold + ' шт. · Не хватило ' + last.missed + ' шт.<br>Автозаказов ' + last.orders + ' · Пропущено ' + last.skipped : 'Покупатели придут, когда вы запустите день.') +
    '</p><small>Выведено владельцем из этой точки · ' + rub(summary.withdrawn) + '</small></section></div>';
  drawShop($('#view canvas'), game.level, Boolean(last));
}
function progress(label, value, max, format = fmt) {
  return '<div class="progress"><div><span>' + label + '</span><strong>' + format(value) + ' / ' + format(max)
    + '</strong></div><progress aria-label="' + label + '" value="' + Math.min(value, max) + '" max="' + max + '"></progress></div>';
}
function stockRows() {
  const f = filters.stock;
  const rows = products.filter(p => p.name.toLowerCase().includes(f.search.trim().toLowerCase()) && (!f.category || p.category === f.category));
  $('#results').innerHTML = rows.length ? table(['Товар', 'Категория', 'В наличии', 'Закупка / шт.', 'Продажа / шт.'], rows.map(p => [
    '<b>' + p.icon + ' ' + p.name + '</b>', p.category, '<span class="pill ' + (shop().stock[p.id] <= shop().rule.threshold ? 'low' : '') + '">' + shop().stock[p.id] + ' шт.</span>', rub(p.cost), rub(p.price),
  ]), 'Товары') : '<p class="empty">Товары не найдены. Проверьте поиск и категорию.</p>';
}
function stock() {
  $('#view').innerHTML = '<section class="panel"><div class="section-head"><div><h2>Товары на полках</h2><p>Остатки и цены точки «' + shop().name + '».</p></div>' +
    '<div class="actions"><button data-action="purchase">Принять поставку</button><button class="secondary" data-action="sale">Продать товар</button></div></div>' +
    '<div class="filters"><label>Поиск товара<input type="search" data-filter="search" placeholder="Например, кофе"></label><label>Категория<select data-filter="category">' +
    options([['', 'Все категории'], ...[...new Set(products.map(p => p.category))].map(c => [c,c])], filters.stock.category) +
    '</select></label></div><div id="results"></div></section>';
  $('[data-filter=search]').value = filters.stock.search;
  stockRows();
}
function ledgerRows() {
  const f = filters.ledger;
  const minDay = f.period === 'all' ? 1 : Math.max(1, game.day - Number(f.period));
  const rows = game.ledger.filter(row => row.shop === shopId && row.day >= minDay &&
    (!f.type || row.type === f.type) && (!f.origin || row.origin === f.origin) &&
    [String(row.id), catalog[row.item]?.name, names[row.type], origins[row.origin]].some(s => s?.toLowerCase().includes(f.search.trim().toLowerCase())));
  const sum = totals(rows);
  const pages = Math.max(1, Math.ceil(rows.length / 15));
  page = Math.min(page, pages - 1);
  const display = rows.slice().reverse().slice(page * 15, page * 15 + 15);
  $('#results').innerHTML = '<div class="metrics ledger-metrics">' + metric('Выручка', rub(sum.revenue)) + metric('Расходы', rub(sum.expense)) +
    metric('Выводы', rub(sum.withdrawn)) + metric('Изменение кассы', signed(sum.balance)) + '</div>' +
    '<p class="muted">По фильтрам · ' + rows.length + ' записей. Изменение кассы = выручка − расходы − выводы + капитал и переводы (' + signed(sum.capital) + '). Запас: ' + change(sum.stockChange) + ' шт.</p>' +
    (display.length ? table(['№ / день', 'Операция', 'Товар / кол-во', 'За шт.', 'Δ запас / после', 'Δ касса / после'], display.map(r => [
      '#' + r.id + '<small>День ' + r.day + '</small>', '<b>' + names[r.type] + '</b><small>' + origins[r.origin] + '</small>',
      r.item ? catalog[r.item].name + ' · ' + r.quantity + ' шт.' : '—', r.item ? rub(r.unitPrice) : '—',
      r.item ? change(r.stockDelta) + '<small>' + r.stockAfter + ' шт.</small>' : '—',
      '<strong class="' + (r.cashDelta < 0 ? 'negative' : 'positive') + '">' + signed(r.cashDelta) + '</strong><small>' + rub(r.cashAfter) + '</small>',
    ]), 'Журнал операций') + '<div class="pager"><button class="secondary" data-page="-1"' + (page === 0 ? ' disabled' : '') + '>Назад</button><span>Страница ' + (page + 1) + ' из ' + pages + '</span><button class="secondary" data-page="1"' + (page + 1 === pages ? ' disabled' : '') + '>Дальше</button></div>'
      : '<p class="empty">По выбранным фильтрам операций нет.</p>');
}
function ledger() {
  const f = filters.ledger;
  $('#view').innerHTML = '<section class="panel"><h2>Журнал операций</h2><p>Сверка кассы и остатков точки «' + shop().name + '».</p><div class="filters">' +
    '<label>Поиск<input type="search" data-filter="search" placeholder="Номер, товар, действие"></label>' +
    '<label>Тип<select data-filter="type">' + options([['', 'Все операции'], ...Object.entries(names)], f.type) + '</select></label>' +
    '<label>Источник<select data-filter="origin">' + options([['', 'Все источники'], ...Object.entries(origins)], f.origin) + '</select></label>' +
    '<label>Период<select data-filter="period">' + options([['all','Всё время'],['1','Последний день и текущий'],['7','Последние 7 дней и текущий']], f.period) + '</select></label>' +
    '</div><div id="results"></div></section>';
  $('[data-filter=search]').value = f.search;
  ledgerRows();
}
function rules() {
  const current = shop();
  const rule = current.rule;
  const skus = products.map(p => [p.id, p.name]);
  if (game.level > 0) skus.push(['all','Все товары']);
  $('#view').innerHTML = '<div class="overview-grid"><section class="panel"><h2>Автозаказ</h2><p>После продаж система проверяет остаток и пополняет полку до цели. Если денег мало, пропуск появится в журнале.</p>' +
    '<form id="rule"><label class="check"><input type="checkbox" name="enabled"' + (rule.enabled ? ' checked' : '') + '> Автозаказ включён</label>' +
    '<div class="filters"><label>Товар<select name="sku">' + options(skus, rule.sku) + '</select></label>' +
    '<label>Порог, шт.<input name="threshold" type="number" min="0" max="199" required value="' + rule.threshold + '"></label>' +
    '<label>Цель, шт.<input name="target" type="number" min="1" max="200" required value="' + rule.target + '"></label></div><button>Сохранить правило</button></form></section>' +
    '<section class="panel activity"><span class="eyebrow">ПРОГНОЗ СПРОСА</span><h2>Что ищут покупатели</h2><p>Модель учитывает последние запросы, включая товары, которых не оказалось на полке. Прогноз задаёт поток будущих покупателей.</p>' +
    '<button class="secondary" data-action="reset-demand">Сбросить прогноз точки</button></section></div>' +
    '<section class="panel forecast"><h2>Как меняется прогноз</h2><p>75% прежнего прогноза + 25% последнего наблюдения. Стартовый прогноз и сигнал показаны в штуках в день.</p>' +
    table(['Товар', 'Старт', 'Прежний → новый', 'Последний спрос'], products.map(p => {
      const d = current.demand[p.id];
      const s = d.sample;
      return [p.icon + ' ' + p.name, fmt(p.base), (s ? fmt(s.previous) + ' → ' : '') + '<b>' + fmt(d.forecast) + '</b>',
        s ? 'День ' + s.day + ' · Запросили ' + s.requested + ' · Купили ' + s.sold + '<small>Сигнал без эффекта уровня · ' + fmt(s.observed) + '</small>' : 'Ожидает первый игровой день'];
    }), 'Прогноз спроса') + '</section>';
}
function estimate() {
  const form = $('#action-form');
  const p = catalog[form.elements.sku.value];
  const qty = Number(form.elements.quantity.value);
  const amount = action === 'withdrawal' ? qty : qty * (action === 'sale' ? p.price : p.cost);
  $('#estimate').textContent = (action === 'sale' ? 'Поступит ' : 'Спишется ') + rub(amount) + ' · В кассе ' + rub(shop().cash) +
    (action === 'sale' ? ' · В наличии ' + shop().stock[p.id] + ' шт.' : '');
}
function openAction(type) {
  action = type;
  $('#action-title').textContent = { purchase: 'Принять поставку', sale: 'Продать товар', withdrawal: 'Вывести деньги' }[type];
  const form = $('#action-form');
  form.elements.sku.innerHTML = options(products.map(p => [p.id, p.name]), products[0].id);
  form.elements.quantity.value = 1;
  $('#sku-label').hidden = type === 'withdrawal';
  $('#qty-label').textContent = type === 'withdrawal' ? 'Сумма, ₽' : 'Количество, шт.';
  $('#error').textContent = '';
  estimate();
  $('#dialog').showModal();
}
function commit(message) {
  save();
  tell(message);
  render();
}
$('#action-form').addEventListener('input', estimate);
$('#cancel').addEventListener('click', () => $('#dialog').close());
$('#action-form').addEventListener('submit', event => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const qty = Number(form.get('quantity'));
  try {
    if (action === 'purchase') purchase(game, shop(), form.get('sku'), qty);
    if (action === 'sale') sell(game, shop(), form.get('sku'), qty);
    if (action === 'withdrawal') withdraw(game, shop(), qty);
    $('#dialog').close();
    commit(names[action] + ' · Операция проведена и добавлена в журнал.');
  } catch (error) {
    $('#error').textContent = error.message;
  }
});
$('#view').addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const { action: task, days, page: delta } = button.dataset;
  if (delta) {
    page += Number(delta);
    ledgerRows();
    $('#results .table-wrap')?.focus();
  } else if (days) {
    const run = simulate(game, Number(days));
    commit('Прогон завершён · ' + run.operations + ' операций · ' + run.orders + ' автозаказов · ' + run.skipped + ' пропусков.');
  } else if (task === 'expand') {
    expand(game);
    commit('Расширение завершено · ' + levels[game.level].name + '.');
  } else if (task === 'reset-demand') {
    resetDemand(shop());
    commit('Прогноз этой точки возвращён к стартовым значениям.');
  } else if (task) openAction(task);
});
$('#view').addEventListener('submit', event => {
  if (event.target.id !== 'rule') return;
  event.preventDefault();
  const data = new FormData(event.target);
  try {
    setRule(game, shop(), { enabled: data.has('enabled'), sku: data.get('sku'), threshold: Number(data.get('threshold')), target: Number(data.get('target')) });
    commit('Правило сохранено для точки «' + shop().name + '».');
  } catch (error) {
    tell(error.message, true);
  }
});
$('#view').addEventListener('input', event => {
  const field = event.target.dataset.filter;
  if (!field) return;
  const active = navigation();
  filters[active][field] = event.target.value;
  page = 0;
  if (active === 'stock') stockRows();
  else ledgerRows();
});
$('#shop').addEventListener('change', event => {
  shopId = event.target.value;
  page = 0;
  tell('');
  render();
});
window.addEventListener('hashchange', () => { tell(''); render(); });
window.addEventListener('storage', event => {
  if (event.key !== saveKey || !event.newValue) return;
  game = JSON.parse(event.newValue);
  shopId = shop().id;
  $('#dialog').close();
  tell('Загружен прогресс из другой вкладки.');
  render();
});
render();
