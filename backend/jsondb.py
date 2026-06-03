import json
import os
import threading
from datetime import datetime

class InsertOneResult:
    def __init__(self, inserted_id):
        self.inserted_id = inserted_id

DATA_DIR = os.path.join(os.path.dirname(__file__), "data")
os.makedirs(DATA_DIR, exist_ok=True)

locks = {}

def _lock(name):
    if name not in locks:
        locks[name] = threading.Lock()
    return locks[name]

def _path(name):
    return os.path.join(DATA_DIR, f"{name}.json")

def _load(name):
    p = _path(name)
    if not os.path.exists(p):
        return []
    with open(p, "r", encoding="utf-8") as f:
        content = f.read().strip()
        if not content:
            return []
        return json.loads(content)

def _save(name, data):
    p = _path(name)
    with open(p, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, default=str)


class JSONCollection:
    def __init__(self, name):
        self.name = name
        _save(name, _load(name))

    def _ensure(self):
        return _load(self.name)

    def count_documents(self, query=None):
        items = self._ensure()
        if not query:
            return len(items)
        return len(self._match(items, query))

    def find(self, query=None):
        items = self._ensure()
        if query:
            items = self._match(items, query)
        return JSONCursor(items)

    def find_one(self, query):
        items = self._ensure()
        if isinstance(query, str):
            for item in items:
                if item.get("_id") == query:
                    return item
            return None
        results = self._match(items, query)
        return results[0] if results else None

    def insert_one(self, doc):
        if "_id" not in doc:
            import uuid
            doc["_id"] = str(uuid.uuid4())
        with _lock(self.name):
            items = self._ensure()
            items.append(doc)
            _save(self.name, items)
        return InsertOneResult(doc["_id"])

    def update_one(self, query, update):
        with _lock(self.name):
            items = self._ensure()
            for item in items:
                matched = False
                if isinstance(query, str):
                    if item.get("_id") == query:
                        matched = True
                elif isinstance(query, dict):
                    matched = all(item.get(k) == v for k, v in query.items())
                if matched:
                    self._apply_update(item, update)
                    break
            _save(self.name, items)

    def delete_many(self, query=None):
        with _lock(self.name):
            items = self._ensure()
            if query is None or query == {}:
                items = []
            else:
                items = [i for i in items if not self._matches(i, query)]
            _save(self.name, items)

    def sort(self, key_or_list, direction=None):
        if isinstance(key_or_list, str):
            keys = [(key_or_list, direction or -1)]
        else:
            keys = key_or_list or [("_id", -1)]
        items = self._ensure()
        for key, direction in reversed(list(keys)):
            reverse = direction in (-1, -1)
            items.sort(key=lambda x, k=key: (x.get(k) or ""), reverse=reverse)
        return JSONCursor(items)

    def _match(self, items, query):
        return [i for i in items if self._matches(i, query)]

    def _matches(self, item, query):
        for k, v in query.items():
            if k == "$or":
                if not any(self._matches(item, cond) for cond in v):
                    return False
            elif k == "$and":
                if not all(self._matches(item, cond) for cond in v):
                    return False
            elif isinstance(v, dict):
                iv = item.get(k)
                for op, val in v.items():
                    if op == "$gte":
                        if not (iv is not None and iv >= val):
                            return False
                    elif op == "$lte":
                        if not (iv is not None and iv <= val):
                            return False
                    elif op == "$regex":
                        import re
                        if not re.search(val, str(iv or ""), re.IGNORECASE):
                            return False
                    elif op == "$ne":
                        if iv == val:
                            return False
                    elif op == "$in":
                        if iv not in val:
                            return False
            else:
                if item.get(k) != v:
                    return False
        return True

    def _apply_update(self, item, update):
        for op, val in update.items():
            if op == "$set":
                for k, v in val.items():
                    item[k] = v


class JSONCursor:
    def __init__(self, items):
        self._items = items
        self._skip_val = 0
        self._limit_val = None

    def skip(self, n):
        self._skip_val = n
        return self

    def limit(self, n):
        self._limit_val = n
        return self

    def sort(self, key, direction=-1):
        reverse = direction in (-1, -1)
        self._items.sort(key=lambda x: x.get(key, ""), reverse=reverse)
        return self

    def __iter__(self):
        items = self._items
        if self._skip_val:
            items = items[self._skip_val:]
        if self._limit_val:
            items = items[:self._limit_val]
        return iter(items)

    def count(self):
        return len(self._items)

    def __len__(self):
        return len(self._items)


class JSONDB:
    def __init__(self, db_name):
        self.db_name = db_name
        self._collections = {}

    def __getattr__(self, name):
        if name.startswith("_"):
            raise AttributeError(name)
        if name not in self._collections:
            self._collections[name] = JSONCollection(f"{self.db_name}_{name}")
        return self._collections[name]
