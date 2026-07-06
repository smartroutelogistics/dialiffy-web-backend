export const executeWithRetries = async (
  func: Function,
  retryCount: number,
  retryInterval: number,
) => {
  try {
    await func();
  } catch (error) {
    console.error('failed to call func: ', error);
    if (retryCount > 0) {
      console.log('retrying.....');
      setTimeout(
        () => executeWithRetries(func, retryCount--, retryInterval),
        retryInterval,
      );
    }
  }
};
