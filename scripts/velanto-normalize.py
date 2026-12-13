"""Нормализует выгрузку API velanto.uz в data/velanto/catalog.json.

Запуск: python3 scripts/velanto-normalize.py <velanto.json> <map.tsv>
velanto.json — ответы /api/v1/products/{slug}/?lang=ru|uz, map.tsv — url фото → имя webp.
"""
import json, re, sys

src, mapping = sys.argv[1], sys.argv[2]
d = json.load(open(src))
img = dict(line.rstrip("\n").split("\t") for line in open(mapping) if line.strip())

def uz(text: str) -> str:
    # Узбекская латиница: oʻ/gʻ — U+02BB, остальные апострофы — U+02BC (как в нашем сиде).
    if not text:
        return text
    text = re.sub(r"([oOgG])['‘’`]", "\\1ʻ", text)
    return re.sub(r"(?<=[A-Za-z])['’`](?=[A-Za-z])", "ʼ", text)

def num(q: str):
    f = float(q)
    return int(f) if f.is_integer() else f

def unit_of(u: str, q: str):
    """(unit, packSize, packUnit): цена Velanto — за вариант целиком."""
    n = num(q)
    if u == "шт":
        return ("pcs", None, None) if n == 1 else ("pack", n, "pcs")
    if u == "м²":
        return ("sheet", n, "m2")
    if u == "кг":
        return ("pack", n, "kg")
    if u == "л":
        return ("pack", n, "l")
    if u == "м":
        return ("pcs", n, "m") if n <= 6 else ("roll", n, "m")
    raise ValueError(u)

def specs(attrs):
    seen, out, countries = set(), [], set()
    for a in attrs:
        k, v = a["attribute"].strip(), str(a["value"]).strip()
        if not v:
            continue
        if k.lower().replace("-", " ") in ("страна производитель", "страна производителя", "ishlab chiqaruvchi mamlakat"):
            if v in countries:
                continue
            countries.add(v)
        if (k, v) in seen:
            continue
        seen.add((k, v))
        out.append([k, v])
    return out

cats, prods = {}, []
for i, pr in enumerate(d["products"]):
    ru, z = pr["ru"], pr["uz"]
    (pru, cru), (puz, cuz) = ru["category"][:2], z["category"][:2]
    cats.setdefault(pru["slug"], {"slug": pru["slug"], "parent": None, "ru": pru["name"], "uz": uz(puz["name"])})
    cats.setdefault(cru["slug"], {"slug": cru["slug"], "parent": pru["slug"], "ru": cru["name"], "uz": uz(cuz["name"])})
    brand = {"KNF": "Knauf", "VTN": "Vetonit"}[ru["article"][:3]]
    images = ["/products/velanto/%s.webp" % img[x["image"]] for x in sorted(ru["images"], key=lambda x: not x["is_main"])]
    base = {
        "cat": cru["slug"], "brand": brand,
        "description": {"ru": ru["description"].strip(), "uz": uz(z["description"].strip())},
        "usage": {"ru": (ru.get("application") or "").strip(), "uz": uz((z.get("application") or "").strip())},
        "specs": {"ru": specs(ru["attributes"]), "uz": [[uz(k), uz(v)] for k, v in specs(z["attributes"])]},
        "images": images,
    }
    variants = ru["variants"]
    for v in variants:
        unit, pack, pack_unit = unit_of(v["unit"], v["quantity"])
        suffix = "" if len(variants) == 1 else "-%s" % num(v["quantity"])
        name_sfx = "" if len(variants) == 1 else " %s %s" % (num(v["quantity"]), v["unit"])
        prods.append({
            **base,
            "sku": ru["article"] + suffix,
            "slug": ru["slug"] + suffix.lower(),
            "name": {"ru": ru["name"] + name_sfx, "uz": uz(z["name"]) + (name_sfx.replace("кг", "kg") if name_sfx else "")},
            "price": round(float(v["retail_price"])), "unit": unit, "packSize": pack, "packUnit": pack_unit,
            "sort": i,
        })

# Разделы, за каждым — его подкатегории.
ordered = []
for c in cats.values():
    if c["parent"] is None:
        ordered.append(c)
        ordered += [x for x in cats.values() if x["parent"] == c["slug"]]
out = {"source": "https://velanto.uz", "fetched": "2026-12-13",
       "categories": [dict(c, sort=-100 + i) for i, c in enumerate(ordered)],
       "brands": [["Knauf", "DE"], ["Vetonit", "FI"]], "products": prods}
json.dump(out, open("data/velanto/catalog.json", "w"), ensure_ascii=False, indent=1)
print(len(out["categories"]), "категорий,", len(prods), "товаров")
