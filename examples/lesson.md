# Sorting lists

`sort()` puts a list in order, but maybe not in the order you expect. Run this one:

```js
const numbers = [10, 9, 1, 100];
[...numbers].sort()
```

## Why is 9 last?

Without anything else to go by, `sort()` compares things **as text**, and "9" comes after "100" like "z" comes after "abc". Give it a function that says which of two comes first:

```js
[...numbers].sort((a, b) => a - b)
```

## Sorting words

Names with accents have the same problem. `localeCompare()` knows about alphabets:

```js
const names = ['Zoe', 'Émile', 'adam', 'Eva'];
console.log('Plain:', [...names].sort());
console.log('Better:', [...names].sort((a, b) => a.localeCompare(b)));
```

## Now you

Sort these from the oldest to the youngest.

```js
const people = [
  { name: 'Ana', age: 34 },
  { name: 'Ben', age: 61 },
  { name: 'Cleo', age: 19 },
];
console.table([...people].sort((a, b) => 0)); // change the 0
```
