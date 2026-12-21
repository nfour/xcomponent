import { makeObservable, action, computed } from 'mobx';

/**
 * @see Value
 *
 * An easier way to manage simple boolean state.
 *
 * @example
 * const isActive = new BooleanModel(true)
 * isActive.value // true
 * isActive.toggle() // false
 * isActive.set(true)
 * isActive.isTrue // true
 * isActive.setFalse()
 * isActive.isFalse // true
 */
export class BoolValue {
  constructor(public value = false) {
    // Bound here rather than with `action.bound`, which mobx 7 renamed to
    // `actionBound`: binding by hand works on mobx 6 and 7.
    this.setFalse = this.setFalse.bind(this);
    this.setTrue = this.setTrue.bind(this);
    this.toggle = this.toggle.bind(this);
    this.set = this.set.bind(this);

    makeObservable(this, {
      isFalse: computed,
      isTrue: computed,
      setFalse: action,
      setTrue: action,
      toggle: action,
      value: true,
      set: action,
    });
  }

  get isTrue() {
    return !!this.value;
  }

  get isFalse() {
    return !this.isTrue;
  }

  toggle() {
    return (this.value = !this.value);
  }

  setFalse() {
    this.value = false;
  }

  setTrue() {
    this.value = true;
  }

  set(state: this['value']) {
    this.value = state;
  }
}
