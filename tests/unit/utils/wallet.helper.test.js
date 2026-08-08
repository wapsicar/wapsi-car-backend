const helper = require("../../../src/modules/vendor-wallets/utils/wallet.helper"); describe("wallet helper", () => { test("rounds money safely to two decimals", () => expect(helper.toMoney(10.005)).toBe(10.01));
  test("honors minimum wallet balances", () => { expect(helper.hasSufficientBalance(100, 70, 30)).toBe(true); expect(helper.hasSufficientBalance(100, 71, 30)).toBe(false); });
  test("rejects invalid monetary amounts", () => expect(() => helper.assertMoney(-1)).toThrow(RangeError)); });
