export const products = [
  { id: 'coffee', name: 'Кофе', category: 'Напитки', icon: '☕', cost: 60, price: 140, base: 9, start: 18 },
  { id: 'bread', name: 'Хлеб', category: 'Выпечка', icon: '🥖', cost: 35, price: 75, base: 7, start: 14 },
  { id: 'milk', name: 'Молоко', category: 'Напитки', icon: '🥛', cost: 50, price: 95, base: 6, start: 10 },
  { id: 'apple', name: 'Яблоки', category: 'Фрукты', icon: '🍎', cost: 25, price: 60, base: 5, start: 12 },
  { id: 'cookie', name: 'Печенье', category: 'Выпечка', icon: '🍪', cost: 45, price: 100, base: 4, start: 8 },
];
export const levels = [
  { name: 'Ларёк', next: 'Магазин', days: 3, sales: 4500, fee: 1800, benefit: 'Больше покупателей и автозаказ по всем товарам.' },
  { name: 'Магазин', next: 'Торговая сеть', days: 7, sales: 15000, fee: 6500, openingCash: 2800, benefit: 'Вторая точка с собственной кассой, складом и правилами.' },
  { name: 'Торговая сеть' },
];
const catalog = Object.fromEntries(products.map(p => [p.id, p]));
const modelDefaults = () => Object.fromEntries(products.map(p => [p.id, { forecast: p.base, sample: null }]));

function openStore(game, name, capital, funding = 'capital') {
  const shop = {
    id: 'shop-' + (game.stores.length + 1), name, cash: 0,
    stock: Object.fromEntries(products.map(p => [p.id, 0])),
    rule: { enabled: false, threshold: 8, target: 22, sku: 'coffee' },
    demand: modelDefaults(),
  };
  game.stores.push(shop);
  post(game, shop, funding, capital);
  for (const p of products) purchase(game, shop, p.id, p.start, 'opening');
  return shop;
}

export function newGame() {
  const game = { version: 1, day: 1, level: 0, stores: [], ledger: [], seed: 49357, lastDay: null };
  openStore(game, 'У сквера', 11000);
  return game;
}

function post(game, shop, type, cashDelta, item = null, quantity = 0, unitPrice = 0, origin = 'manual') {
  shop.cash += cashDelta;
  const stockDelta = type === 'purchase' ? quantity : type === 'sale' ? -quantity : 0;
  if (item) shop.stock[item] += stockDelta;
  game.ledger.push({
    id: game.ledger.length + 1, day: game.day, shop: shop.id, type, item, quantity, unitPrice,
    cashDelta, stockDelta, origin, cashAfter: shop.cash, stockAfter: item ? shop.stock[item] : null,
  });
}

function validQuantity(quantity) {
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 99999) {
    throw new Error('Введите целое число от 1 до 99 999.');
  }
}
function product(id) {
  if (!Object.hasOwn(catalog, id)) throw new Error('Выберите товар.');
  return catalog[id];
}
export function purchase(game, shop, id, quantity, origin = 'manual') {
  const { cost } = product(id);
  validQuantity(quantity);
  if (cost * quantity > shop.cash) throw new Error('В кассе не хватает денег. Уменьшите партию.');
  post(game, shop, 'purchase', -cost * quantity, id, quantity, cost, origin);
}
export function sell(game, shop, id, quantity, origin = 'manual') {
  const { price } = product(id);
  validQuantity(quantity);
  if (quantity > shop.stock[id]) throw new Error('На полке нет нужного количества.');
  post(game, shop, 'sale', price * quantity, id, quantity, price, origin);
}
export function withdraw(game, shop, amount) {
  validQuantity(amount);
  if (amount > shop.cash) throw new Error('В кассе нет такой суммы.');
  post(game, shop, 'withdrawal', -amount);
}
export function setRule(game, shop, { enabled, threshold, target, sku }) {
  if (sku === 'all' && game.level === 0) throw new Error('Откройте магазин для автозаказа всех товаров.');
  if (sku !== 'all') product(sku);
  if (!Number.isInteger(threshold) || !Number.isInteger(target) || threshold < 0 || target <= threshold || target > 200) {
    throw new Error('Укажите порог от 0 и целевой запас выше порога, максимум 200.');
  }
  shop.rule = { enabled: Boolean(enabled), threshold, target, sku };
}
export function resetDemand(shop) {
  shop.demand = modelDefaults();
}

