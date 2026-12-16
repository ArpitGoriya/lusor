export interface WorkerAdmission {
  acquireWorker(): () => void;
  hasRoom(workers: number): boolean;
  live(): number;
}

const WORKER_REFUSED = "no worker slot";

export function createWorkerAdmission(bound: number): WorkerAdmission {
  let live = 0;
  return {
    acquireWorker() {
      if (live >= bound) throw new Error(`${WORKER_REFUSED}: ${live} of ${bound} are still stopping`);
      live++;
      let released = false;
      return () => {
        if (released) return;
        released = true;
        live--;
      };
    },
    hasRoom: (workers) => live + workers <= bound,
    live: () => live,
  };
}
