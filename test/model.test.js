import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, products, purchase, sell, withdraw, totals, setRule, simulate, resetDemand, expand, readiness } from '../model.js';

function reconcile(game) {
  const count = new Set(game.ledger.map(row => row.id)).size;
  assert.equal(count, game.ledger.length);
  for (const shop of game.stores) {
    const rows = game.ledger.filter(row => row.shop === shop.id);
    let cash = 0;
    const stock = Object.fromEntries(products.map(p => [p.id, 0]));
    for (const row of rows) {
      cash += row.cashDelta;
      assert.equal(cash, row.cashAfter);
      assert.ok(cash >= 0);
      if (row.item) {
        stock[row.item] += row.stockDelta;
        assert.equal(stock[row.item], row.stockAfter);
        assert.ok(stock[row.item] >= 0);
      }
    }
    assert.equal(shop.cash, cash);
    assert.deepEqual(shop.stock, stock);
    const t = totals(rows);
    assert.equal(t.balance, t.revenue - t.expense - t.withdrawn + t.capital);
  }
}

test('manual operations preserve prices, stock, owner withdrawals and cash', () => {
  const game = newGame();
  const [shop] = game.stores;
  purchase(game, shop, 'coffee', 3);
  sell(game, shop, 'coffee', 2);
  withdraw(game, shop, 100);
  assert.equal(shop.stock.coffee, 19);
  assert.equal(shop.cash, 8270 - 180 + 280 - 100);
  assert.equal(totals(game.ledger).withdrawn, 100);
  reconcile(game);
});

test('invalid actions leave the entire game unchanged', () => {
  const game = newGame();
  const [shop] = game.stores;
  const before = JSON.stringify(game);
  assert.throws(() => purchase(game, shop, 'milk', 9999), /не хватает/);
  assert.throws(() => sell(game, shop, 'milk', 99), /нет нужного/);
  assert.throws(() => sell(game, shop, 'milk', 1.5), /целое число/);
  assert.throws(() => withdraw(game, shop, shop.cash + 1), /нет такой/);
  assert.throws(() => expand(game), /условия/);
  assert.throws(() => setRule(game, shop, { enabled: true, threshold: 8, target: 8, sku: 'coffee' }), /выше порога/);
  assert.equal(JSON.stringify(game), before);
});

test('stockout affects the forecast even when no sale is possible', () => {
  const game = newGame();
  const [shop] = game.stores;
  sell(game, shop, 'coffee', shop.stock.coffee);
  simulate(game, 1);
  const model = shop.demand.coffee;
  assert.ok(model.sample.requested > 0);
  assert.equal(model.sample.sold, 0);
  assert.equal(model.forecast, model.sample.previous * 0.75 + model.sample.observed * 0.25);
  const journal = JSON.stringify(game.ledger);
  resetDemand(shop);
  assert.deepEqual(shop.demand.coffee, { forecast: 9, sample: null });
  assert.equal(JSON.stringify(game.ledger), journal);
});

test('unfunded automatic order logs its reason without posting expense or stock', () => {
  const game = newGame();
  const [shop] = game.stores;
  sell(game, shop, 'coffee', shop.stock.coffee);
  withdraw(game, shop, shop.cash);
  setRule(game, shop, { enabled: true, sku: 'coffee', threshold: 2, target: 200 });
  const result = simulate(game, 1);
  assert.equal(result.skipped, 1);
  const row = game.ledger.find(r => r.type === 'skipped');
  assert.equal(row.quantity, 200);
  assert.equal(row.cashDelta, 0);
  assert.equal(row.stockDelta, 0);
  reconcile(game);
});

test('both expansions, isolated branches, and a 30-day run reconcile from the ledger', () => {
  const game = newGame();
  const [main] = game.stores;
  setRule(game, main, { enabled: true, sku: 'coffee', threshold: 8, target: 22 });
  simulate(game, 7);
  assert.equal(readiness(game).ready, true);
  expand(game);
  setRule(game, main, { enabled: true, sku: 'all', threshold: 8, target: 22 });
  simulate(game, 7);
  assert.equal(readiness(game).ready, true);
  expand(game);
  const branch = game.stores[1];
  assert.equal(game.level, 2);
  assert.equal(branch.cash, 2800 - 2730);
  assert.equal(game.ledger.filter(row => row.type === 'transfer').reduce((n,r) => n + r.cashDelta, 0), 0);
  setRule(game, branch, { enabled: true, sku: 'all', threshold: 8, target: 22 });
  assert.ok(simulate(game, 30).operations > 300);
  reconcile(game);
});

test('loaded state produces the same stream and previous entries stay immutable', () => {
  const game = newGame();
  simulate(game, 1);
  const copy = JSON.parse(JSON.stringify(game));
  const history = structuredClone(game.ledger);
  simulate(copy, 7);
  simulate(game, 7);
  assert.deepEqual(copy, game);
  assert.deepEqual(game.ledger.slice(0, history.length), history);
});
