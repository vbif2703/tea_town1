import hashlib

import data

ADMIN_LOGIN = "Admin"
ADMIN_PASSWORD = "tea2026"
SALT = "tea-town-static"
USER_SALT = "tea-guest-v1"

SEED_USERS = [
    ("Kecha", "6767", 1750),
    ("Cat_May", "kisa_may", 5839),
]

PAYMENTS = {
    "methods": [
        {"id": "balance", "title": "Баланс тауна", "note": "Мгновенно, без комиссии"},
        {"id": "card", "title": "Банковская карта", "note": "Visa · Mastercard · МИР"},
        {"id": "sbp", "title": "СБП по QR", "note": "Приложение банка, 0% комиссии"},
    ],
    "presets": [500, 1000, 2000, 5000],
    "min_topup": 100,
    "max_topup": 50000,
    "test_card": "4242 4242 4242 4242",
}


def payload():
    digest = hashlib.sha256((SALT + ADMIN_PASSWORD).encode("utf-8")).hexdigest()
    usage = {}
    for recipe in data.RECIPES.values():
        for name, grams in recipe.items():
            usage[name] = usage.get(name, 0) + grams
    stock = [{"name": name, "amount": data.STOCK.get(name, 0), "min": grams * 5}
             for name, grams in sorted(usage.items())]
    recipes = {item["id"]: item["recipe"] for item in data.ITEMS if "recipe" in item}
    users = [{"login": login,
              "hash": hashlib.sha256((USER_SALT + password).encode("utf-8")).hexdigest(),
              "balance": balance}
             for login, password, balance in SEED_USERS]
    return ({"login": ADMIN_LOGIN, "salt": SALT, "hash": digest, "user_salt": USER_SALT},
            stock, recipes, users, PAYMENTS)