export function watchApplicationNavigation(onNavigate) {
  let previousUrl = location.href;

  const checkCurrentUrl = () => {
    if (location.href === previousUrl) {
      return;
    }
    previousUrl = location.href;
    onNavigate();
  };

  const intervalId = setInterval(checkCurrentUrl, 500);
  window.addEventListener("popstate", checkCurrentUrl);

  return () => {
    clearInterval(intervalId);
    window.removeEventListener("popstate", checkCurrentUrl);
  };
}
