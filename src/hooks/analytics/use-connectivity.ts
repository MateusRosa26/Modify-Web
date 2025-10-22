// Placeholder for connectivity functionality
export const useConnectivity = () => {
  return {
    isOnline: navigator.onLine,
    isConnected: true,
    isInternetReachable: true,
    type: 'wifi',
    connectionStable: true
  };
};
