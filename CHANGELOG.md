# Changelog

## 7.1.0

- Works with mobx 7 and mobx-react-lite 5, as well as mobx 6 and mobx-react-lite 4
  - mobx 7 removed `action.bound` and `comparer.structural` (now `actionBound` and `compareStructural`, which mobx 6 doesn't have):
    - `Value`, `Value.Bool` and `Value.Async` bind their methods in the constructor and annotate them with `action`. They are still bound actions, so `const { set } = value; set(1)` works as before
    - `X.useReaction` still compares values with mobx's own structural comparer by default, on either version: `compareStructural` when the installed mobx exports it (7), else `comparer.structural` (6), picked once when the module loads
  - `Value.Async` removes a settled promise from its queue inside `runInAction`. It ran after an `await`, outside the `query` action, which mobx 7 warns about
  - Built and checked against mobx 7 (dev dependency), and verified against mobx 6
  - Nothing changes for mobx 6 users; peer dependencies are unchanged (`mobx >= 6`, `mobx-react-lite >= 4`)
