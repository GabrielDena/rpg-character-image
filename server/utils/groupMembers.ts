/** Groups `rows` by `key`, collecting `value` for each row: `Map<key, value[]>`. */
export function buildMultiMap<Row, K, V>(rows: Row[], key: (row: Row) => K, value: (row: Row) => V) {
    const map = new Map<K, V[]>();
    for (const row of rows) {
        const k = key(row);
        const list = map.get(k);
        if (list) list.push(value(row));
        else map.set(k, [value(row)]);
    }
    return map;
}
