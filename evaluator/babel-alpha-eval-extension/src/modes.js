(() => {
  'use strict';
  let current = 'off';
  const stoppers = new Map(), listeners = new Set();
  const notify = () => {for (const listener of listeners) listener(current);};
  window.__babelEvalModes = {
    get current() {return current;},
    register(mode, stop) {stoppers.set(mode, stop);},
    onChange(listener) {listeners.add(listener);return () => listeners.delete(listener);},
    select(next) {
      if (!['quiz','semi','auto'].includes(next)) throw Error('Unknown evaluation mode.');
      const previous = current;
      current = 'off';
      stoppers.get(previous)?.();
      if (previous !== next) current = next;
      notify();
      return current === next;
    },
    finish(mode) {if (current === mode) {current='off';notify();}}
  };
})();
