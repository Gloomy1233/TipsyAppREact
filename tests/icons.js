// Every icon as an empty component. The real package is 1,600 files, which
// makes each test file slow to start, and no test looks at an icon.
module.exports = new Proxy(
  { __esModule: true },
  { get: (known, name) => (name in known ? known[name] : () => null) },
);
