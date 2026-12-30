// Polyfills for ES2021-ES2023 methods missing in Android JSC (org.webkit:android-jsc).

if (typeof Object.hasOwn !== 'function') {
  Object.defineProperty(Object, 'hasOwn', {
    value: function hasOwn(obj: object, prop: PropertyKey): boolean {
      if (obj === null || obj === undefined) {
        throw new TypeError('Cannot convert undefined or null to object');
      }
      return Object.prototype.hasOwnProperty.call(Object(obj), prop);
    },
    configurable: true,
    writable: true,
  });
}

if (typeof Array.prototype.at !== 'function') {
  Object.defineProperty(Array.prototype, 'at', {
    value: function at<T>(this: T[], index: number): T | undefined {
      const len = this.length;
      const k = index >= 0 ? index : len + index;
      return k >= 0 && k < len ? this[k] : undefined;
    },
    configurable: true,
    writable: true,
  });
}

if (typeof String.prototype.at !== 'function') {
  Object.defineProperty(String.prototype, 'at', {
    value: function at(this: string, index: number): string | undefined {
      const len = this.length;
      const k = index >= 0 ? index : len + index;
      return k >= 0 && k < len ? this[k] : undefined;
    },
    configurable: true,
    writable: true,
  });
}

if (typeof String.prototype.replaceAll !== 'function') {
  Object.defineProperty(String.prototype, 'replaceAll', {
    value: function replaceAll(
      this: string,
      search: string | RegExp,
      replacement: string
    ): string {
      if (search instanceof RegExp) {
        if (!search.global) {
          throw new TypeError('replaceAll must be called with a global RegExp');
        }
        return this.replace(search, replacement);
      }
      return this.split(String(search)).join(String(replacement));
    },
    configurable: true,
    writable: true,
  });
}

if (typeof Array.prototype.findLast !== 'function') {
  Object.defineProperty(Array.prototype, 'findLast', {
    value: function findLast<T>(
      this: T[],
      predicate: (value: T, index: number, obj: T[]) => boolean,
      thisArg?: unknown
    ): T | undefined {
      for (let i = this.length - 1; i >= 0; i -= 1) {
        const val = this[i] as T;
        if (predicate.call(thisArg, val, i, this)) return val;
      }
      return undefined;
    },
    configurable: true,
    writable: true,
  });
}

if (typeof Array.prototype.findLastIndex !== 'function') {
  Object.defineProperty(Array.prototype, 'findLastIndex', {
    value: function findLastIndex<T>(
      this: T[],
      predicate: (value: T, index: number, obj: T[]) => boolean,
      thisArg?: unknown
    ): number {
      for (let i = this.length - 1; i >= 0; i -= 1) {
        const val = this[i] as T;
        if (predicate.call(thisArg, val, i, this)) return i;
      }
      return -1;
    },
    configurable: true,
    writable: true,
  });
}

if (typeof (Array.prototype as unknown as { toSorted?: unknown }).toSorted !== 'function') {
  Object.defineProperty(Array.prototype, 'toSorted', {
    value: function toSorted<T>(this: T[], compareFn?: (a: T, b: T) => number): T[] {
      return [...this].sort(compareFn);
    },
    configurable: true,
    writable: true,
  });
}

if (typeof (Array.prototype as unknown as { toReversed?: unknown }).toReversed !== 'function') {
  Object.defineProperty(Array.prototype, 'toReversed', {
    value: function toReversed<T>(this: T[]): T[] {
      return [...this].reverse();
    },
    configurable: true,
    writable: true,
  });
}