export function totals(entries) {
  const result = { revenue: 0, expense: 0, withdrawn: 0, capital: 0, balance: 0, stockChange: 0 };
  for (const row of entries) {
    result.balance += row.cashDelta;
    result.stockChange += row.stockDelta;
    if (row.type === 'sale') result.revenue += row.cashDelta;
    if (row.type === 'purchase' || row.type === 'expansion') result.expense -= row.cashDelta;
    if (row.type === 'withdrawal') result.withdrawn -= row.cashDelta;
    if (row.type === 'capital' || row.type === 'transfer') result.capital += row.cashDelta;
  }
  return result;
}

export function readiness(game) {
  const level = levels[game.level];
  const revenue = totals(game.ledger).revenue;
  const requiredCash = (level.fee ?? 0) + (level.openingCash ?? 0);
  return { level, revenue, requiredCash, ready: Boolean(level.next && game.day - 1 >= level.days && revenue >= level.sales && game.stores[0].cash >= requiredCash) };
}
export function expand(game) {
  const { level, ready } = readiness(game);
  if (!ready) throw new Error('Сначала выполните условия расширения.');
  const first = game.stores[0];
  post(game, first, 'expansion', -level.fee);
  game.level++;
  if (game.level === 2) {
    const openingCash = level.openingCash;
    // The branch setup fee pays for the premises. Opening cash is a separate internal transfer.
    post(game, first, 'transfer', -openingCash);
    openStore(game, 'На вокзале', openingCash, 'transfer');
  }
}

function random(game) {
  game.seed = (Math.imul(game.seed, 1664525) + 1013904223) >>> 0;
  return game.seed / 4294967296;
}

export function simulate(game, days) {
  if (![1, 7, 30].includes(days)) throw new Error('Выберите 1, 7 или 30 дней.');
  const activity = { days, sold: 0, missed: 0, orders: 0, skipped: 0, operations: 0 };
  const initialCount = game.ledger.length;
  for (let i = 0; i < days; i++) {
    for (const shop of game.stores) {
      const rule = shop.rule;
      for (const p of products) {
        const demand = shop.demand[p.id];
        const requested = Math.max(1, Math.round(demand.forecast + (random(game) * 4 - 2) + game.level * 1.5));
        const sold = Math.min(requested, shop.stock[p.id]);
        // Split demand into customer baskets so bulk runs yield a realistic ledger.
        let remaining = sold;
        while (remaining > 0) {
          const basket = Math.min(remaining, 1 + Math.floor(random(game) * 3));
          sell(game, shop, p.id, basket, 'customer');
          remaining -= basket;
        }
        activity.sold += sold;
        activity.missed += requested - sold;
        // Count actual requests, including unmet demand, to avoid learning that a stockout means no interest.
        const observed = Math.max(0, requested - game.level * 1.5);
        const previous = demand.forecast;
        demand.forecast = Math.min(p.base * 2, Math.max(p.base * 0.5, (previous * 0.75 + observed * 0.25)));
        demand.sample = { day: game.day, requested, sold, observed, previous };
        if (rule.enabled && (rule.sku === p.id || rule.sku === 'all') && shop.stock[p.id] <= rule.threshold) {
          const quantity = rule.target - shop.stock[p.id];
          if (shop.cash >= quantity * p.cost) {
            purchase(game, shop, p.id, quantity, 'auto');
            activity.orders++;
          } else {
            post(game, shop, 'skipped', 0, p.id, quantity, p.cost, 'auto');
            activity.skipped++;
          }
        }
      }
    }
    game.day++;
  }
  activity.operations = game.ledger.length - initialCount;
  game.lastDay = activity;
  return activity;
}
