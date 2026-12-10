/** Проверяет, что в messages/ru.json и messages/uz.json одинаковые ключи. */
import ru from "../messages/ru.json";
import uz from "../messages/uz.json";

const keys = (o: object, p = ""): string[] =>
  Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" ? keys(v, `${p}${k}.`) : [`${p}${k}`]));
const a = new Set(keys(ru)), b = new Set(keys(uz));
const onlyRu = [...a].filter((k) => !b.has(k)), onlyUz = [...b].filter((k) => !a.has(k));
if (onlyRu.length || onlyUz.length) {
  console.error("Нет в uz:", onlyRu, "\nНет в ru:", onlyUz);
  process.exit(1);
}
console.log(`Переводы совпадают: ${a.size} ключей.`);
