/**
 * Where to send an already-authenticated user away from guest-only pages.
 */
export function getAuthenticatedRedirectPath(user, planState = {}) {
  if (planState.packageId) {
    return { pathname: "/subscribe", state: planState };
  }
  if (user?.hasBrokerSubscription) {
    return { pathname: "/" };
  }
  return { pathname: "/", hash: "#pricing" };
}
