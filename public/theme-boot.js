/* Blocking theme boot: runs in <head> before first paint so a stored light
   preference never flashes the dark palette. Keep in sync with
   src/ui/theme.ts (key, values and theme-color). */
(function () {
  try {
    var key = "furnace-nine:theme:v1";
    var stored = null;
    try {
      stored = window.localStorage.getItem(key);
    } catch (err) {
      stored = null;
    }
    var theme = stored === "light" || stored === "dark" ? stored : "dark";
    var root = document.documentElement;
    root.setAttribute("data-theme", theme);
    root.style.colorScheme = theme;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "light" ? "#dfe5ec" : "#120c09");
  } catch (err) {
    /* Any failure leaves the dark default from <html data-theme="dark">. */
  }
})();
