// Placeholder for analytics retry functionality
export const useAnalyticsRetry = () => {
  return {
    retryPendingEvents: () => {
      console.log('Analytics retry functionality not implemented yet');
    },
    getPendingCount: () => 0,
    isRetrying: false,
    retryError: null,
    lastRetryTime: null
  };
};
