// src/hooks/useInterval.ts
import { useEffect, useRef } from "react";

// A custom hook that sets up an interval that can be paused.
// We will use this to poll our API for payment status.
function useInterval(callback: () => void, delay: number | null) {
  const savedCallback = useRef<() => void>(undefined);

  // Remember the latest callback.
  useEffect(() => {
    savedCallback.current = callback;
  }, [callback]);

  // Set up the interval.
  useEffect(() => {
    function tick() {
      if (savedCallback.current) {
        savedCallback.current();
      }
    }
    if (delay !== null) {
      const id = setInterval(tick, delay);
      // Clean up the interval when the component unmounts or the delay changes
      return () => clearInterval(id);
    }
  }, [delay]);
}

export default useInterval;
