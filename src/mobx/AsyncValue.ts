import {
  action,
  makeObservable,
  observable,
  autorun,
  AnnotationMapEntry,
  computed,
  runInAction,
} from 'mobx';

/**
 * Encapsulate async observable values with pending (queued), error and value states.
 *
 * Read the example closely:
 *
 * @example
 * async function fetchFiles(c: { userId: string; foo: number }): Promise<{ name: string }[]> {
 *   return []
 * }
 *
 * class ExampleModel {
 *   constructor() { makeAutoObservable(this) }
 *   activeUserId = '22'
 *   files = new AsyncValue(async ({ foo }: { foo: number }) =>
 *     fetchFiles({ userId: this.activeUserId, foo })
 *   )
 * }
 *
 * const example = new ExampleModel()
 * example.files.value?.[0]?.name // undefined - missing data
 * await example.files.query({ foo: 22 }) // foo is strongly typed, inferred!
 * example.files.value?.[0]?.name // 'myFile.txt' - has data!
 *
 * @example
 *
 * const v = new AsyncValue(() => fetchUsersList())
 * await v.query() // Don't need to provide params as none are defined
 * v.value // [{ id: 1, name: 'John' }, { id: 2, name: 'Jane' }]
 */
export class AsyncValue<VALUE, PAYLOAD = any> {
  constructor(
    protected _query: (payload: PAYLOAD) => MaybeCancellablePromise<VALUE>,
    protected _config: {
      /** Initial value */
      value?: VALUE;
      /** Changes the mobx value annotation for fine grained observability. Read once, in the constructor */
      valueAnnotation?: AnnotationMapEntry;
      /** @default false */
      disablePromiseCancellingOnReset?: boolean;
    } = {},
  ) {
    const { value, valueAnnotation = observable } = _config;

    this.value = value;

    // Bound here rather than with `action.bound`, which mobx 7 renamed to
    // `actionBound`: binding by hand works on mobx 6 and 7.
    this.query = this.query.bind(this);
    this.set = this.set.bind(this);
    this.reset = this.reset.bind(this);

    makeObservable(this, {
      value: valueAnnotation,
      queue: observable,
      isPending: computed,
      error: observable,
      query: action,
      set: action,
      reset: action,
      // An arrow function, so already bound
      setError: action,
      config: false,
    });
  }

  hasBeenQueried = false;

  /** The value from the last query */
  value?: VALUE = undefined;
  /** If a query throws, this will be set with the Error from the last query */
  error?: Error = undefined;

  /** This is used to ensure the `isPending` boolean works with concurrent queries */
  queue = new Set<MaybeCancellablePromise<VALUE>>();

  get isPending() {
    return this.queue.size > 0;
  }

  /** Set options.
   *
   * `valueAnnotation` is read once, in the constructor, so setting it here has no effect
   * on this instance (only on its clones). Pass it to the constructor instead:
   *
   * @example new AsyncValue(() => ..., { valueAnnotation: observableRef }) // mobx 7
   * @example new AsyncValue(() => ..., { valueAnnotation: observable.ref }) // mobx 6
   * @example new AsyncValue(() => ...).config({ disablePromiseCancellingOnReset: true })
   */
  config(c: Partial<typeof this._config>) {
    Object.assign(this._config, c);

    return this;
  }

  /**
   * @example
   * // Valid usage:
   * new AsyncValue((foo: number) => {}).query(22222222)
   * new AsyncValue((foo: { a: number }) => {}).query({ a: 222222})
   * new AsyncValue(() => {}).query()
   */
  async query<P extends PAYLOAD extends {} ? [PAYLOAD] : undefined[]>(
    ...[payload]: P
  ) {
    this.setError(undefined);

    runInAction(() => (this.hasBeenQueried = true));

    const promise = this._query(payload as PAYLOAD);

    this.queue.add(promise);

    try {
      this.set(await promise);
    } catch (err: any) {
      this.setError(err);
    } finally {
      // After the `await`, so outside the `query` action
      runInAction(() => this.queue.delete(promise));
    }

    return this;
  }

  /** Clones this instance allowing seperate values to be stored, with the same configuration
   *
   * @example
   *
   * const v = new AsyncValue(() => getRandomNumber())
   * const v2 = v.clone()
   * await v.query().value // 1
   * await v2.query().value // 2
   * v.value // 1
   * v2.value // 2
   */
  clone() {
    return new AsyncValue(this._query, this._config);
  }

  /** Sets the value
   *
   * @example
   * v.value // undefined
   * v.set(1)
   * v.value // 1
   */
  set(value: this['value']) {
    this.value = value;

    return this;
  }

  setError = (v: this['error']) => (this.error = v);

  /** Reset value to undefined, and handles promise cancellation if enabled. */
  reset() {
    if (!this._config.disablePromiseCancellingOnReset) {
      this.queue.forEach((promise) => promise?.cancel?.());
      this.queue.clear();
    }

    this.value = undefined;

    return this;
  }

  /** Creates an autorun reaction whenever the error changes */
  onError = (cb: (err: this['error']) => void) => autorun(() => cb(this.error));

  /** Creates an autorun reaction whenever the value changes */
  onValue = (cb: (v: this['value']) => void) => autorun(() => cb(this.value));
}

type MaybeCancellablePromise<T> = Promise<T> & {
  cancel?(): void;
};
