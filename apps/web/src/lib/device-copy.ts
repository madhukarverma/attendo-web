/** The words of a screen that waits for this device's data: `deviceCopy` resolves them (4.7). */
export interface DeviceCopy {
  loading: string;
  stillLoading: string;
  /** SYS-900's message, for what this device couldn't save or load. */
  failed: string;
  retry: string;
  reportProblem: string;
}
